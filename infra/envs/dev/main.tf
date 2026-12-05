terraform {
  required_version = ">= 1.10"

  # Bucket and endpoint come from ../backend.hcl (see infra/README.md).
  # A backend block cannot use variables, so only the fixed settings live here.
  backend "s3" {
    key    = "envs/dev/terraform.tfstate"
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
    render = {
      source  = "render-oss/render"
      version = "1.9.1"
    }
  }
}

# Credentials come from NEON_API_KEY, RENDER_API_KEY and RENDER_OWNER_ID.
provider "neon" {}
provider "render" {}

module "environment" {
  source = "../../modules/environment"

  project     = "template"
  environment = "dev"
  deploy_api  = false
}

output "name" {
  value = module.environment.name
}

output "neon_host_pooler" {
  value = module.environment.neon_host_pooler
}

output "api_url" {
  value = module.environment.api_url
}

output "api_service_id" {
  value = module.environment.api_service_id
}
