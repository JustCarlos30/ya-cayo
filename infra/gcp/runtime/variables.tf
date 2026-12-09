variable "state_bucket" {
  type = string
}

variable "foundation_prefix" {
  type    = string
  default = "yacayo/test/foundation"
}

variable "images" {
  type = object({ api = string, worker = string })
  validation {
    condition = alltrue([
      for image in [var.images.api, var.images.worker] :
      can(regex("^[a-z0-9-]+-docker\\.pkg\\.dev/[^@]+@sha256:[a-f0-9]{64}$", image))
    ])
    error_message = "Ambas imágenes deben ser de Artifact Registry y estar fijadas por digest sha256."
  }
}

variable "secret_versions" {
  type = object({
    api_mongo_uri        = string
    worker_mongo_uri     = string
    kapso_api_key        = string
    kapso_webhook_secret = string
  })
  description = "Números de versiones existentes en Secret Manager; nunca valores ni latest."
  validation {
    condition     = alltrue([for version in values(var.secret_versions) : can(regex("^[1-9][0-9]*$", version))])
    error_message = "Fija versiones numéricas de secretos para poder reproducir y revertir despliegues."
  }
}

variable "business_id" {
  type = string
  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9_-]{0,63}$", var.business_id))
    error_message = "Identificador de empresa inválido."
  }
}

variable "operator_phones" {
  type = list(string)
  validation {
    condition = length(var.operator_phones) >= 1 && length(var.operator_phones) <= 16 && length(distinct(var.operator_phones)) == length(var.operator_phones) && alltrue([
      for phone in var.operator_phones : can(regex("^[1-9][0-9]{6,14}$", phone))
    ])
    error_message = "Usa de 1 a 16 teléfonos distintos, internacionales, solo dígitos."
  }
}

variable "kapso_phone_number_id" {
  type = string
  validation {
    condition     = can(regex("^[0-9]+$", var.kapso_phone_number_id))
    error_message = "Indica el Phone Number ID numérico de Kapso."
  }
}

variable "business_chat_phone" {
  type    = string
  default = ""
  validation {
    condition     = var.business_chat_phone == "" || can(regex("^[1-9][0-9]{6,14}$", var.business_chat_phone))
    error_message = "Teléfono público internacional solo dígitos, o vacío."
  }
}

variable "template_test" {
  description = "null para sandbox/comandos. Requiere producción y plantillas APPROVED."
  type = object({
    recipient    = string
    language     = string
    recordatorio = string
    confirmacion = string
  })
  default = null
  validation {
    condition = var.template_test == null ? true : (
      can(regex("^[1-9][0-9]{6,14}$", var.template_test.recipient)) &&
      !contains(var.operator_phones, var.template_test.recipient) &&
      can(regex("^[a-z]{2,3}(_[A-Z]{2})?$", var.template_test.language)) &&
      can(regex("^[a-z0-9_]+$", var.template_test.recordatorio)) &&
      can(regex("^[a-z0-9_]+$", var.template_test.confirmacion))
    )
    error_message = "Configura paciente distinto de operadoras, idioma y nombres de ambas plantillas."
  }
}

variable "worker_instances" {
  type    = number
  default = 1
  validation {
    condition     = contains([0, 1], var.worker_instances)
    error_message = "Esta prueba usa 1 worker, o 0 para pausar procesamiento."
  }
}

variable "api_min_instances" {
  type    = number
  default = 1
  validation {
    condition     = contains([0, 1], var.api_min_instances)
    error_message = "Usa 1 para evitar arranques en frío del webhook, o 0 para pruebas sin garantía de latencia."
  }
}

variable "enable_monitoring" {
  type    = bool
  default = true
}

variable "payments" {
  description = "Activa cobros PEY. Versiones de secretos, nunca valores. CEP es evidencia adicional."
  type = object({
    api_key_id             = string
    bank_account_id        = string
    api_key_version        = string
    webhook_secret_version = string
    reminder_template      = string
    template_language      = optional(string, "es_MX")
    media_hosts            = optional(list(string), ["lookaside.fbsbx.com"])
    receiver_clabe         = optional(string, "")
    receiver_bank_code     = optional(string, "")
    receiver_bank_name     = optional(string, "")
    bank_names             = optional(map(string), {})
  })
  default = null
  validation {
    condition = var.payments == null ? true : (
      can(regex("^[0-9A-HJKMNP-TV-Z]{26}$", var.payments.api_key_id)) &&
      can(regex("^[0-9A-HJKMNP-TV-Z]{26}$", var.payments.bank_account_id)) &&
      can(regex("^[1-9][0-9]*$", var.payments.api_key_version)) &&
      can(regex("^[1-9][0-9]*$", var.payments.webhook_secret_version)) &&
      can(regex("^[a-z0-9_]+$", var.payments.reminder_template))
    )
    error_message = "Configura IDs PEY, versiones numéricas y plantilla aprobada."
  }
}

variable "llm" {
  description = "Interpretación opcional de propuestas; exige modelo de texto/visión y transcripción explícitos."
  type        = object({ api_key_version = string, model = string, audio_model = string })
  default     = null
  validation {
    condition = var.llm == null ? true : (
      var.payments != null && can(regex("^[1-9][0-9]*$", var.llm.api_key_version)) &&
      length(trimspace(var.llm.model)) > 0 && length(trimspace(var.llm.audio_model)) > 0
    )
    error_message = "LLM requiere payments, versión de secreto y ambos modelos."
  }
}
