resource "mongodbatlas_advanced_cluster" "test" {
  project_id                     = var.atlas_project_id
  name                           = local.config.name
  cluster_type                   = "REPLICASET"
  termination_protection_enabled = true
  replication_specs = [{
    region_configs = [{
      electable_specs       = { instance_size = "M0" }
      provider_name         = "TENANT"
      backing_provider_name = "GCP"
      region_name           = var.atlas_region
      priority              = 7
    }]
  }]
  lifecycle { prevent_destroy = true }
}

resource "mongodbatlas_project_ip_access_list" "runtime" {
  project_id = var.atlas_project_id
  cidr_block = local.foundation.atlas_allowed_cidr
  comment    = "Cloud NAT de Ya Cayo; acceso exclusivo de API y worker"
}

locals {
  # Ambas identidades inicializan los índices al arrancar; los permisos de
  # escritura se limitan a las operaciones usadas por cada servicio.
  permissions = {
    api = {
      FIND         = ["tenant_template_jobs", "business_auth_requests", "business_exchange_limits", "operator_chat_commands", "tenant_test_replies", "payment_patients"]
      INSERT       = ["business_auth_requests", "business_exchange_limits", "operator_chat_commands", "tenant_test_replies", "payment_events"]
      UPDATE       = ["business_auth_requests", "business_exchange_limits", "payment_patients"]
      CREATE_INDEX = ["tenant_template_jobs", "business_auth_requests", "business_exchange_limits", "operator_chat_commands", "tenant_test_replies", "payment_charges", "payment_events", "payment_patients"]
    }
    worker = {
      FIND         = ["tenant_template_jobs", "business_auth_requests", "operator_chat_commands", "tenant_test_replies", "payment_charges", "payment_events", "payment_patients", "assistant_plans", "business_memory"]
      INSERT       = ["tenant_template_jobs", "payment_charges", "payment_patients", "assistant_plans", "business_memory"]
      UPDATE       = ["tenant_template_jobs", "business_auth_requests", "operator_chat_commands", "payment_charges", "payment_events", "payment_patients", "assistant_plans", "business_memory"]
      CREATE_INDEX = ["tenant_template_jobs", "business_auth_requests", "business_exchange_limits", "operator_chat_commands", "tenant_test_replies", "payment_charges", "payment_events", "payment_patients", "assistant_plans", "business_memory"]
    }
  }
}

resource "mongodbatlas_custom_db_role" "runtime" {
  for_each   = local.permissions
  project_id = var.atlas_project_id
  role_name  = "${local.config.name}-${each.key}"
  dynamic "actions" {
    for_each = each.value
    content {
      action = actions.key
      dynamic "resources" {
        for_each = actions.value
        content {
          database_name   = "yacayo"
          collection_name = resources.value
        }
      }
    }
  }
}

resource "mongodbatlas_database_user" "runtime" {
  for_each            = toset(["api", "worker"])
  project_id          = var.atlas_project_id
  username            = "${local.config.name}-${each.key}"
  auth_database_name  = "admin"
  password_wo         = var.mongo_passwords[each.key]
  password_wo_version = var.credential_revision
  roles {
    role_name     = mongodbatlas_custom_db_role.runtime[each.key].role_name
    database_name = "admin"
  }
  scopes {
    name = mongodbatlas_advanced_cluster.test.name
    type = "CLUSTER"
  }
}

resource "google_secret_manager_secret_version" "mongo" {
  for_each = toset(["api", "worker"])
  secret   = "projects/${local.config.project_id}/secrets/${local.foundation.secret_ids["${each.key}-mongo-uri"]}"
  secret_data_wo = format("mongodb+srv://%s:%s@%s/yacayo?authSource=admin&authMechanism=SCRAM-SHA-256&tls=true&retryWrites=false",
    urlencode(mongodbatlas_database_user.runtime[each.key].username),
    replace(urlencode(var.mongo_passwords[each.key]), "+", "%20"),
    trimprefix(mongodbatlas_advanced_cluster.test.connection_strings.standard_srv, "mongodb+srv://")
  )
  secret_data_wo_version = var.credential_revision
  deletion_policy        = "ABANDON"
}

output "mongo_secret_versions" {
  value = { for name, secret in google_secret_manager_secret_version.mongo : name => secret.version }
}
output "cluster_name" { value = mongodbatlas_advanced_cluster.test.name }
