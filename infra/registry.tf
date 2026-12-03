resource "google_artifact_registry_repository" "reservas" {
  location      = var.region
  repository_id = "reservas-demo"
  description   = "Imágenes de la demostración temporal de reservas"
  format        = "DOCKER"
}
