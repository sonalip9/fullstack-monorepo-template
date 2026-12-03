# Swapping the secrets manager

Current choice: Doppler, used from the command line. See [ADR-0007](../adr/0007-secrets-in-doppler-and-a-typed-config.md). The API does not import Doppler. It reads environment variables through Nest's `ConfigModule`, so any tool that can start a process with variables set works.

## What to rewrite

- `package.json` (root): the `dev:secrets` and `secrets:setup` scripts.
- `doppler.yaml`: delete it, or replace it with the new tool's project file.
- `README.md`: the Secrets section.

## What stays untouched

- `apps/api/src/config` and everything that uses `ConfigService`.
- `apps/api/.env.example`, which documents the variable names.
- Tests, CI and every frontend.

## Options

| Option            | Notes                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Infisical         | `infisical run -- <command>`. Open source, hosted or self-hosted.                                     |
| 1Password CLI     | `op run --env-file=.env.tpl -- <command>`, where the file holds `op://` references instead of values. |
| `.env` and GitHub | Works for one developer. Copy values into GitHub Actions secrets and the host's dashboard by hand.    |

## Rough size

Minutes. Change two scripts, create the project in the new tool and copy the values. The work is moving the secrets, not the code.

## Check the result

```bash
<new tool> run -- pnpm dev   # the API starts and GET /notes answers
```
