#!/bin/sh
set -eu
dir="${STUDIO_FACE_RUNTIME:-$HOME/Library/Application Support/HEART Studio/Face}"
python="${STUDIO_FACE_PYTHON:-python3.12}"
"$python" -m venv "$dir"
"$dir/bin/python" -m pip install 'mediapipe==0.10.21'
model(){
  if [ -f "$dir/$1" ] && echo "$2  $dir/$1" | shasum -a 256 -c - >/dev/null; then return; fi
  curl --fail --location --retry 3 "$3" -o "$dir/$1.part"
  echo "$2  $dir/$1.part" | shasum -a 256 -c -
  mv "$dir/$1.part" "$dir/$1"
}
model face_landmarker.task 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
model sface.onnx 0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79 https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx
