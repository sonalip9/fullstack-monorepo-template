output "state_bucket_name" {
  description = "Value for `bucket` in infra/envs/backend.hcl."
  value       = cloudflare_r2_bucket.state.name
}

output "state_endpoint" {
  description = "Value for `endpoints.s3` in infra/envs/backend.hcl."
  value       = "https://${var.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com"
}
