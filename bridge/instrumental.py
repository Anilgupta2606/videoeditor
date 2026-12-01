"""Write a stereo instrumental WAV in bounded chunks with context on both sides."""
import sys
import wave
import numpy as np
import torch
from torchaudio.pipelines import HDEMUCS_HIGH_MUSDB_PLUS

torch.set_num_threads(3)
model = HDEMUCS_HIGH_MUSDB_PLUS.get_model().eval()
rate = HDEMUCS_HIGH_MUSDB_PLUS.sample_rate
with wave.open(sys.argv[1], 'rb') as src, wave.open(sys.argv[2], 'wb') as dest, torch.inference_mode():
    assert (src.getframerate(), src.getnchannels(), src.getsampwidth()) == (rate, 2, 2)
    dest.setparams(src.getparams())
    count = src.getnframes()
    context = rate
    for start in range(0, count, 6 * rate):
        end = min(count, start + 6 * rate)
        left = max(0, start-context)
        src.setpos(left)
        raw = src.readframes(min(count, end+context)-left)
        mix = torch.from_numpy(np.frombuffer(raw, '<i2').reshape(-1, 2).T.astype('float32') / 32768)
        ref = mix.mean(0)
        scale = ref.std(unbiased=False).clamp(min=1e-5)
        stems = model(((mix-ref.mean())/scale).unsqueeze(0))[0]
        backing = mix - stems[model.sources.index('vocals')]*scale
        samples = backing[:,start-left:end-left].T.clamp(-1, 0.99996).numpy()
        dest.writeframesraw((samples*32768).astype('<i2').tobytes())
