mock_provider "google" {}
mock_provider "mongodbatlas" {}

override_data {
  target = data.terraform_remote_state.foundation
  values = {
    outputs = {
      runtime_config = {
        project_id = "yacayo-test-project", region = "us-central1", name = "yacayo-test"
      }
      atlas_allowed_cidr = "203.0.113.10/32"
      secret_ids         = { api-mongo-uri = "api-mongo", worker-mongo-uri = "worker-mongo" }
    }
  }
}

variables {
  state_bucket     = "test-state"
  atlas_project_id = "aaaaaaaaaaaaaaaaaaaaaaaa"
  mongo_passwords = {
    api    = "synthetic-api-only-for-mock-tests"
    worker = "synthetic-worker-only-for-mock-tests"
  }
}

run "isolated_database" {
  command = plan
  assert {
    condition     = mongodbatlas_project_ip_access_list.runtime.cidr_block == "203.0.113.10/32"
    error_message = "Atlas debe admitir únicamente la IP de NAT."
  }
  assert {
    condition     = mongodbatlas_advanced_cluster.test.replication_specs[0].region_configs[0].electable_specs.instance_size == "M0"
    error_message = "No crear un tier de pago por defecto para la prueba."
  }
  assert {
    condition     = alltrue(flatten([for role in mongodbatlas_custom_db_role.runtime : [for action in role.actions : [for resource in action.resources : resource.database_name == "yacayo" && resource.collection_name != ""]]]))
    error_message = "Los roles deben estar limitados a colecciones concretas de yacayo."
  }
  assert {
    condition     = alltrue([for role in mongodbatlas_database_user.runtime["worker"].roles : role.role_name != "atlasAdmin" && role.role_name != "readWriteAnyDatabase"])
    error_message = "El runtime no debe recibir permisos administrativos."
  }
}

run "reject_shared_password" {
  command = plan
  variables {
    mongo_passwords = { api = "same-synthetic-password-for-test", worker = "same-synthetic-password-for-test" }
  }
  expect_failures = [var.mongo_passwords]
}
