"""Generate a local lossless patch track for a selected source rectangle."""
from fractions import Fraction
from pathlib import Path
import subprocess
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image

model, ffmpeg, source, dest, start, duration, rate = sys.argv[1:8]
width, height, x, y, w, h, single = map(int, sys.argv[8:15])
progress = Path(sys.argv[15]) if len(sys.argv) > 15 else None
total = max(1, round(float(duration) * Fraction(rate)))
# Include local context even for a small logo. Preserve its aspect ratio in the model.
side = max(128, 2 * max(w, h))
cw, ch = min(width, side), min(height, side)
left = min(max(0, x + w // 2 - cw // 2), width - cw)
top = min(max(0, y + h // 2 - ch // 2), height - ch)
scale = 512 / max(cw, ch)
mw, mh = max(1, round(cw * scale)), max(1, round(ch * scale))
rect = (x-left, y-top, x-left+w, y-top+h)
mask = np.zeros((1, 1, 512, 512), dtype=np.float32)
mask[:, :, int(rect[1]*mh/ch):int(np.ceil(rect[3]*mh/ch)),
     int(rect[0]*mw/cw):int(np.ceil(rect[2]*mw/cw))] = 1
options = ort.SessionOptions()
options.intra_op_num_threads = 3
session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
base = [ffmpeg, "-v", "error", "-nostdin"]
cadence = "" if single else f"fps={rate}:start_time=0,"
vf = f"{cadence}scale={width}:{height},crop={cw}:{ch}:{left}:{top}:exact=1,scale={mw}:{mh}"
decode = base + ["-ss", start, "-protocol_whitelist", "file,pipe", "-i", source, "-t", duration, "-an", "-vf", vf]
if single:
    decode += ["-frames:v", "1"]
decode += ["-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"]
encode = base + ["-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{w}x{h}",
                 "-framerate", rate, "-i", "pipe:0", "-c:v", "ffv1", dest]
with subprocess.Popen(decode, stdout=subprocess.PIPE) as reader, subprocess.Popen(encode, stdin=subprocess.PIPE) as writer:
    try:
        count = 0
        previous_frame = None
        while raw := reader.stdout.read(mw*mh*3):
            if raw != previous_frame:
                image = np.frombuffer(raw, np.uint8).reshape(mh, mw, 3)
                padded = np.pad(image, ((0,512-mh),(0,512-mw),(0,0)), mode="edge")
                tensor = padded.transpose(2,0,1)[None].astype(np.float32) / 255
                prediction = session.run(None, {"image":tensor, "mask":mask})[0]
                rgb = prediction[0].transpose(1,2,0)[:mh,:mw].clip(0,255).astype(np.uint8)
                patch = Image.fromarray(rgb).resize((cw,ch), Image.Resampling.BILINEAR).crop(rect)
                patch_bytes = patch.tobytes()
                previous_frame = raw
            writer.stdin.write(patch_bytes)
            count += 1
            if progress:
                stage = progress.with_suffix(".new")
                stage.write_text(f"AI fill · frame {count} of about {total}")
                stage.replace(progress)
        if not count:
            raise RuntimeError("No frames available for AI fill.")
    finally:
        reader.stdout.close()
        writer.stdin.close()
    if reader.wait() or writer.wait():
        raise RuntimeError("Could not process the watermark patch.")

if progress:
    progress.write_text("AI fill complete · encoding edits…")
