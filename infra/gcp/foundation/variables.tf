variable "project_id" {
  type        = string
  description = "Proyecto GCP existente con facturación habilitada."
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "name" {
  type    = string
  default = "yacayo-test"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{4,19}$", var.name))
    error_message = "Usa entre 5 y 20 caracteres: minúsculas, dígitos y guiones."
  }
}

variable "alert_email" {
  type        = string
  default     = ""
  description = "Correo para alertas operativas; vacío no crea canal ni política."
}

variable "billing_account_id" {
  type        = string
  default     = ""
  description = "ID de facturación XXXXXX-XXXXXX-XXXXXX; vacío omite presupuesto."
}

variable "monthly_budget" {
  type    = number
  default = 25
  validation {
    condition     = var.monthly_budget > 0 && floor(var.monthly_budget) == var.monthly_budget
    error_message = "El presupuesto debe ser un número entero positivo."
  }
}

variable "billing_currency" {
  type        = string
  default     = "USD"
  description = "Debe coincidir con la moneda de la cuenta de facturación."
}
