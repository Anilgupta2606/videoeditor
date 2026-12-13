"""Replace one speaker using a portrait mesh fitted to the speaker's expressions."""
import base64
import json
import os
from pathlib import Path
from fractions import Fraction
import subprocess
import sys

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python.vision.face_landmarker import FaceLandmarksConnections

ROOT = Path(sys.prefix)
FF = os.environ["STUDIO_FFMPEG"]
MOUTH = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
EYES = [[33, 160, 158, 133, 153, 144], [362, 385, 387, 263, 373, 380]]


def faces(detector, image):
    h, w = image.shape[:2]
    scale = min(1, 960 / max(h, w))
    small = cv2.resize(image, None, fx=scale, fy=scale) if scale < 1 else image
    rgb = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(small, cv2.COLOR_BGR2RGB))
    result = detector.detect(rgb)
    points = [np.array([(p.x*w, p.y*h) for p in face[:468]], dtype=np.float32)
              for face in result.face_landmarks]
    return sorted(points, key=lambda p: p[1, 0])


def bounds(points, image):
    x, y, w, h = cv2.boundingRect(points)
    return max(0, x), max(0, y), min(image.shape[1], x+w), min(image.shape[0], y+h)


def signature(model, frame, points):
    eyes = sorted([points[[33, 133]].mean(0), points[[362, 263]].mean(0)], key=lambda p: p[0])
    lips = sorted(points[[61, 291]], key=lambda p: p[0])
    landmarks = np.array([*eyes, points[1], *lips]).flatten()
    x, y, w, h = cv2.boundingRect(points)
    box = np.float32([x, y, w, h, *landmarks, 1])
    feature = model.feature(model.alignCrop(frame, box)).flatten()
    return feature / max(1e-8, np.linalg.norm(feature))


def match(model, frame, candidates, reference):
    scores = sorted([(float(signature(model, frame, p) @ reference), i)
                     for i, p in enumerate(candidates)], reverse=True)
    if scores and scores[0][0] >= .42 and (len(scores) == 1 or scores[0][0]-scores[1][0] >= .08):
        return candidates[scores[0][1]]
    return None


def replace(image, pts, portrait, source, triangles):
    left, top, right, bottom = bounds(pts, image)
    if min(right-left, bottom-top) < 12:
        return
    roi = image[top:bottom, left:right]
    scale = min(1, 420/max(roi.shape[:2]))
    original = cv2.resize(roi, None, fx=scale, fy=scale)
    out = original.copy()
    dst = (pts - np.float32([left, top])) * scale
    h, w = out.shape[:2]
    for ids in triangles:
        dest = dst[ids]
        x, y, tw, th = cv2.boundingRect(dest)
        x1, y1 = max(0, x), max(0, y)
        x2, y2 = min(w, x+tw), min(h, y+th)
        if x2 <= x1 or y2 <= y1:
            continue
        local = dest - np.float32([x1, y1])
        matrix = cv2.getAffineTransform(source[ids], local)
        tile = cv2.warpAffine(portrait, matrix, (x2-x1, y2-y1), borderMode=cv2.BORDER_REFLECT)
        mask = np.zeros(tile.shape[:2], np.uint8)
        cv2.fillConvexPoly(mask, np.int32(np.round(local)), 255)
        cv2.copyTo(tile, mask, out[y1:y2, x1:x2])
    mask = np.zeros((h, w), np.uint8)
    cv2.fillConvexPoly(mask, cv2.convexHull(np.int32(dst)), 255)
    # Keep the moving eyelids, gaze, teeth and mouth interior of the speaker.
    for ring in [MOUTH, *EYES]:
        cv2.fillPoly(mask, [np.int32(dst[ring])], 0)
    radius = max(1, round(min(w, h)*.015))
    alpha = cv2.GaussianBlur(cv2.erode(mask, np.ones((radius, radius), np.uint8)),
                             (2*radius+1, 2*radius+1), 0).astype(np.float32)[:, :, None] / 255
    blend = (out*alpha + original*(1-alpha)).astype(np.uint8)
    roi[:] = cv2.resize(blend, (roi.shape[1], roi.shape[0]))


def frame_at(path, at):
    raw = subprocess.check_output([FF, '-v', 'error', '-ss', f'{at:.8f}', '-i', path, '-frames:v', '1',
                                   '-vf', 'scale=trunc(iw*sar/2)*2:ih,setsar=1', '-c:v', 'mjpeg', '-f', 'image2pipe', '-'])
    if not raw:
        raise ValueError('Choose a moment inside the shot.')
    return cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)


def main(cfg):
    options = mp.tasks.vision.FaceLandmarkerOptions(base_options=mp.tasks.BaseOptions(
        model_asset_path=str(ROOT/'face_landmarker.task')), num_faces=8)
    with mp.tasks.vision.FaceLandmarker.create_from_options(options) as detector:
        ref = frame_at(cfg['video'], cfg['at'])
        choices = faces(detector, ref)
        if cfg['action'] == 'find':
            thumbs = []
            for points in choices:
                x, y, r, b = bounds(points, ref)
                image = cv2.resize(ref[y:b, x:r], (96, 112))
                thumbs.append(base64.b64encode(cv2.imencode('.jpg', image)[1]).decode())
            print(json.dumps(thumbs))
            return
        if cfg['index'] >= len(choices):
            raise ValueError('Find the commentator again at a clear frame.')
        model = cv2.FaceRecognizerSF.create(str(ROOT/'sface.onnx'), '')
        identity = signature(model, ref, choices[cfg['index']])
        h, w = ref.shape[:2]
        length = cfg['length']
        read = [FF, '-v', 'error', '-stream_loop', '-1', '-ss', format(cfg['start'], '.8f'), '-i', cfg['video'], '-t', format(length, '.8f'),
                '-vf', f"fps={cfg['rate']},scale={w}:{h},setsar=1", '-pix_fmt', 'bgr24', '-f', 'rawvideo', '-']
        def tracked_frames(reader, missing):
            count = 0
            while data := reader.stdout.read(w*h*3):
                frame = np.frombuffer(data, np.uint8).reshape(h, w, 3)
                pts = match(model, frame, faces(detector, frame), identity)
                if pts is None:
                    if missing and missing[-1][1] == count:
                        missing[-1][1] += 1
                    else:
                        missing.append([count, count+1])
                count += 1
                yield frame, pts
            if not count:
                raise ValueError('No frames in the selected range.')

        missing = []
        rate = float(Fraction(cfg['rate']))
        def report():
            print(json.dumps([[a/rate, min(length,b/rate)] for a,b in missing]))

        if cfg['action'] == 'scan':
            with subprocess.Popen(read, stdout=subprocess.PIPE) as reader:
                for _ in tracked_frames(reader, missing):
                    pass
                if reader.wait():
                    raise ValueError('Could not scan the selected shot.')
            report()
            return
        portrait = cv2.imread(cfg['portrait'])
        if portrait is None:
            raise ValueError('Choose a readable portrait.')
        source = faces(detector, portrait)
        if len(source) != 1:
            raise ValueError('Choose a replacement picture with exactly one clearly visible face.')
        edges = FaceLandmarksConnections.FACE_LANDMARKS_TESSELATION
        triangles = [[edges[i].start, edges[i].end, edges[i+1].end] for i in range(0, len(edges), 3)]
        write = [FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}',
                 '-r', cfg['rate'], '-i', '-', '-ss', format(cfg['audioStart'], '.8f'), '-i', cfg['audio'],
                 '-map', '0:v', '-map', '1:a:0?', '-t', format(length, '.8f'), '-c:v', 'libx264', '-crf', '17',
                 '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', cfg['output']]
        hits = 0
        with subprocess.Popen(read, stdout=subprocess.PIPE) as reader, subprocess.Popen(write, stdin=subprocess.PIPE) as writer:
            try:
                for frame, pts in tracked_frames(reader, missing):
                    if pts is not None:
                        frame = frame.copy()
                        replace(frame, pts, portrait, source[0], triangles)
                        hits += 1
                    writer.stdin.write(frame.tobytes())
            finally:
                reader.stdout.close()
                writer.stdin.close()
            if reader.wait() or writer.wait():
                raise ValueError('The face video could not be encoded.')
        if not hits:
            raise ValueError('No confident match in this range. Select a clearer frame.')
        report()


if __name__ == '__main__':
    try:
        main(json.loads(sys.argv[1]))
    except Exception as error:
        sys.exit(str(error))
