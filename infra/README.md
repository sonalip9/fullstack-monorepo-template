# Infrastructure

Terraform for the environments this template runs in. See [ADR-0008](../docs/adr/0008-terraform-with-state-in-cloudflare-r2.md) for why it looks like this.

```
infra/
├── bootstrap/            # run once, by hand, with local state: creates the R2 state bucket
├── modules/environment/  # reusable module: naming, labels, deletion protection (tested)
└── envs/
    ├── dev/              # one folder per environment, each with its own state file
    ├── stg/
    └── prd/
```

## Requirements

- Terraform 1.10 or newer (this template is checked with 1.17.3). OpenTofu works too: replace `terraform` with `tofu`.
- A Cloudflare account. R2 has a free tier, but it asks for a payment method when you enable it.
- Credentials as environment variables, never in files. Store them in Doppler (project `template-infra`, see `doppler.yaml`) and run commands with `doppler run --`.

| Variable                       | What                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`         | API token with Account → _Workers R2 Storage_ → _Edit_ (My Profile → API Tokens → Create Custom Token), to create the bucket |
| `TF_VAR_CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID                                                                                                   |
| `NEON_API_KEY`                 | Neon API key (personal or organization) for the environment folders                                                          |
| `RENDER_API_KEY`               | Render API key                                                                                                               |
| `RENDER_OWNER_ID`              | Render workspace ID (starts with `usr-` or `tea-`)                                                                           |
| `AWS_ACCESS_KEY_ID`            | Access Key ID of an R2 API token with object read and write on the bucket, for the state backend                             |
| `AWS_SECRET_ACCESS_KEY`        | Secret Access Key of the same token                                                                                          |

Create the Doppler project and add the four values (each command asks for the value, so a token never lands in your shell history). Do this before `pnpm secrets:setup`, because `doppler.yaml` now lists this project:

```bash
doppler projects create template-infra --description "Terraform credentials"
doppler secrets set CLOUDFLARE_API_TOKEN --project template-infra --config dev
doppler secrets set TF_VAR_CLOUDFLARE_ACCOUNT_ID --project template-infra --config dev
doppler secrets set AWS_ACCESS_KEY_ID --project template-infra --config dev
doppler secrets set AWS_SECRET_ACCESS_KEY --project template-infra --config dev
```

Each command prompts for the value: paste it, press Enter twice, type a `.` on its own line and press Enter. On macOS you can pipe the copied value instead, for example `pbpaste | doppler secrets set CLOUDFLARE_API_TOKEN --project template-infra --config dev`. Check the result with `doppler run -- sh -c 'printenv CLOUDFLARE_API_TOKEN | wc -c'` from `infra/`, which must print more than 1.

The two Cloudflare tokens can only be created in the dashboard, because creating a token needs a token. The account ID is not a secret: in the Cloudflare dashboard open Workers & Pages and copy **Account ID** under Account Details ([Cloudflare: find your account ID](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/)).

## 1. Bootstrap (once)

The state bucket cannot hold the state of the code that creates it, so this layer keeps its state in a local file.

```bash
cd infra/bootstrap
doppler run -- terraform init
doppler run -- terraform apply
terraform output
```

The local `terraform.tfstate` is git-ignored. It holds the bucket name and ID, no secrets. Keep a copy somewhere safe. If you lose it, import the bucket with `terraform import`.

## 2. Point the environments at the bucket

```bash
cp infra/envs/backend.hcl.example infra/envs/backend.hcl   # fill in the two outputs
cd infra/envs/dev
doppler run -- terraform init -backend-config=../backend.hcl
doppler run -- terraform plan
```

Each environment stores its state under its own key (`envs/dev/terraform.tfstate`), so a mistake in `dev` cannot touch `prd`.

## 3. Create an environment

```bash
cd infra/envs/stg
doppler run -- terraform apply
terraform output
```

Before you apply an environment that deploys the API on the free plan, build the patched Render provider (see [Free plan](#free-plan-build-the-patched-render-provider-first) below). This creates the environment's Neon project and, where `deploy_api` is on, a Render web service. Then three steps by hand, once per environment, because Terraform never sees a secret:

1. **Put the database URLs in Doppler.** Copy the pooled and the direct connection string from the Neon console into the `template` project's config for that environment (`DATABASE_URL` pooled, `DIRECT_URL` direct). The module outputs `neon_host_pooler` so you can check the host.
2. **Give GitHub the service ID.** `terraform output api_service_id` prints it. Add it as the variable `RENDER_SERVICE_ID` in the matching GitHub environment (see [docs/releasing.md](../docs/releasing.md)).
3. **Sync Doppler to Render.** In Doppler, add the Render integration for that config and the `<project>-<env>-api` service. Doppler then writes the secrets into the service. The service's `env_vars` are ignored by Terraform for this reason.

| Environment | Neon project   | Render service                | Deploys                        |
| ----------- | -------------- | ----------------------------- | ------------------------------ |
| `dev`       | `template-dev` | none (run the API locally)    |                                |
| `stg`       | `template-stg` | `template-stg-api`, free plan | on every push to `main`        |
| `prd`       | `template-prd` | `template-prd-api`, free plan | by hand, see docs/releasing.md |

### Free plan: build the patched Render provider first

Render provider 1.9.1 sends a `maintenance_mode` field on every create and update of a web service, and Render rejects that field for free services. Creating a free service may work, but changing one later fails. [Upstream PR #105](https://github.com/render-oss/terraform-provider-render/pull/105) fixes it and was not in a release when this was written (v1.9.1 is the latest). Until it ships, build the provider from that commit. You need `git` and `go`:

```bash
infra/scripts/build-render-provider.sh
export TF_CLI_CONFIG_FILE="$PWD/infra/.local-providers/terraformrc"
```

Export the variable in every shell that runs Terraform for `stg` or `prd`, and run `terraform init` after you export it. Terraform then prints "Provider development overrides are in effect", which is expected. The script pins the PR's reviewed commit; read the [diff](https://github.com/render-oss/terraform-provider-render/pull/105/files) first, it is a few lines. CI is not affected, because its tests use mock providers. When a release includes the fix, delete the script and `.local-providers`, and raise the provider version in `infra/modules/environment/versions.tf`.

## Checks without credentials

These need no Cloudflare access and run in CI:

```bash
terraform fmt -check -recursive infra
cd infra/modules/environment && terraform init -backend=false && terraform validate && terraform test   # downloads providers, needs no credentials
```

## Rules

- Providers are pinned to an exact version, and each folder's `.terraform.lock.hcl` is committed.
- Never commit `*.tfstate`, `*.tfplan`, `backend.hcl` or a token.
- Add a resource to a module, not to an environment folder, once two environments need it.
