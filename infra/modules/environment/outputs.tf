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
