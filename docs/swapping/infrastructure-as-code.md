# Swapping the infrastructure-as-code tool or the state store

Current choice: Terraform with state in Cloudflare R2. See [ADR-0008](../adr/0008-terraform-with-state-in-cloudflare-r2.md). Nothing in `apps/` or `packages/` imports it.

## Swapping Terraform for OpenTofu

Replace `terraform` with `tofu` in `infra/README.md` and CI (`opentofu/setup-opentofu` instead of `hashicorp/setup-terraform`). The `.tf` files, the module and `terraform test` files work as they are. Re-run `init` to refresh the lock files.

## Swapping the state store

Edit the `backend "s3"` block in each `infra/envs/*/main.tf` and `infra/envs/backend.hcl.example`.

| Store            | Notes                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| AWS S3           | Remove the `skip_*` settings and the endpoint. Locking uses `use_lockfile` too. Needs an AWS account. |
| Google Cloud GCS | Use the `gcs` backend. Locking is built in.                                                           |
| HCP Terraform    | Use a `cloud` block. Hosted state and runs, one more service.                                         |

Move existing state with `terraform init -migrate-state`. Then retire `infra/bootstrap`, or point it at the new store's setup.

## Swapping Terraform for Pulumi

### What to rewrite

- `infra/`: everything. The module becomes a Pulumi component, and the folders become stacks.
- CI: the Terraform job.
- `doppler.yaml`'s `infra` entry stays if you keep Doppler for the Pulumi token.

### What stays untouched

- `apps/*`, `packages/*` and the rest of the CI.

## Rough size

OpenTofu: minutes. A different state store: under an hour, plus the state migration. Pulumi: a day, because the module, the tests and the bootstrap all change language.
