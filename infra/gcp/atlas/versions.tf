terraform {
  required_version = "~> 1.14.0"
  backend "gcs" {}
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
    mongodbatlas = {
      source  = "mongodb/mongodbatlas"
      version = "~> 2.23"
    }
  }
}

# Credenciales administrativas de Atlas por entorno, nunca en tfvars/state.
provider "mongodbatlas" {}

data "terraform_remote_state" "foundation" {
  backend = "gcs"
  config  = { bucket = var.state_bucket, prefix = var.foundation_prefix }
}

locals {
  foundation = data.terraform_remote_state.foundation.outputs
  config     = local.foundation.runtime_config
}

provider "google" {
  project = local.config.project_id
  region  = local.config.region
}
