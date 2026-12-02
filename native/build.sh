#!/bin/sh
set -eu
cd "$(dirname "$0")"
dest=${1:?Specify an output .app path}
mkdir -p "$dest/Contents/MacOS"
swiftc -target "$(uname -m)-apple-macosx26.0" -swift-version 5 -O -parse-as-library Subscribe.swift Render.swift Studio.swift -o "$dest/Contents/MacOS/HEARTStudio"
mkdir -p "$dest/Contents/Resources"
swiftc -target "$(uname -m)-apple-macosx26.0" -swift-version 5 -O -parse-as-library Subscribe.swift Render.swift ../bridge/Main.swift ../bridge/Footage.swift -o "$dest/Contents/Resources/StudioWorker"
cp ../bridge/cancel.sh "$dest/Contents/Resources/"
cp fill.py "$dest/Contents/Resources/"
cp Info.plist "$dest/Contents/Info.plist"
codesign --force --sign - "$dest"
