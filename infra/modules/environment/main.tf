locals {
  name          = "${var.project}-${var.environment}"
  is_production = var.environment == "prd"

  labels = {
    project     = var.project
    environment = var.environment
    managed_by  = "terraform"
  }
}

# One Neon project per environment, so state, branches and quotas stay separate.
# Database passwords are not attributes of this resource: the provider hands out
# connection strings only as ephemeral values, which never reach the state file.
resource "neon_project" "this" {
  name      = local.name
  org_id    = var.neon_org_id
  region_id = var.neon_region

  branch = {
    name = "main"
  }
}
