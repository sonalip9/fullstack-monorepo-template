terraform {
  required_version = ">= 1.10"

  # Bucket and endpoint come from ../backend.hcl (see infra/README.md).
  # A backend block cannot use variables, so only the fixed settings live here.
  backend "s3" {
    key    = "envs/prd/terraform.tfstate"
    region = "auto"

    # R2 is S3-compatible but is not AWS: skip the checks that call AWS-only APIs.
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true

    # Lock with a file in the bucket instead of DynamoDB.
    use_lockfile = true
  }

  required_providers {
    neon = {
      source  = "neondatabase/neon"
      version = "0.19.0-beta.4"
    }
  }
}

# The credential comes from NEON_API_KEY.
provider "neon" {}

# Uppercase on purpose: Doppler only accepts uppercase secret names, and Terraform
# reads this from TF_VAR_NEON_ORG_ID. Leave it unset for a personal Neon account.
variable "NEON_ORG_ID" {
  description = "Neon organization ID, from `neonctl orgs list`."
  type        = string
  default     = null
}

module "environment" {
  source = "../../modules/environment"

  project     = "template"
  environment = "prd"
  neon_org_id = var.NEON_ORG_ID
}

output "name" {
  value = module.environment.name
}

output "neon_project_id" {
  value = module.environment.neon_project_id
}

output "neon_host_pooler" {
  value = module.environment.neon_host_pooler
}
