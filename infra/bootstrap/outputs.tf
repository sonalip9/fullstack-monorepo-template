output "state_bucket_name" {
  description = "Value for `bucket` in infra/envs/backend.hcl."
  value       = cloudflare_r2_bucket.state.name
}

output "state_endpoint" {
  description = "Value for `endpoints.s3` in infra/envs/backend.hcl."
  value       = "https://${var.cloudflare_account_id}.r2.cloudflarestorage.com"
}
