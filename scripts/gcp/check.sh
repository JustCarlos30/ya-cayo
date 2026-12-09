#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
terraform_bin="${PWD}/.tools/bin/terraform"
"$terraform_bin" fmt -check -recursive infra/gcp
for stack in bootstrap foundation atlas runtime; do
  "$terraform_bin" -chdir="infra/gcp/${stack}" init -backend=false -input=false -lockfile=readonly
  "$terraform_bin" -chdir="infra/gcp/${stack}" validate -no-color
done
for stack in atlas runtime; do
  "$terraform_bin" -chdir="infra/gcp/${stack}" test -no-color
done
bash -n scripts/setup-terraform.sh scripts/gcp/*.sh
node scripts/docs-check.mjs
