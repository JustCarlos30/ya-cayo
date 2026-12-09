output "image_repository" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
}

output "runtime_service_accounts" {
  value = { for name, account in google_service_account.runtime : name => account.email }
}

output "secret_ids" {
  value = { for name, secret in google_secret_manager_secret.runtime : name => secret.secret_id }
}

output "project_number" {
  value = data.google_project.current.number
}

output "budget_enabled" {
  value = var.billing_account_id != ""
}

output "runtime_alerts_enabled" {
  value = var.alert_email != ""
}

output "runtime_config" {
  value = {
    project_id            = var.project_id
    project_number        = data.google_project.current.number
    region                = var.region
    name                  = var.name
    network               = google_compute_network.runtime.name
    subnetwork            = google_compute_subnetwork.runtime.name
    notification_channels = google_monitoring_notification_channel.email[*].name
  }
}

output "atlas_allowed_cidr" {
  value = "${google_compute_address.egress.address}/32"
}
