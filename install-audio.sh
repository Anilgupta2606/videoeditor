#!/bin/sh
set -eu
cd "$(dirname "$0")"
python_bin=${PYTHON_BIN:-/Library/Frameworks/Python.framework/Versions/3.12/bin/python3}
"$python_bin" -m venv .build/audio
.build/audio/bin/pip install 'torch==2.8.0' 'torchaudio==2.8.0' numpy certifi
SSL_CERT_FILE=$(.build/audio/bin/python -m certifi) TORCH_HOME="$PWD/.build/audio-models" .build/audio/bin/python -c 'from torchaudio.pipelines import HDEMUCS_HIGH_MUSDB_PLUS as b; b.get_model()'
mkdir -p .build/models
model=.build/models/ggml-base.bin
hash=60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe
if ! echo "$hash  $model" | shasum -a 256 -c - >/dev/null 2>&1; then
    part=$(mktemp .build/models/base.XXXXXX)
    trap 'rm -f "$part"' EXIT
    curl -fL --retry 2 https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.bin -o "$part"
    echo "$hash  $part" | shasum -a 256 -c -
    mv "$part" "$model"
fi
