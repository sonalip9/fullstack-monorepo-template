variable "project" {
  description = "Short project name. Prefixes every resource name."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}$", var.project))
    error_message = "project must be 2 to 21 characters: lowercase letters, digits and hyphens, starting with a letter."
  }
}

variable "environment" {
  description = "Which environment this is. Decides naming and deletion protection."
  type        = string

  validation {
    condition     = contains(["dev", "stg", "prd"], var.environment)
    error_message = "environment must be one of: dev, stg, prd."
  }
}

variable "neon_org_id" {
  description = "Neon organization ID. Leave null for a personal account."
  type        = string
  default     = null
}

variable "neon_region" {
  description = "Neon region for the project. aws-us-east-2 is in Ohio, next to the Render region in render.yaml."
  type        = string
  default     = "aws-us-east-2"
}
