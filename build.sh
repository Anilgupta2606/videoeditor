#!/bin/sh
set -eu
cd "$(dirname "$0")"
app=.build/StudioWorker.app/Contents
mkdir -p "$app/MacOS" "$app/Resources"
cp -R fonts "$app/Resources/"
cp native/fill.py "$app/Resources/"
cp artwork/thumb.png artwork/subscribe.png artwork/closing-badge.png "$app/Resources/"
swiftc -swift-version 5 -O -parse-as-library native/Subscribe.swift native/Render.swift bridge/Main.swift bridge/Footage.swift -o "$app/MacOS/StudioWorker"
