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

`pnpm template infra` runs the steps below for you, asking before each one and skipping what is done ([ADR-0012](../docs/adr/0012-an-interactive-walkthrough-sets-up-the-infrastructure.md)). This page is the manual version, and the source the CLI follows.

## Requirements

- Terraform 1.10 or newer (this template is checked with 1.17.3). OpenTofu works too: replace `terraform` with `tofu`.
- A Cloudflare account. R2 has a free tier, but it asks for a payment method when you enable it.
- Credentials as environment variables, never in files. Store them in Doppler (project `template-infra`, see `doppler.yaml`) and run commands with `doppler run --`.

| Variable                       | What                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`         | API token with Account → _Workers R2 Storage_ → _Edit_ (My Profile → API Tokens → Create Custom Token), to create the bucket |
| `TF_VAR_CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID                                                                                                   |
| `NEON_API_KEY`                 | Neon API key (Account settings → API keys, or Organization settings → API keys for an organization account)                  |
| `TF_VAR_NEON_ORG_ID`           | Only for a Neon organization account: the organization ID from `neonctl orgs list` (not secret)                              |
| `AWS_ACCESS_KEY_ID`            | Access Key ID of an R2 API token with object read and write on the bucket, for the state backend                             |
| `AWS_SECRET_ACCESS_KEY`        | Secret Access Key of the same token                                                                                          |

Create the Doppler project and add the values (each command asks for the value, so a token never lands in your shell history). Do this before `pnpm secrets:setup`, because `doppler.yaml` now lists this project:

```bash
doppler projects create template-infra --description "Terraform credentials"
doppler secrets set --silent CLOUDFLARE_API_TOKEN --project template-infra --config dev
doppler secrets set --silent TF_VAR_CLOUDFLARE_ACCOUNT_ID --project template-infra --config dev
doppler secrets set --silent AWS_ACCESS_KEY_ID --project template-infra --config dev
doppler secrets set --silent AWS_SECRET_ACCESS_KEY --project template-infra --config dev
doppler secrets set --silent NEON_API_KEY --project template-infra --config dev
# Neon organization account only: the ID from `doppler run -- neonctl orgs list`
doppler secrets set --silent TF_VAR_NEON_ORG_ID --project template-infra --config dev
```

`--silent` stops Doppler printing the saved value back. Each command prompts for the value: paste it, press Enter twice, type a `.` on its own line and press Enter. On macOS you can pipe the copied value instead, for example `pbpaste | doppler secrets set --silent CLOUDFLARE_API_TOKEN --project template-infra --config dev`. Check the result with `doppler run -- sh -c 'printenv CLOUDFLARE_API_TOKEN | wc -c'` from `infra/`, which must print more than 1.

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

Terraform creates the environment's Neon project. Render's service comes from the Blueprint in `render.yaml`, because the Render Terraform provider cannot update free-plan services yet (see [ADR-0009](../docs/adr/0009-neon-and-render-per-environment.md)).

**a. Create the database** (every environment):

```bash
cd infra/envs/stg
doppler run -- terraform apply
```

**b. Put the database URLs in Doppler** (every environment). Terraform never sees a connection string, so `neonctl` reads them from Neon and pipes them straight into Doppler, never to your terminal:

```bash
ID=$(doppler run -- terraform output -raw neon_project_id)
doppler run -- neonctl connection-string --project-id "$ID" --pooled | tr -d '\n' | doppler secrets set --silent DATABASE_URL --project template --config stg
doppler run -- neonctl connection-string --project-id "$ID" | tr -d '\n' | doppler secrets set --silent DIRECT_URL --project template --config stg
```

Check the hosts without printing a password: the first must contain `-pooler`, the second must not.

```bash
for k in DATABASE_URL DIRECT_URL; do doppler secrets get $k --project template --config stg --plain | sed -E 's#.*@([^/]+)/.*#\1#'; done
```

`neonctl` runs through `doppler run` here because `NEON_API_KEY` lives in the `template-infra` project. Use `--config prd` for production. `neonctl` is `pnpm dlx neonctl` if you have not installed it.

**c. Create the Render services** (once, `stg` and `prd` together). This uses the early-access Blueprint commands of the [Render CLI](https://render.com/docs/cli). Log in, check the file, create the Blueprint, then approve its plan:

```bash
render login
render blueprints validate render.yaml
render ea blueprints create --repo https://github.com/<you>/<repo> --branch main --output json
render ea blueprints plan <blueprint-id>
render ea blueprints approve <blueprint-id> --output json
```

Before `create`, [install the Render GitHub app](https://github.com/apps/render/installations/new) and include this repository under **Repository access**. Without it Render can still build a public repository, but is never told about a push, so staging silently stops deploying.

Create the Blueprint once. Every `create` makes another one, and Render refuses to approve a second with the same name: if a step failed, continue with `plan` and `approve` on the ID you have. `create` prints the Blueprint ID. Render creates `template-stg-api` and `template-prd-api` from `render.yaml` on the free plan. By default it appends a random suffix to each name (for example `template-stg-api-yk87`), because it does not adopt existing resources. Their first deploy fails because the secrets are not there yet; that is expected.

**d. Sync Doppler to Render** (once per service). **Dashboard step:** Doppler has no CLI or API for creating this integration. In Render, create an API key (Account settings → API Keys). In Doppler, open the `template` project, then **Integrations → Render**, paste the key and click **Connect**. For each Doppler config (`stg`, `prd`) pick the matching service and click **Set Up Integration**. Doppler writes the secrets into the service and keeps them in sync. Render keeps variables a Blueprint does not list, so a later Blueprint sync does not remove them.

**Without a free sync** (the Doppler plan limits how many you get), copy the values by hand after setting `CORS_ORIGIN`, once per config. This is macOS; nothing is printed:

```bash
doppler secrets download --project template --config stg --no-file --format env-no-quotes | grep -E '^(DATABASE_URL|DIRECT_URL|CORS_ORIGIN)=' | pbcopy
```

In Render, open the service's **Environment** page, choose **Add from .env**, paste and save. Then clear the clipboard with `pbcopy < /dev/null`. Repeat after any change in Doppler.

**e. Give GitHub the production service ID** (once). The ID starts with `srv-`. List the services, then add the production ID as the variable `RENDER_SERVICE_ID` in the `production` GitHub environment (see [docs/releasing.md](../docs/releasing.md)). Staging needs no ID:

```bash
render services --output json
```

Also set `CORS_ORIGIN` in each Doppler config to the web app's URL.

| Environment | Neon project   | Render service                | Deploys                          |
| ----------- | -------------- | ----------------------------- | -------------------------------- |
| `dev`       | `template-dev` | none (run the API locally)    |                                  |
| `stg`       | `template-stg` | `template-stg-api`, free plan | by Render, after the checks pass |
| `prd`       | `template-prd` | `template-prd-api`, free plan | from CI, on request              |

Staging deploys each push to `main` once every GitHub check passes (`autoDeployTrigger: checksPass`). Production never deploys by itself (`autoDeployTrigger: "off"`). After step d, deploy each service once from the CLI: `render deploys create <service-id> --wait`. Later production deploys come from the release workflow in [docs/releasing.md](../docs/releasing.md).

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
