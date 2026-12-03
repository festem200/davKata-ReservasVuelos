resource "google_service_account" "gke_nodes" {
  account_id   = "reservas-demo-nodes"
  display_name = "Nodos de la demo de reservas"
}

resource "google_project_iam_member" "gke_nodes" {
  project = var.project_id
  role    = "roles/container.defaultNodeServiceAccount"
  member  = "serviceAccount:${google_service_account.gke_nodes.email}"
}

resource "google_project_iam_member" "github_deployer" {
  project = var.project_id
  role    = "roles/container.developer"
  member  = "serviceAccount:reservas-github-prod@${var.project_id}.iam.gserviceaccount.com"
}

resource "google_container_cluster" "reservas" {
  name                = "reservas-demo"
  location            = var.region
  enable_autopilot    = true
  network             = google_compute_network.reservas.id
  subnetwork          = google_compute_subnetwork.reservas.id
  deletion_protection = true

  ip_allocation_policy {
    cluster_secondary_range_name  = "pods"
    services_secondary_range_name = "services"
  }

  private_cluster_config {
    enable_private_nodes    = true
    enable_private_endpoint = false
    master_ipv4_cidr_block  = "172.16.0.0/28"
  }

  cluster_autoscaling {
    auto_provisioning_defaults {
      service_account = google_service_account.gke_nodes.email
    }
  }

  depends_on = [google_project_iam_member.gke_nodes]
}
