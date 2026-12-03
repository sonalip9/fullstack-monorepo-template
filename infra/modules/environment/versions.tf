terraform {
  required_version = ">= 1.10"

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
