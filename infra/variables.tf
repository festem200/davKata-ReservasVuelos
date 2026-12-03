variable "project_id" {
  description = "Proyecto de Google Cloud del ambiente temporal."
  type        = string
}

variable "region" {
  description = "Región del ambiente temporal."
  type        = string
  default     = "southamerica-west1"
}
