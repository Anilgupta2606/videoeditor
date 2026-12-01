#!/bin/sh
set -eu
cd "$(dirname "$0")"
studio_dir=$(pwd)
./build.sh
node_bin=$(command -v node)
agent="$HOME/Library/LaunchAgents/local.heart.studio.web.plist"
mkdir -p "$HOME/Library/LaunchAgents"
# plistlib handles spaces and XML characters in install paths.
python3 - "$agent" "$node_bin" "$studio_dir/server.mjs" <<'PY'
import plistlib, sys
dest,node,entry=sys.argv[1:]
with open(dest,'wb') as f:
    plistlib.dump(dict(Label='local.heart.studio.web',ProgramArguments=[node,entry],RunAtLoad=True,KeepAlive=True),f)
PY
domain="gui/$(id -u)"
if launchctl print "$domain/local.heart.studio.web" >/dev/null 2>&1; then
    launchctl kickstart -k "$domain/local.heart.studio.web"
else
    launchctl bootstrap "$domain" "$agent"
fi
echo "Studio is available at http://127.0.0.1:8937/"
