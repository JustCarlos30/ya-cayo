locals {
  payments_env = var.payments == null ? {} : {
    PAYMENTS_ENABLED    = "1"
    PEY_API_KEY_ID      = var.payments.api_key_id
    PEY_BANK_ACCOUNT_ID = var.payments.bank_account_id
  }
  common_env = merge(local.payments_env, {
    NODE_ENV                 = "production"
    TEMPLATE_TEST_MODE       = "live"
    BUSINESS_ID              = var.business_id
    BUSINESS_OPERATOR_PHONES = join(",", var.operator_phones)
    BUSINESS_PUBLIC_ORIGIN   = local.origin
    KAPSO_PHONE_NUMBER_ID    = var.kapso_phone_number_id
  }, var.template_test == null ? {} : { KAPSO_TEST_TO = var.template_test.recipient })
  api_env = merge(local.common_env, {
    API_PORT                   = "3000"
    BUSINESS_CHAT_PHONE        = var.business_chat_phone
    AUTH_EXCHANGE_PER_PEER     = "10"
    AUTH_EXCHANGE_PER_BUSINESS = "60"
  })
  worker_env = merge(local.common_env, { TEMPLATE_POLL_MS = "1000" }, var.payments == null ? {} : {
    KAPSO_TEMPLATE_RECORDATORIO           = var.payments.reminder_template
    KAPSO_TEMPLATE_LANGUAGE               = var.payments.template_language
    KAPSO_MEDIA_HOSTS                     = join(",", var.payments.media_hosts)
    PAYMENT_RECEIVER_CLABE                = var.payments.receiver_clabe
    PAYMENT_RECEIVER_BANK_CODE            = var.payments.receiver_bank_code
    PAYMENT_RECEIVER_BANK_NAME            = var.payments.receiver_bank_name
    CEP_BANK_NAMES                        = jsonencode(var.payments.bank_names)
    }, var.llm == null ? {} : { LLM_MODEL = var.llm.model, LLM_AUDIO_MODEL = var.llm.audio_model }, var.template_test == null ? {} : {
    KAPSO_TEMPLATE_LANGUAGE               = var.template_test.language
    KAPSO_TEMPLATE_RECORDATORIO           = var.template_test.recordatorio
    KAPSO_TEMPLATE_CONFIRMACION           = var.template_test.confirmacion
  })
  api_secrets = merge(var.payments == null ? {} : {
    PEY_WEBHOOK_SECRET = { id = local.foundation.secret_ids["pey-webhook-secret"], version = var.payments.webhook_secret_version }
    }, {
    MONGO_URI            = { id = local.foundation.secret_ids["api-mongo-uri"], version = var.secret_versions.api_mongo_uri }
    KAPSO_WEBHOOK_SECRET = { id = local.foundation.secret_ids["kapso-webhook-secret"], version = var.secret_versions.kapso_webhook_secret }
  })
  worker_secrets = merge(var.payments == null ? {} : {
    PEY_API_KEY = { id = local.foundation.secret_ids["pey-api-key"], version = var.payments.api_key_version }
    }, var.llm == null ? {} : {
    LLM_API_KEY = { id = local.foundation.secret_ids["llm-api-key"], version = var.llm.api_key_version }
    }, {
    MONGO_URI     = { id = local.foundation.secret_ids["worker-mongo-uri"], version = var.secret_versions.worker_mongo_uri }
    KAPSO_API_KEY = { id = local.foundation.secret_ids["kapso-api-key"], version = var.secret_versions.kapso_api_key }
  })
}

resource "google_cloud_run_v2_service" "api" {
  name                = "${local.config.name}-api"
  location            = local.config.region
  deletion_protection = true
  ingress             = "INGRESS_TRAFFIC_ALL"
  # WhatsApp y el navegador no tienen credenciales IAM. La aplicación valida
  # las firmas y sesiones; este ajuste permite llegar a sus rutas públicas.
  invoker_iam_disabled = true
  scaling {
    min_instance_count = var.api_min_instances
    max_instance_count = 2
  }
  template {
    service_account                  = local.foundation.runtime_service_accounts.api
    execution_environment            = "EXECUTION_ENVIRONMENT_GEN2"
    timeout                          = "30s"
    max_instance_request_concurrency = 20
    vpc_access {
      egress = "ALL_TRAFFIC"
      network_interfaces {
        network    = local.config.network
        subnetwork = local.config.subnetwork
      }
    }
    containers {
      image = var.images.api
      ports { container_port = 3000 }
      resources {
        limits            = { cpu = "1", memory = "512Mi" }
        cpu_idle          = true
        startup_cpu_boost = true
      }
      dynamic "env" {
        for_each = local.api_env
        content {
          name  = env.key
          value = env.value
        }
      }
      dynamic "env" {
        for_each = local.api_secrets
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = env.value.id
              version = env.value.version
            }
          }
        }
      }
      startup_probe {
        failure_threshold = 24
        period_seconds    = 10
        timeout_seconds   = 5
        http_get { path = "/health" }
      }
      # TCP: una caída de Mongo debe alertar, no provocar reinicios masivos.
      liveness_probe {
        period_seconds    = 30
        timeout_seconds   = 5
        failure_threshold = 3
        tcp_socket { port = 3000 }
      }
    }
  }
  lifecycle {
    precondition {
      condition     = startswith(var.images.api, "${local.foundation.image_repository}/api@")
      error_message = "La imagen API debe pertenecer al repositorio de foundation."
    }
  }
}

resource "google_cloud_run_v2_worker_pool" "worker" {
  name                = "${local.config.name}-worker"
  location            = local.config.region
  deletion_protection = true
  scaling {
    scaling_mode          = "MANUAL"
    manual_instance_count = var.worker_instances
  }
  template {
    service_account = local.foundation.runtime_service_accounts.worker
    vpc_access {
      egress = "ALL_TRAFFIC"
      network_interfaces {
        network    = local.config.network
        subnetwork = local.config.subnetwork
      }
    }
    containers {
      image = var.images.worker
      resources { limits = { cpu = "1", memory = "512Mi" } }
      dynamic "env" {
        for_each = local.worker_env
        content {
          name  = env.key
          value = env.value
        }
      }
      dynamic "env" {
        for_each = local.worker_secrets
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = env.value.id
              version = env.value.version
            }
          }
        }
      }
    }
  }
  lifecycle {
    precondition {
      condition     = startswith(var.images.worker, "${local.foundation.image_repository}/worker@")
      error_message = "La imagen worker debe pertenecer al repositorio de foundation."
    }
  }
}
