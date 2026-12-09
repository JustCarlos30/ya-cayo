locals {
  services = toset([
    "serviceusage.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "iam.googleapis.com",
    "run.googleapis.com",
    "compute.googleapis.com",
    "artifactregistry.googleapis.com",
    "secretmanager.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "cloudbilling.googleapis.com",
    "billingbudgets.googleapis.com",
  ])
  # Solo contenedores de secretos. Los valores se cargan fuera de Terraform.
  secrets = toset([
    "api-mongo-uri",
    "worker-mongo-uri",
    "kapso-api-key",
    "kapso-webhook-secret",
    "pey-api-key",
    "pey-webhook-secret",
    "llm-api-key",
  ])
  secret_access = {
    api_pey      = { identity = "api", secret = "pey-webhook-secret" }
    worker_pey   = { identity = "worker", secret = "pey-api-key" }
    worker_llm   = { identity = "worker", secret = "llm-api-key" }
    api_mongo    = { identity = "api", secret = "api-mongo-uri" }
    api_webhook  = { identity = "api", secret = "kapso-webhook-secret" }
    worker_mongo = { identity = "worker", secret = "worker-mongo-uri" }
    worker_kapso = { identity = "worker", secret = "kapso-api-key" }
  }
}

resource "google_project_service" "enabled" {
  for_each           = local.services
  service            = each.value
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "images" {
  location      = var.region
  repository_id = var.name
  description   = "Imágenes de API y worker de Ya Cayó"
  format        = "DOCKER"
  depends_on    = [google_project_service.enabled]
}

resource "google_service_account" "runtime" {
  for_each     = toset(["api", "worker"])
  account_id   = "${var.name}-${each.value}"
  display_name = "Ya Cayó ${each.value}"
  depends_on   = [google_project_service.enabled]
}

resource "google_secret_manager_secret" "runtime" {
  for_each  = local.secrets
  secret_id = "${var.name}-${each.value}"
  replication {
    auto {}
  }
  lifecycle {
    prevent_destroy = true
  }
  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret_iam_member" "runtime" {
  for_each  = local.secret_access
  secret_id = google_secret_manager_secret.runtime[each.value.secret].id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime[each.value.identity].email}"
}

data "google_project" "current" {
  project_id = var.project_id
}
