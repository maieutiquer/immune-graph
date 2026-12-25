#!/bin/bash
# Run from a trusted checkout on the operator Mac. Never pass the key as a CLI argument.
set -euo pipefail
set +x
umask 077
[[ $(uname -s) == Darwin && -z ${CI:-} ]] || exit 1
cd "$(dirname "$0")/../infrastructure/terraform/porkbun"
[[ -s terraform.tfstate && -s terraform.tfvars.json ]] || exit 1
unset TF_LOG TF_LOG_PATH TF_LOG_PROVIDER TF_CLI_ARGS TF_CLI_ARGS_plan
export TF_WORKSPACE=default
terraform init -input=false -lockfile=readonly
pair=$(/usr/bin/security find-generic-password -s org.immuneroutes.terraform.porkbun \
  -a immuneroutes.org -w "$HOME/Library/Keychains/login.keychain-db")
[[ "$pair" == pk1_*:sk1_* ]] || exit 1
export PORKBUN_API_KEY="${pair%%:*}" PORKBUN_SECRET_API_KEY="${pair#*:}"
unset pair
exec terraform plan -input=false -parallelism=2 -detailed-exitcode
