"""Rebuild the CC0 recordings from locked Freesound previews. Run at repo root.
python3 tools/field-audio/build.py [source-cache]   # FFmpeg, NumPy, SciPy
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys

import numpy as np
from scipy import signal

here = Path(__file__).parent
cache = Path(sys.argv[1] if len(sys.argv) > 1 else 'artifacts/field-audio')
cache.mkdir(parents=True, exist_ok=True)
takes = json.loads((here / 'takes.json').read_text())
bank = Path('public/assets/car-audio')
out = Path('public/assets/field-audio')
rate = 24000
receipt = {}

def digest(data):
    return hashlib.sha256(data).hexdigest()

def read(path, channels):
    pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path,
                                   '-ac', str(channels), '-ar', str(rate), '-f', 'f32le', '-'])
    return np.frombuffer(pcm, '<f4').reshape(-1, channels)

def encode(path, audio, kbps=64):
    path.parent.mkdir(parents=True, exist_ok=True)
    options = (['-c:a', 'libvorbis', '-q:a', '2'] if path.suffix == '.ogg'
               else ['-c:a', 'libmp3lame', '-b:a', f'{kbps}k'])
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(rate),
                    '-ac', str(audio.shape[1]), '-i', '-', *options,
                    '-fflags', '+bitexact', '-flags:a', '+bitexact', path],
                   input=audio.astype('<f4').tobytes(), check=True)
    data = path.read_bytes()
    receipt[str(path)] = dict(bytes=len(data), sha256=digest(data))
    print(path, len(data))

def cut(data, start, length):
    begin = round(start * rate)
    return data[begin:begin + round(length * rate)]

def highpass(data, frequency):
    return signal.sosfilt(signal.butter(2, frequency, 'highpass', fs=rate, output='sos'), data, axis=0)

# No unreviewed sound ever enters the build.
pcm = {}
for name, take in takes.items():
    path = cache / (name + '.mp3')
    if not path.exists():
        subprocess.run(['curl', '-fLsS', '--retry', '2', '--max-time', '60', take['preview'], '-o', path], check=True)
    if take['license'] != 'CC0-1.0' or digest(path.read_bytes()) != take['sha256']:
        raise ValueError('Unverified recording ' + name)
    pcm[name] = read(path, 2 if name in ['rain', 'leaves'] else 1)

# Wrap across a region inside the file. One extra tenth of a second on
# both sides keeps MP3 priming and end padding outside the repeating part.
for name, start, length in [('rain', 24, 13), ('leaves', .8, 17)]:
    source = highpass(cut(pcm[name], start, length + 1), 58)
    blend = np.linspace(0, np.pi / 2, rate)[:, None]
    seam = source[-rate:] * np.cos(blend) + source[:rate] * np.sin(blend)
    voice = np.concatenate((seam, source[rate:-rate]))
    # Limit only the rare close leaf hits. Leave quiet drops on the roof intact.
    if name == 'leaves':
        voice = .9 * np.tanh(voice * .09 / np.std(voice))
    else:
        voice *= min(.080 / np.std(voice), .87 / np.max(abs(voice)))
    print(name, 'rms', np.std(voice))
    pad = rate // 10
    encode(out / (name + '.mp3'), np.concatenate((voice[-pad:], voice, voice[:pad])))

# Two wet sweeps, with separate reversals, and the actual detents of the
# light selector and handbrake. Store one mono file with silent guard bands.
sheet = np.zeros((4 * rate, 1))
for name, start, length, offset, hz, peak in [
    ('wiper', 3.097, .535, .10, 64, .54), ('wiper', 3.632, .475, .70, 64, .54),
    ('wiper', 7.153, .535, 1.30, 64, .54), ('wiper', 7.688, .475, 1.90, 64, .54),
    ('lamp', 2.35, .22, 2.50, 145, .78), ('lamp', 4.08, .22, 2.80, 145, .78),
    ('brake', 1.42, .31, 3.10, 420, .66), ('brake', 4.40, .26, 3.56, 420, .66)
]:
    section = highpass(cut(pcm[name], start, length), hz)
    section[:72] *= np.linspace(0, 1, 72)[:, None]
    section[-600:] *= np.linspace(1, 0, 600)[:, None]
    cut(sheet, offset, length)[:] = section * (peak / np.max(abs(section)))
encode(out / 'controls.mp3', sheet)

# Keep the two original microphone positions and warm idle level. Find a
# matching crank phase for a longer idle before blending over the join.
manifest = bank / 'matched-engine-manifest.json'
matched = json.loads(manifest.read_text())
for take in matched['files']:
    if take.get('rpm') != 840:
        continue
    inside = take['perspective'] == 'cabin'
    name = 'idleCabin' if inside else 'idleExterior'
    if take['source'] != takes[name]['source']:
        raise ValueError(name)
    x = highpass(pcm[name], 31)
    n = round(.18 * rate)
    start = round(.09 * rate)
    end = round(2.78 * rate)
    ref = x[start:start+n, 0]
    region = x[end:end+n+round(.06 * rate), 0]
    shift = np.argmax(signal.correlate(region, ref, mode='valid'))
    end += shift
    f = np.linspace(0, 1, n)[:, None]
    fade = f*f*(3-2*f)
    loop = np.concatenate((x[end:end+n] * (1-fade) + x[start:start+n] * fade, x[start+n:end]))
    loop *= (.050 if inside else .090) / np.std(loop)
    path = bank / take['file']
    encode(path, loop)
    take.update(receipt[str(path)], duration=round(len(loop)/rate, 6),
                derivation='Long idle, 31 Hz rumble filter, phase-correlated 180 ms splice. See tools/field-audio.')
manifest.write_text(json.dumps(matched, indent=2) + '\n')

# Older WebKit lacks Vorbis. Only that browser requests these alternate
# encodings of the same CC0 Touring set, never a second bank on startup.
for pattern in ['engine-bmw-*.ogg', 'engine-rally-[23].ogg', 'loop-*.ogg', 'tyre-brake-take.ogg']:
    for path in sorted(bank.glob(pattern)):
        encode(out / 'mp3' / (path.stem + '.mp3'), read(path, 1), 56)
(here / 'receipt.json').write_text(json.dumps(receipt, indent=2) + '\n')
