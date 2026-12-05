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

# The API service. Secrets are not set here: Doppler syncs DATABASE_URL and the
# other secrets into the service, so none of them appear in Terraform or its state.
resource "render_web_service" "api" {
  count = var.deploy_api ? 1 : 0

  name   = "${local.name}-api"
  plan   = var.render_plan
  region = var.render_region

  runtime_source = {
    native_runtime = {
      runtime = "node"
      # Production deploys on request (part 7), every other environment on each push.
      auto_deploy   = !local.is_production
      branch        = var.repo_branch
      repo_url      = var.repo_url
      build_command = "corepack enable && pnpm install --frozen-lockfile && pnpm turbo run build --filter=@template/api"
    }
  }

  # Migrations run in the start command, not in `pre_deploy_command`: Render skips
  # the pre-deploy command on the free plan. A failed migration exits before the
  # API starts, so the new version never goes live and Render keeps the old one.
  start_command     = "pnpm --filter @template/api db:deploy && node apps/api/dist/main.js"
  health_check_path = "/health"

  env_vars = {
    NODE_VERSION = { value = "24.15.0" }
    CORS_ORIGIN  = { value = var.cors_origin }
  }

  lifecycle {
    # Doppler adds the secrets to this service. Without this, the next apply
    # would try to remove every variable Terraform does not know about.
    ignore_changes = [env_vars]
  }
}
