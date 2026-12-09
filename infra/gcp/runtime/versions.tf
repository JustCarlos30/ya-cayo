terraform {
  required_version = "~> 1.14.0"
  backend "gcs" {}
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

data "terraform_remote_state" "foundation" {
  backend = "gcs"
  config = {
    bucket = var.state_bucket
    prefix = var.foundation_prefix
  }
}

locals {
  foundation = data.terraform_remote_state.foundation.outputs
  config     = local.foundation.runtime_config
  # URL determinista documentada; evita depender de la URL computada del
  # propio servicio para configurar su origen en el primer despliegue.
  origin = "https://${local.config.name}-api-${local.config.project_number}.${local.config.region}.run.app"
}

provider "google" {
  project = local.config.project_id
  region  = local.config.region
}
