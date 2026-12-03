resource "google_service_account" "github_production" {
  account_id   = "reservas-github-prod"
  display_name = "GitHub Actions - producción de reservas"
}

resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "reservas-github"
  display_name              = "GitHub Actions Reservas"
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub Actions producción"

  attribute_mapping = {
    "google.subject"          = "assertion.sub"
    "attribute.repository_id" = "assertion.repository_id"
  }

  attribute_condition = "assertion.repository_id == '1481095998' && assertion.repository_owner_id == '176748076' && assertion.ref == 'refs/heads/main' && assertion.environment == 'main'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account_iam_member" "github_production" {
  service_account_id = google_service_account.github_production.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository_id/1481095998"
}

output "workload_identity_provider" {
  value = google_iam_workload_identity_pool_provider.github.name
}

output "service_account" {
  value = google_service_account.github_production.email
}
