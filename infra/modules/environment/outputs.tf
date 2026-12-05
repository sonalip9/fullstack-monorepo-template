output "name" {
  description = "Prefix for every resource in this environment, for example template-dev."
  value       = local.name
}

output "labels" {
  description = "Labels to attach to every resource that supports them."
  value       = local.labels
}

output "deletion_protection" {
  description = "True for production. Resources that can refuse deletion should use it."
  value       = local.is_production
}

output "neon_project_id" {
  description = "ID of this environment's Neon project."
  value       = neon_project.this.id
}

output "neon_host_pooler" {
  description = "Pooled host name of the database. Not secret. Part of DATABASE_URL, which is entered in Doppler."
  value       = neon_project.this.primary_compute.host_pooler
}

output "api_url" {
  description = "Public URL of the API on Render, or null when the API is not deployed."
  value       = one(render_web_service.api[*].url)
}

output "api_service_id" {
  description = "Render service ID, or null when the API is not deployed. Set it as RENDER_SERVICE_ID in the matching GitHub environment."
  value       = one(render_web_service.api[*].id)
}
