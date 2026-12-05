terraform {
  required_version = ">= 1.10"

  # No remote backend on purpose: this layer creates the bucket the others use
  # for state, so its own state stays local (see infra/README.md).
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.29.0"
    }
  }
}

# The API token is read from the CLOUDFLARE_API_TOKEN environment variable.
provider "cloudflare" {}
