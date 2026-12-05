#!/usr/bin/env bash
# Builds the render-oss/render Terraform provider from the commit that fixes
# upstream PR #105 and writes a CLI config that makes Terraform use it.
#
# Why: provider 1.9.1 sends `maintenance_mode` on every create and update of a
# web service, and Render rejects that field for free services, so any change
# to a free service fails. PR #105 skips the field on the free plan. It was not
# in a release when this was written; see docs/adr/0009-neon-and-render-per-environment.md.
#
# Usage:  infra/scripts/build-render-provider.sh
# Needs:  git and go on your PATH.
# Output: infra/.local-providers/ (git-ignored), safe to delete and re-run.
set -euo pipefail

REPO=https://github.com/render-oss/terraform-provider-render
# The reviewed head of PR #105. Pinned, so a later push to the PR cannot change
# what you build. Read the diff before you raise it: https://github.com/render-oss/terraform-provider-render/pull/105/files
COMMIT=12e2b17c42ad039e1774ebf7b476d438df852494

for cmd in git go; do
  command -v "$cmd" >/dev/null || { echo "missing required command: $cmd" >&2; exit 1; }
done

INFRA_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$INFRA_DIR/.local-providers"
PROVIDER_DIR="$OUT_DIR/render-oss-render"
CLI_CONFIG="$OUT_DIR/terraformrc"

build_dir="$(mktemp -d)"
trap 'rm -rf "$build_dir"' EXIT

git -C "$build_dir" init --quiet
git -C "$build_dir" fetch --quiet --depth=1 "$REPO" "$COMMIT"
git -C "$build_dir" checkout --quiet FETCH_HEAD
(cd "$build_dir" && go build -o terraform-provider-render .)

mkdir -p "$PROVIDER_DIR"
install -m 755 "$build_dir/terraform-provider-render" "$PROVIDER_DIR/terraform-provider-render"

# dev_overrides needs an absolute path, so the config is generated per machine.
cat >"$CLI_CONFIG" <<CONFIG
provider_installation {
  dev_overrides {
    "render-oss/render" = "$PROVIDER_DIR"
  }
  direct {}
}
CONFIG

cat <<MSG
Built $COMMIT
Provider: $PROVIDER_DIR/terraform-provider-render
Config:   $CLI_CONFIG

In each shell that runs Terraform for an environment that deploys the API:
  export TF_CLI_CONFIG_FILE="$CLI_CONFIG"
Terraform then prints "Provider development overrides are in effect". That is expected.
MSG
