# Cloud Run captura stdout/stderr automáticamente: sin agente ni logWriter
# para las identidades de la aplicación mientras no llamen a Logging API.
resource "google_monitoring_notification_channel" "email" {
  count        = var.alert_email == "" ? 0 : 1
  display_name = "${var.name} operaciones"
  type         = "email"
  labels       = { email_address = var.alert_email }
  depends_on   = [google_project_service.enabled]
}

# Filtro limitado a los futuros nombres del servicio y worker pool.
# stderr se incluye porque los errores actuales son texto, no JSON severity.
resource "google_monitoring_alert_policy" "runtime_errors" {
  count        = var.alert_email == "" ? 0 : 1
  display_name = "${var.name}: error de API o worker"
  combiner     = "OR"
  conditions {
    display_name = "Errores del runtime"
    condition_matched_log {
      filter = <<-FILTER
        ((resource.type="cloud_run_revision" AND resource.labels.service_name="${var.name}-api") OR
         (resource.type="cloud_run_worker_pool" AND resource.labels.worker_pool_name="${var.name}-worker"))
        (severity>=ERROR OR log_id("run.googleapis.com/stderr"))
      FILTER
    }
  }
  alert_strategy {
    notification_rate_limit {
      period = "300s"
    }
    auto_close = "1800s"
  }
  notification_channels = [google_monitoring_notification_channel.email[0].name]
  depends_on            = [google_project_service.enabled]
}

resource "google_billing_budget" "project" {
  count           = var.billing_account_id == "" ? 0 : 1
  billing_account = var.billing_account_id
  display_name    = "${var.name} mensual"
  budget_filter {
    projects               = ["projects/${data.google_project.current.number}"]
    calendar_period        = "MONTH"
    credit_types_treatment = "EXCLUDE_ALL_CREDITS"
  }
  amount {
    specified_amount {
      currency_code = var.billing_currency
      units         = tostring(var.monthly_budget)
    }
  }
  threshold_rules {
    threshold_percent = 0.5
  }
  threshold_rules {
    threshold_percent = 0.9
  }
  threshold_rules {
    threshold_percent = 1.0
  }
  all_updates_rule {
    monitoring_notification_channels = google_monitoring_notification_channel.email[*].name
    disable_default_iam_recipients   = false
  }
  depends_on = [google_project_service.enabled]
}
