variable "CLOUDFLARE_ACCOUNT_ID" {
  description = "Cloudflare account ID. Set it with TF_VAR_CLOUDFLARE_ACCOUNT_ID. The name is uppercase because Doppler only allows uppercase secret names."
  type        = string
}

variable "state_bucket_name" {
  description = "Name of the R2 bucket that holds Terraform state. Must be unique in your account."
  type        = string
  default     = "template-terraform-state"
}

variable "state_bucket_location" {
  description = "R2 location hint, only honored when the bucket is first created."
  type        = string
  default     = "weur"

  validation {
    condition     = contains(["apac", "eeur", "enam", "weur", "wnam", "oc"], var.state_bucket_location)
    error_message = "state_bucket_location must be one of: apac, eeur, enam, weur, wnam, oc."
  }
}
