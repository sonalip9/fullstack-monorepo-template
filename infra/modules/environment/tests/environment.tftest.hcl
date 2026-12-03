# Neither provider needs credentials here: the tests plan against mocks.
mock_provider "neon" {}
mock_provider "render" {}

run "names_a_dev_environment" {
  command = plan

  variables {
    project     = "template"
    environment = "dev"
  }

  assert {
    condition     = output.name == "template-dev"
    error_message = "The name should be project-environment."
  }

  assert {
    condition     = output.labels.managed_by == "terraform"
    error_message = "Every environment should be labelled as managed by Terraform."
  }

  assert {
    condition     = output.deletion_protection == false
    error_message = "Dev should not be deletion protected."
  }

  assert {
    condition     = neon_project.this.name == "template-dev"
    error_message = "The Neon project should carry the environment name."
  }
}

run "does_not_deploy_the_api_by_default" {
  command = plan

  variables {
    project     = "template"
    environment = "dev"
  }

  assert {
    condition     = length(render_web_service.api) == 0
    error_message = "No Render service should exist unless deploy_api is true."
  }
}

run "never_deploys_on_its_own" {
  command = plan

  variables {
    project     = "template"
    environment = "stg"
    deploy_api  = true
  }

  assert {
    condition     = render_web_service.api[0].runtime_source.native_runtime.auto_deploy == false
    error_message = "Render should not deploy on its own. GitHub Actions starts every deploy."
  }
}

run "protects_production" {
  command = plan

  variables {
    project     = "template"
    environment = "prd"
    deploy_api  = true
  }

  assert {
    condition     = output.deletion_protection == true
    error_message = "Production should be deletion protected."
  }

  assert {
    condition     = render_web_service.api[0].runtime_source.native_runtime.auto_deploy == false
    error_message = "Production should not deploy on its own."
  }

  assert {
    condition     = startswith(render_web_service.api[0].start_command, "pnpm --filter @template/api db:deploy && ")
    error_message = "Production should run migrations before the API starts."
  }
}

run "defaults_to_the_free_render_plan" {
  command = plan

  variables {
    project     = "template"
    environment = "stg"
    deploy_api  = true
  }

  assert {
    condition     = render_web_service.api[0].plan == "free"
    error_message = "The Render plan should default to free."
  }
}

run "rejects_a_plan_above_standard" {
  command = plan

  variables {
    project     = "template"
    environment = "stg"
    deploy_api  = true
    render_plan = "pro"
  }

  expect_failures = [var.render_plan]
}

run "rejects_an_unknown_environment" {
  command = plan

  variables {
    project     = "template"
    environment = "prod"
  }

  expect_failures = [var.environment]
}

run "rejects_an_invalid_project_name" {
  command = plan

  variables {
    project     = "My Project"
    environment = "dev"
  }

  expect_failures = [var.project]
}
