resource "google_compute_network" "reservas" {
  name                    = "reservas-demo"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "reservas" {
  name                     = "reservas-demo"
  region                   = var.region
  network                  = google_compute_network.reservas.id
  ip_cidr_range            = "10.20.0.0/20"
  private_ip_google_access = true

  secondary_ip_range {
    range_name    = "pods"
    ip_cidr_range = "10.32.0.0/16"
  }

  secondary_ip_range {
    range_name    = "services"
    ip_cidr_range = "10.48.0.0/20"
  }
}

resource "google_compute_global_address" "private_services" {
  name          = "reservas-demo-private-services"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  address       = "10.64.0.0"
  prefix_length = 16
  network       = google_compute_network.reservas.id
}

resource "google_service_networking_connection" "private_services" {
  network                 = google_compute_network.reservas.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_services.name]
}

resource "google_compute_router" "reservas" {
  name    = "reservas-demo-router"
  region  = var.region
  network = google_compute_network.reservas.id
}

resource "google_compute_router_nat" "reservas" {
  name                               = "reservas-demo-nat"
  router                             = google_compute_router.reservas.name
  region                             = var.region
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "LIST_OF_SUBNETWORKS"

  subnetwork {
    name                    = google_compute_subnetwork.reservas.id
    source_ip_ranges_to_nat = ["ALL_IP_RANGES"]
  }
}
