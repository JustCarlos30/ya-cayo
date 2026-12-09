mock_provider "google" {}

override_data {
  target = data.terraform_remote_state.foundation
  values = {
    outputs = {
      runtime_config = {
        project_id            = "yacayo-test-project", project_number = "123456789012"
        region                = "us-central1", name = "yacayo-test"
        network               = "test-network", subnetwork = "test-subnet"
        notification_channels = []
      }
      image_repository   = "us-central1-docker.pkg.dev/yacayo-test-project/yacayo-test"
      atlas_allowed_cidr = "203.0.113.10/32"
      runtime_service_accounts = {
        api    = "api@yacayo-test-project.iam.gserviceaccount.com"
        worker = "worker@yacayo-test-project.iam.gserviceaccount.com"
      }
      secret_ids = {
        api-mongo-uri = "api-mongo", worker-mongo-uri = "worker-mongo"
        kapso-api-key = "kapso-key", kapso-webhook-secret = "kapso-webhook"
        pey-api-key   = "pey-key", pey-webhook-secret = "pey-webhook", llm-api-key = "llm-key"
      }
    }
  }
}

variables {
  state_bucket          = "test-state"
  business_id           = "consultorio"
  operator_phones       = ["525500000001"]
  kapso_phone_number_id = "1234"
  images = {
    api    = "us-central1-docker.pkg.dev/yacayo-test-project/yacayo-test/api@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    worker = "us-central1-docker.pkg.dev/yacayo-test-project/yacayo-test/worker@sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  }
  secret_versions = { api_mongo_uri = "1", worker_mongo_uri = "1", kapso_api_key = "2", kapso_webhook_secret = "3" }
}

run "sandbox_secure_runtime" {
  command = plan
  assert {
    condition     = google_cloud_run_v2_service.api.template[0].vpc_access[0].egress == "ALL_TRAFFIC" && google_cloud_run_v2_worker_pool.worker.template[0].vpc_access[0].egress == "ALL_TRAFFIC"
    error_message = "Ambos procesos deben salir por NAT para cumplir la lista de acceso de Atlas."
  }
  assert {
    condition     = !contains([for env in google_cloud_run_v2_worker_pool.worker.template[0].containers[0].env : env.name], "KAPSO_TEST_TO")
    error_message = "El sandbox no debe habilitar envíos de plantillas."
  }
  assert {
    condition     = alltrue([for env in google_cloud_run_v2_service.api.template[0].containers[0].env : env.name != "KAPSO_API_KEY"]) && alltrue([for env in google_cloud_run_v2_worker_pool.worker.template[0].containers[0].env : env.name != "KAPSO_WEBHOOK_SECRET"])
    error_message = "Las credenciales de Kapso deben estar separadas por servicio."
  }
  assert {
    condition     = output.public_origin == "https://yacayo-test-api-123456789012.us-central1.run.app"
    error_message = "El origen de login y webhook debe ser determinista."
  }
}

run "production_templates" {
  command = plan
  variables {
    template_test = { recipient = "525500000002", language = "es_MX", recordatorio = "recordatorio", confirmacion = "confirmacion" }
  }
  assert {
    condition     = contains([for env in google_cloud_run_v2_worker_pool.worker.template[0].containers[0].env : env.name], "KAPSO_TEMPLATE_CONFIRMACION")
    error_message = "La prueba real debe configurar ambas plantillas."
  }
}

run "pause_worker" {
  command = plan
  variables { worker_instances = 0 }
  assert {
    condition     = length(google_monitoring_alert_policy.worker_missing) == 0 && google_cloud_run_v2_worker_pool.worker.scaling[0].manual_instance_count == 0
    error_message = "Pausar el worker no debe producir una alerta de ausencia esperada."
  }
}

run "reject_mutable_secrets" {
  command = plan
  variables {
    secret_versions = { api_mongo_uri = "latest", worker_mongo_uri = "1", kapso_api_key = "1", kapso_webhook_secret = "1" }
  }
  expect_failures = [var.secret_versions]
}

run "reject_operator_as_patient" {
  command = plan
  variables {
    template_test = { recipient = "525500000001", language = "es_MX", recordatorio = "recordatorio", confirmacion = "confirmacion" }
  }
  expect_failures = [var.template_test]
}

run "payments_credentials_separated" {
  command = plan
  variables {
    payments = { api_key_id = "01AAAAAAAAAAAAAAAAAAAAAAAA", bank_account_id = "01BBBBBBBBBBBBBBBBBBBBBBBB", api_key_version = "1", webhook_secret_version = "2", reminder_template = "recordatorio" }
    llm      = { api_key_version = "1", model = "configured-model", audio_model = "configured-audio" }
  }
  assert {
    condition     = contains([for env in google_cloud_run_v2_service.api.template[0].containers[0].env : env.name], "PEY_WEBHOOK_SECRET") && !contains([for env in google_cloud_run_v2_service.api.template[0].containers[0].env : env.name], "PEY_API_KEY") && !contains([for env in google_cloud_run_v2_worker_pool.worker.template[0].containers[0].env : env.name], "PEY_WEBHOOK_SECRET") && contains([for env in google_cloud_run_v2_worker_pool.worker.template[0].containers[0].env : env.name], "LLM_API_KEY")
    error_message = "API verifica firmas; solo worker puede crear cobros o llamar al modelo."
  }
}
