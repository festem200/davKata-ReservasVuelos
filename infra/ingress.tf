resource "google_compute_global_address" "ingress" {
  name         = "reservas-demo-ingress"
  address_type = "EXTERNAL"
}

output "ingress_ip" {
  description = "Dirección pública reservada para el balanceador HTTPS de la demo."
  value       = google_compute_global_address.ingress.address
}

output "temporary_hostname" {
  description = "Nombre DNS temporal basado en la IP; depende del servicio público sslip.io."
  value       = "${replace(google_compute_global_address.ingress.address, ".", "-")}.sslip.io"
}
