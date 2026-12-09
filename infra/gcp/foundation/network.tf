resource "google_compute_network" "runtime" {
  name                    = "${var.name}-runtime"
  auto_create_subnetworks = false
  depends_on              = [google_project_service.enabled]
}

resource "google_compute_subnetwork" "runtime" {
  name                     = "${var.name}-runtime"
  network                  = google_compute_network.runtime.id
  region                   = var.region
  ip_cidr_range            = "10.42.0.0/26"
  private_ip_google_access = true
}

resource "google_compute_address" "egress" {
  name       = "${var.name}-egress"
  region     = var.region
  depends_on = [google_project_service.enabled]
}

resource "google_compute_router" "runtime" {
  name    = "${var.name}-runtime"
  network = google_compute_network.runtime.id
  region  = var.region
}

resource "google_compute_router_nat" "runtime" {
  name                               = "${var.name}-runtime"
  router                             = google_compute_router.runtime.name
  region                             = var.region
  nat_ip_allocate_option             = "MANUAL_ONLY"
  nat_ips                            = [google_compute_address.egress.self_link]
  source_subnetwork_ip_ranges_to_nat = "LIST_OF_SUBNETWORKS"
  subnetwork {
    name                    = google_compute_subnetwork.runtime.id
    source_ip_ranges_to_nat = ["ALL_IP_RANGES"]
  }
  log_config {
    enable = true
    filter = "ERRORS_ONLY"
  }
}
