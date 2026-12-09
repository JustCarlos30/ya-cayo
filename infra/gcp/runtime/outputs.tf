output "public_origin" { value = local.origin }
output "kapso_webhook_url" { value = "${local.origin}/webhooks/kapso" }
output "api_service" { value = google_cloud_run_v2_service.api.name }
output "worker_pool" { value = google_cloud_run_v2_worker_pool.worker.name }
output "atlas_allowed_cidr" { value = local.foundation.atlas_allowed_cidr }
output "pey_webhook_url" { value = var.payments == null ? null : "${local.origin}/webhooks/pey" }
