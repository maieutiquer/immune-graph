#!/bin/bash
# Run from the repository root on the operator's Mac. Never run from CI.
set -euo pipefail
umask 077
target=${1:-}
case "$target" in staging|production) ;; *) exit 2 ;; esac
[[ $(uname -s) == Darwin && -z ${CI:-} ]]
root="$HOME/Library/Application Support/Immune Graph/Recovery"
dir="$root/$target"
label="org.immuneroutes.recovery.$target"
plist="$HOME/Library/LaunchAgents/$label.plist"
case "${2:-}" in
  prepare)
    [[ ! -t 0 ]]
    mkdir -p "$dir"
    img=$(IG_POSTGRES_PASSWORD=unused docker compose config --images db)
    [[ "$img" =~ ^postgres:18-alpine@sha256:[a-f0-9]{64}$ ]]
    printf '%s\n' "$img" > "$root/postgres.image"
    # Launch only reviewed copies outside the repository, even during branch changes.
    install -m 700 "$(command -v age)" "$(command -v age-keygen)" scripts/recovery/backup.sh "$root/"
    if [[ ! -e "$dir/identity.txt" ]]; then
      [[ ! -e "$dir/reader.age" ]]
      "$root/age-keygen" -o "$dir/identity.txt" 2>/dev/null
    fi
    recipient=$("$root/age-keygen" -y "$dir/identity.txt")
    if [[ -s "$dir/reader.age" ]]; then
      node apps/web/scripts/backup-role.ts "$target" "$recipient" grant-passkeys >/dev/null
    else
      node apps/web/scripts/backup-role.ts "$target" "$recipient" create > "$dir/.reader.tmp"
      [[ -s "$dir/.reader.tmp" ]]
      mv "$dir/.reader.tmp" "$dir/reader.age"
    fi
    ;;
  enable)
    /bin/bash "$root/backup.sh" "$target" daily
    mkdir -p "$HOME/Library/LaunchAgents"
    python3 - "$root" "$target" "$label" "$plist" <<'PY'
from pathlib import Path
import plistlib,sys
root,target,label,plist=sys.argv[1:]
log=str(Path(root)/target/'schedule.log')
job=dict(Label=label,ProgramArguments=['/bin/bash',root+'/backup.sh',target,'daily'],
         StartInterval=3600,RunAtLoad=True,ProcessType='Background',
         StandardOutPath=log,StandardErrorPath=log)
with open(plist,'wb') as out:
    plistlib.dump(job,out)
PY
    plutil -lint "$plist"
    domain="gui/$(id -u)"
    if launchctl print "$domain/$label" >/dev/null 2>&1; then
      launchctl bootout "$domain/$label"
    fi
    launchctl bootstrap "$domain" "$plist"
    launchctl print "$domain/$label" >/dev/null
    ;;
  *) echo "Use staging|production followed by prepare|enable" >&2; exit 2 ;;
esac
