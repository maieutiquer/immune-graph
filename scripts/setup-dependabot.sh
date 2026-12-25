#!/usr/bin/env bash
# Install a trusted copy independent of the current branch and worktree.
set -euo pipefail
umask 077
[[ $(uname -s) == Darwin && -z ${CI:-} ]] || exit 1
root="$HOME/Library/Application Support/Immune Routes/Dependabot"
label=org.immuneroutes.dependabot
plist="$HOME/Library/LaunchAgents/$label.plist"
domain="gui/$(id -u)"

case "${1:-}" in
  disable)
    if launchctl print "$domain/$label" >/dev/null 2>&1; then
      launchctl bootout "$domain/$label"
    fi
    rm -f "$plist"
    exit 0
    ;;
  enable) ;;
  *) echo "Use enable or disable" >&2; exit 2 ;;
esac

node_path=$(node -p process.execPath)
[[ $(node -p 'process.versions.node.split(".")[0]') == "$(cat .node-version)" ]]
gh auth status --hostname github.com >/dev/null
[[ $(codex login status 2>&1) == *'Logged in using ChatGPT'* ]]
[[ ! -e "$root/running" ]] || { echo "Watcher lock present" >&2; exit 1; }
mkdir -p "$root" "$HOME/Library/LaunchAgents"
if launchctl print "$domain/$label" >/dev/null 2>&1; then
  launchctl bootout "$domain/$label"
fi
install -m 600 scripts/{dependabot,dependabot-policy,dependabot-review,github-policy,json}.mjs "$root/"
python3 - "$root" "$label" "$node_path" "$(command -v gh)" "$(command -v codex)" "$plist" <<'PY'
from pathlib import Path
import plistlib,sys
root,label,node,gh,codex,plist=sys.argv[1:]
log=root+'/watch.log'
path=':'.join([str(Path(p).parent) for p in (node,gh,codex)]+['/usr/bin','/bin'])
job=dict(Label=label,ProgramArguments=[node,root+'/dependabot.mjs','--merge'],
         WorkingDirectory=root,EnvironmentVariables=dict(PATH=path),
         StartInterval=1800,RunAtLoad=True,ProcessType='Background',
         StandardOutPath=log,StandardErrorPath=log)
with open(plist,'wb') as out:
    plistlib.dump(job,out)
PY
plutil -lint "$plist"
launchctl bootstrap "$domain" "$plist"
launchctl print "$domain/$label" >/dev/null
