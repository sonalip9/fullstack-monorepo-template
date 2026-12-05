locals {
  name          = "${var.project}-${var.environment}"
  is_production = var.environment == "prd"

  labels = {
    project     = var.project
    environment = var.environment
    managed_by  = "terraform"
  }
}
