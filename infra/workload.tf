resource "google_service_account" "application" {
  account_id   = "reservas-demo-app"
  display_name = "Aplicación de reservas: acceso a Cloud SQL"
}

resource "google_project_iam_member" "application_cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.application.email}"
}

resource "google_service_account_iam_member" "application_workload" {
  service_account_id = google_service_account.application.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "serviceAccount:${var.project_id}.svc.id.goog[default/reservas-app]"
}
