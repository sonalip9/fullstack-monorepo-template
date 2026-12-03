resource "cloudflare_r2_bucket" "state" {
  account_id = var.cloudflare_account_id
  name       = var.state_bucket_name
  location   = var.state_bucket_location

  lifecycle {
    # Losing this bucket loses the record of everything Terraform manages.
    prevent_destroy = true
  }
}
