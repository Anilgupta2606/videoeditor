#!/bin/sh
set -eu
root="$HOME/Library/Application Support/HEART Studio/Fill"
mkdir -p "$root"
python_bin=${PYTHON_BIN:-/Library/Frameworks/Python.framework/Versions/3.12/bin/python3}
"$python_bin" -m venv "$root/venv"
"$root/venv/bin/pip" install --only-binary=:all: 'onnxruntime==1.23.2' 'numpy==2.2.6' 'Pillow==11.3.0'
model="$root/lama_fp32.onnx"
hash=1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6
verify() { test "$(shasum -a 256 "$1" | cut -d ' ' -f1)" = "$hash"; }
if ! test -f "$model" || ! verify "$model"; then
    part=$(mktemp "$root/download.XXXXXX")
    trap 'rm -f "$part"' EXIT
    curl --fail --location --retry 2 -o "$part" https://huggingface.co/Carve/LaMa-ONNX/resolve/c3c0c9e468934d62e79c329e35d82dd09ff8c444/lama_fp32.onnx
    verify "$part"
    mv "$part" "$model"
fi
