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
  description = "Neon region for the project. aws-us-east-2 is in Ohio, next to Render's ohio region."
  type        = string
  default     = "aws-us-east-2"
}

variable "deploy_api" {
  description = "Create a Render web service for the API. Render's provider only accepts paid plans, so dev leaves this off and runs the API locally."
  type        = bool
  default     = false
}

variable "render_plan" {
  description = "Render instance plan. A cost guardrail: only the two smallest paid plans are allowed."
  type        = string
  default     = "starter"

  validation {
    condition     = contains(["starter", "standard"], var.render_plan)
    error_message = "render_plan must be starter or standard. Raise this list on purpose if you need more."
  }
}

variable "render_region" {
  description = "Render region for the API service."
  type        = string
  default     = "ohio"
}

variable "repo_url" {
  description = "HTTPS URL of the repository Render builds."
  type        = string
  default     = "https://github.com/sonalip9/fullstack-monorepo-template"
}

variable "repo_branch" {
  description = "Branch Render builds."
  type        = string
  default     = "main"
}

variable "cors_origin" {
  description = "Origin the API allows for browser calls (the web app's URL)."
  type        = string
  default     = "http://localhost:3001"
}
