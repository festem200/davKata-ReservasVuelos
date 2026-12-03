terraform {
  required_version = ">= 1.14.0, < 2.0.0"

  backend "gcs" {
    bucket = "kata-e1-reserva-vuelo-tfstate-662158291646"
    prefix = "bootstrap"
  }

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

provider "google" {
  project = var.project_id
}

variable "project_id" {
  type        = string
  description = "Proyecto que aloja la identidad federada."
}
