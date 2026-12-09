# ADR-0012: An interactive walkthrough sets up the infrastructure

**Status:** Accepted
**Date:** 2026-12-09

## Context

[infra/README.md](../../infra/README.md) lists about thirty commands across Doppler, Terraform, Neon, Render and GitHub, with a few dashboard steps in between. People skip one, or run them in the wrong order. [ADR-0011](0011-a-cli-sets-up-the-repository-and-runs-upgrade-migrations.md) gave the repository a CLI, so the walkthrough lives there.

## Decision

1. **`pnpm template infra`** runs the README's steps in order. `pnpm template setup` offers it at the end. `--env dev,stg,prd` picks the environments (default: ask).
2. **A step is data**: an id, a title, the commands it will run, a way to check whether it is already done, and a `run`. The runner shows each step, asks "Run this step?" and stops cleanly on "no". Nothing that changes a cloud account runs without that yes.
3. **Safe to run again.** A step checks the real world where it can (is `doppler me` logged in, does the project exist, is the secret name present, is there a `terraform.tfstate`). Steps with no check (a Terraform apply, a dashboard step) are recorded in `.template.json` under `infraDone`, which holds step ids and no values. An optional step the person skips is recorded too.
4. **Secrets never enter the CLI.** The CLI starts `doppler secrets set NAME`, `gh secret set` and `render login` with the terminal attached, so the person types the value to that tool. Neon connection strings go from `neonctl` to `doppler secrets set` through one `bash` pipe, as in the README, and the CLI prints only the host of each stored URL to catch a swapped pooled and direct string. Secret presence is read with `doppler secrets --only-names`. This keeps the rules in AGENTS.md: Terraform never handles a secret, and Doppler writes secrets into Render.
5. **Dashboard steps stay manual.** The Cloudflare tokens, the Neon API key and the Doppler-to-Render integration have no API the CLI can use. The CLI says exactly where to click, then asks whether it is done.
6. **Terraform or OpenTofu**, whichever is installed. `neonctl`, or `pnpm dlx neonctl` when it is not installed.

## Consequences

- The README and the CLI both describe the steps. When a step changes, change both. `src/application/infra/steps.ts` cites the README order in its step titles.
- The step logic is tested with a fake `Shell`, which proves the order, the commands and the resume behaviour. It cannot prove the cloud tools accept those commands: the first real run is the check, so a change to a vendor CLI shows up there.
- Production release setup (`github-production`) is part of the walkthrough, so `docs/releasing.md` steps 1 to 3 of "One-time setup" are covered for `prd`.
