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

# Both jobs run the installed copy, independent of checkouts or branch changes.
install_tools() {
  local img
  img=$(IG_POSTGRES_PASSWORD=unused docker compose config --images db)
  [[ "$img" =~ ^postgres:19-alpine@sha256:[a-f0-9]{64}$ ]]
  docker run --rm --network none --read-only --cap-drop ALL --user postgres \
    --security-opt no-new-privileges "$img" sh -ec '
      pg_dump --version | grep -q "PostgreSQL) 19\."
      pg_restore --version | grep -q "PostgreSQL) 19\."
    '
  install -m 700 scripts/recovery/backup.sh "$root/.backup.sh.new"
  printf '%s\n' "$img" > "$root/.postgres.image.new"
  mv -f "$root/.postgres.image.new" "$root/postgres.image"
  mv -f "$root/.backup.sh.new" "$root/backup.sh"
}

case "${2:-}" in
  enable-icloud)
    [[ -s "$dir/reader.age" ]]
    /usr/bin/swiftc scripts/recovery/icloud.swift -o "$root/.icloud.new"
    mv -f "$root/.icloud.new" "$root/icloud"
    install_tools
    touch "$dir/icloud.enabled"
    /bin/bash "$root/backup.sh" "$target" daily
    ;;
  update-tools)
    [[ -x "$root/age" && -x "$root/age-keygen" && -s "$dir/reader.age" ]]
    install_tools
    ;;
  prepare)
    [[ ! -t 0 ]]
    mkdir -p "$dir"
    install_tools
    install -m 700 "$(command -v age)" "$(command -v age-keygen)" "$root/"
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
  *) echo "Use staging|production followed by prepare|enable|enable-icloud|update-tools" >&2; exit 2 ;;
esac
