# ADR-0008: Terraform, with state in Cloudflare R2

**Status:** Accepted
**Date:** 2026-12-03

## Context

Parts 3 and 4 added a database and secrets that each need setting up by hand in a dashboard. The template needs the same setup for a dev, a staging and a production environment, and a reader should be able to recreate it. That is infrastructure as code. It needs a tool, a place to keep its state, and a layout.

The series plan left one question open: which infrastructure-as-code tool to cover (CloudFormation or CDK, Terraform or OpenTofu, or something lighter). **Decision taken here, so the work could continue: Terraform.** `SERIES.md` already listed Terraform as the default with OpenTofu and Pulumi as alternatives, and every later part needs providers for Neon, Render and Doppler, which Terraform has.

## Decision

- **Terraform** (checked with 1.17.3). The folders also work with **OpenTofu**, which describes itself as a drop-in replacement ([opentofu.org](https://opentofu.org/)). Terraform's license is the Business Source License 1.1 for versions from 1.6.0 ([LICENSE](https://github.com/hashicorp/terraform/blob/main/LICENSE)). That is fine for using it on your own projects. If the license matters to you, use OpenTofu.
- **State in Cloudflare R2**, through Terraform's `s3` backend. R2 is S3-compatible. Its free tier lists 10 GB-month of storage, 1 million Class A and 10 million Class B requests per month, and free egress ([R2 pricing](https://developers.cloudflare.com/r2/pricing/), checked 2026-12-03). State is a few kilobytes.
- **The S3 backend settings for a non-AWS store:** `skip_credentials_validation`, `skip_region_validation`, `skip_requesting_account_id`, `skip_metadata_api_check` and `skip_s3_checksum` are set, and `endpoints.s3` points at `https://<account id>.r2.cloudflarestorage.com` ([Terraform: S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3), [Cloudflare: R2 with the AWS provider](https://developers.cloudflare.com/r2/examples/terraform-aws/)). R2 names its region `auto` ([R2 S3 API](https://developers.cloudflare.com/r2/api/s3/api/)).
- **Locking with `use_lockfile = true`**, which stores a `.tflock` object next to the state instead of using DynamoDB (deprecated for locking, per the S3 backend page). R2 supports conditional writes with `If-None-Match` on PutObject ([R2 conditional operations](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)), which is what a create-only lock needs. **Not verified:** that Terraform's lock file uses that header, or that locking holds on R2. For one person it is a safety net, not a requirement.
- **Layout:** `infra/bootstrap` (run once, local state, creates the bucket), `infra/modules/environment` (a reusable module) and `infra/envs/{dev,stg,prd}` (one folder per environment, one state key each).
- **Directories, not workspaces.** Each environment is its own folder with its own state file and backend key. The folders can differ (production gets extra resources and protection) and a wrong `cd` is more visible than a wrong `terraform workspace select`. The cost is three small, similar `main.tf` files. The rule of three says to accept that until they actually diverge.
- **The `environment` module starts small and testable offline:** it validates the environment name (`dev`, `stg` or `prd`) and project name, builds the resource name prefix and labels, and turns on deletion protection for production. Its tests use `terraform test` and need no provider or credentials. Part 6 adds the Neon and Render resources to it. Doppler stays outside Terraform ([ADR-0009](0009-neon-and-render-per-environment.md)).
- **Providers are pinned exactly** (`cloudflare/cloudflare` 5.29.0) and lock files are committed, in line with the pin policy in [ADR-0001](0001-monorepo-tooling.md).
- **Credentials are environment variables from Doppler.** The Cloudflare API token needs the Account → _Workers R2 Storage_ → _Edit_ permission to create the bucket, and an S3 access key pair to use it ([R2 API tokens](https://developers.cloudflare.com/r2/api/tokens/)). Tokens never go in a file.
- **No seam folder.** Terraform is a tool that runs beside the code, not a library in it, like Doppler in [ADR-0007](0007-secrets-in-doppler-and-a-typed-config.md). The swap note is [docs/swapping/infrastructure-as-code.md](../swapping/infrastructure-as-code.md).

## Considered options

- **OpenTofu:** the same language and providers, open-source license. A fine default. Terraform won because most guides, providers and tooling name it first, and the folders work with either.
- **Pulumi:** real TypeScript instead of HCL. Attractive in a TypeScript monorepo. It brings an extra service or state backend and a second set of concepts, and plain HCL is easier for a recruiter to skim.
- **AWS CloudFormation or CDK:** ties the infrastructure to AWS. This template does not use AWS.
- **State in AWS S3 or GCS:** well supported. Needs an AWS or Google account for one bucket.
- **HCP Terraform:** hosted state and runs. Convenient, and one more service to depend on and keep up.
- **Local state:** simplest, but only one machine can apply and the state is easy to lose.
- **Terraform workspaces for environments:** one folder, less repetition. Environments cannot differ without conditionals, and the selected workspace is hidden state.

## Consequences

- Creating the bucket is a manual, one-time step with local state. The bootstrap state file must be kept safe.
- `.terraform.lock.hcl` files must be committed. They are created by `terraform init`, which needs access to the provider registry, so they are not in this version's commit. Run `terraform init` in `infra/bootstrap` and commit the result. See the note below.
- **What was and was not checked when this version was built:** the environment was not able to run the Terraform CLI. The `.tf` files and the `terraform test` file were written from the documentation and have **not** been run through `terraform fmt`, `validate`, `test` or `apply`. CI runs `fmt`, `validate` and `test` on every pull request, so the first CI run is the first check. The R2 bucket, the backend and the locking have not been exercised against a real Cloudflare account.
- Swapping to OpenTofu or another backend changes the `backend "s3"` block and the commands in `infra/README.md`. See [docs/swapping/infrastructure-as-code.md](../swapping/infrastructure-as-code.md).
