resource "google_monitoring_uptime_check_config" "api" {
  count        = var.enable_monitoring ? 1 : 0
  display_name = "${local.config.name} API y Mongo"
  timeout      = "10s"
  period       = "60s"
  http_check {
    path         = "/health"
    port         = 443
    use_ssl      = true
    validate_ssl = true
    accepted_response_status_codes { status_value = 200 }
  }
  monitored_resource {
    type   = "uptime_url"
    labels = { project_id = local.config.project_id, host = trimprefix(local.origin, "https://") }
  }
  depends_on = [google_cloud_run_v2_service.api]
}

resource "google_monitoring_alert_policy" "api_unavailable" {
  count        = var.enable_monitoring ? 1 : 0
  display_name = "${local.config.name}: API no disponible"
  combiner     = "OR"
  conditions {
    display_name = "Health falla durante 3 minutos"
    condition_threshold {
      filter          = "metric.type=\"monitoring.googleapis.com/uptime_check/check_passed\" AND resource.type=\"uptime_url\" AND metric.labels.check_id=\"${google_monitoring_uptime_check_config.api[0].uptime_check_id}\""
      comparison      = "COMPARISON_LT"
      threshold_value = 1
      duration        = "180s"
      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_FRACTION_TRUE"
        cross_series_reducer = "REDUCE_MEAN"
      }
    }
  }
  notification_channels = local.config.notification_channels
}

resource "google_monitoring_alert_policy" "worker_missing" {
  count        = var.enable_monitoring && var.worker_instances > 0 ? 1 : 0
  display_name = "${local.config.name}: worker ausente"
  combiner     = "OR"
  conditions {
    display_name = "Sin instancias durante 5 minutos"
    condition_threshold {
      filter                  = "metric.type=\"run.googleapis.com/container/instance_count\" AND resource.type=\"cloud_run_worker_pool\" AND resource.labels.worker_pool_name=\"${google_cloud_run_v2_worker_pool.worker.name}\""
      comparison              = "COMPARISON_LT"
      threshold_value         = 1
      duration                = "300s"
      evaluation_missing_data = "EVALUATION_MISSING_DATA_ACTIVE"
      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_MAX"
        cross_series_reducer = "REDUCE_SUM"
      }
    }
  }
  notification_channels = local.config.notification_channels
}
