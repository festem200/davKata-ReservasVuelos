resource "google_artifact_registry_repository" "reservas" {
  location      = var.region
  repository_id = "reservas-demo"
  description   = "Imágenes de la demostración temporal de reservas"
  format        = "DOCKER"
}

resource "google_artifact_registry_repository_iam_member" "nodes_reader" {
  project    = var.project_id
  location   = var.region
  repository = google_artifact_registry_repository.reservas.name
  role       = "roles/artifactregistry.reader"
  member     = "serviceAccount:${google_service_account.gke_nodes.email}"
}

resource "google_artifact_registry_repository_iam_member" "github_writer" {
  project    = var.project_id
  location   = var.region
  repository = google_artifact_registry_repository.reservas.name
  role       = "roles/artifactregistry.writer"
  member     = "serviceAccount:reservas-github-prod@${var.project_id}.iam.gserviceaccount.com"
}
