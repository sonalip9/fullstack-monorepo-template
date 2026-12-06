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
  description = "Pooled host name of the database. Not secret. Part of DATABASE_URL, which goes into Doppler."
  value       = neon_project.this.primary_compute.host_pooler
}
