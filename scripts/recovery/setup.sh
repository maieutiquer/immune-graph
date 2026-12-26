#!/bin/bash
# Run from the repository root on the operator's Mac. Never run from CI.
set -euo pipefail
umask 077
target=${1:-}
case "$target" in staging|production) ;; *) exit 2 ;; esac
[[ $(uname -s) == Darwin && -z ${CI:-} ]] || exit 1
root="$HOME/Library/Application Support/Immune Routes/Recovery"
dir="$root/$target"
label="org.immuneroutes.recovery.$target"
plist="$HOME/Library/LaunchAgents/$label.plist"

# Both jobs run the installed copy, independent of checkouts or branch changes.
install_tools() {
  bash scripts/check-install-source.sh </dev/null
  local img
  img=$(IR_POSTGRES_PASSWORD=unused docker compose config --images db)
  [[ "$img" =~ ^postgres:19-alpine@sha256:[a-f0-9]{64}$ ]] || exit 1
  node scripts/recovery/template.mjs "$img" </dev/null > "$root/.template.dump.new"
  /usr/bin/swiftc scripts/recovery/icloud.swift -o "$root/.icloud.new"
  install -m 700 scripts/recovery/export.sh "$root/.export.sh.new"
  install -m 700 scripts/recovery/backup.sh "$root/.backup.sh.new"
  printf '%s\n' "$img" > "$root/.postgres.image.new"
  mv -f "$root/.template.dump.new" "$root/template.dump"
  mv -f "$root/.icloud.new" "$root/icloud"
  mv -f "$root/.postgres.image.new" "$root/postgres.image"
  mv -f "$root/.export.sh.new" "$root/export.sh"
  mv -f "$root/.backup.sh.new" "$root/backup.sh"
}

case "${2:-}" in
  enable-icloud)
    [[ -s "$dir/reader.age" ]] || exit 1
    install_tools
    touch "$dir/icloud.enabled"
    /bin/bash "$root/backup.sh" "$target" daily
    ;;
  update-tools)
    [[ -x "$root/age" && -x "$root/age-keygen" && -s "$dir/reader.age" ]] || exit 1
    install_tools
    ;;
  retarget)
    [[ ! -t 0 && -s "$dir/reader.age" && -f "$dir/icloud.enabled" ]] || exit 1
    [[ ! -e "$dir/reader.pending" && ! -e "$dir/before-cutover" ]] || exit 1
    install_tools
    recipient=$("$root/age-keygen" -y "$dir/identity.txt")
    # Keep scheduling suspended, including after a reboot, until enable succeeds.
    domain="gui/$(id -u)"
    if launchctl print "$domain/$label" >/dev/null 2>&1; then
      launchctl bootout "$domain/$label"
    fi
    if [[ -f "$plist" ]]; then mv "$plist" "$dir/paused.plist"; fi
    mkdir "$dir/before-cutover"
    for file in "$dir/reader.age" "$dir"/????-??-??.dump.age "$dir/unverified.dump.age" "$dir/icloud.verified"; do
      if [[ -f "$file" ]]; then ln "$file" "$dir/before-cutover/"; fi
    done
    staged=$(mktemp "$dir/.reader.XXXXXXXX")
    trap 'rm -f "$staged"' EXIT
    node apps/web/scripts/backup-role.ts "$target" "$recipient" retarget "$dir" > "$staged"
    [[ -s "$staged" ]] || exit 1
    mv "$staged" "$dir/reader.pending"
    /bin/bash "$root/backup.sh" "$target" retarget
    /bin/bash "$0" "$target" enable
    ;;
  prepare)
    [[ ! -t 0 && ! -e "$dir/reader.pending" ]] || exit 1
    mkdir -p "$dir"
    install_tools
    install -m 700 "$(command -v age)" "$(command -v age-keygen)" "$root/"
    if [[ ! -e "$dir/identity.txt" ]]; then
      [[ ! -e "$dir/reader.age" ]] || exit 1
      "$root/age-keygen" -o "$dir/identity.txt" 2>/dev/null
    fi
    recipient=$("$root/age-keygen" -y "$dir/identity.txt")
    if [[ -s "$dir/reader.age" ]]; then
      node apps/web/scripts/backup-role.ts "$target" "$recipient" grant "$dir" >/dev/null
    else
      node apps/web/scripts/backup-role.ts "$target" "$recipient" create > "$dir/.reader.tmp"
      [[ -s "$dir/.reader.tmp" ]] || exit 1
      mv "$dir/.reader.tmp" "$dir/reader.age"
    fi
    ;;
  enable)
    /bin/bash "$root/backup.sh" "$target" daily
    mkdir -p "$HOME/Library/LaunchAgents"
    python3 -I - "$root" "$target" "$label" "$plist" <<'PY'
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
  *) echo "Use staging|production followed by prepare|retarget|enable|enable-icloud|update-tools" >&2; exit 2 ;;
esac
