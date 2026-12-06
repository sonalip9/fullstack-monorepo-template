# The provider needs no credentials here: the tests plan against a mock.
mock_provider "neon" {}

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

run "protects_production" {
  command = plan

  variables {
    project     = "template"
    environment = "prd"
  }

  assert {
    condition     = output.deletion_protection == true
    error_message = "Production should be deletion protected."
  }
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
