"""python3 tools/field-audio/v8.py /path/to/238847.mp3  (NumPy, SciPy, ffmpeg)"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.ndimage import gaussian_filter1d

RATE = 32000
OUT = Path('public/assets/v8')
OUT.mkdir(parents=True, exist_ok=True)
source = Path(sys.argv[1])
digest = hashlib.sha256(source.read_bytes()).hexdigest()
if digest != 'f845bd08f86550bfe8da7354a7a964165911b9ac89d162bc5d86d75747715a8e':
    raise ValueError('Use the pinned Freesound HQ preview')
receipt = dict(title='1953 Studebaker Idle up to 6000rpm', author='lonemonk',
               page='https://freesound.org/people/lonemonk/sounds/238847/',
               license='https://creativecommons.org/licenses/by/4.0/',
               source='https://cdn.freesound.org/previews/238/238847_230160-hq.mp3',
               sha256=digest, changes='Mono, filtered, order tracked, retimed, looped and level matched.',
               takes=[])
data = np.frombuffer(subprocess.check_output([
    'ffmpeg', '-v', 'error', '-i', str(source), '-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-'
]), dtype='<f4')
data = signal.sosfiltfilt(signal.butter(2, [38, 8400], 'band', fs=RATE, output='sos'), data)

# Rough half-order (one four-stroke cycle per two revolutions) guide from
# spectral ridges. Refine against a comb of partials every 25 ms. The strongest
# peak changes order several times so following that peak alone fails.
guide = [(3,11), (4,12.1), (5,12.5), (6,13.4), (7,13.55), (8,13.8),
         (10,15.5), (12,16.65), (14,18.7), (16,19.7), (18,21.8),
         (19.5,23.6), (20.8,25.5), (21.5,27.8), (22.5,30), (24,35),
         (25,37.5), (26,39.6), (27,42), (30,45), (32,47.4), (35,8.6), (39,8.6)]


def estimate(t):
    mid = round(t*RATE)
    frame = data[mid-4800:mid+4800]
    spectral = abs(np.fft.rfft(frame*np.hanning(len(frame)), RATE))
    prior = np.interp(t, *zip(*guide))
    candidates = prior*np.linspace(.94, 1.06, 161)
    partials = candidates[:, None]*np.arange(3, min(33, int(620/prior)))
    scores = np.interp(partials, np.arange(800), spectral[:800]).sum(axis=1)
    return candidates[np.argmax(scores)]


def extract(start, end, rpm):
    times = np.arange(start, end, .025)
    rate = gaussian_filter1d([estimate(t) for t in times], 2)
    take = data[round(start*RATE):round(end*RATE)]
    indices = np.arange(len(take))
    phase = np.cumsum(np.interp(start+indices/RATE, times, rate))*120/rpm
    fixed = np.interp(np.arange(phase[-1]), phase, take)
    # Find a close waveform match, then overlap the tail across the head.
    fade = round(.16*RATE)
    length = min(round(1.92*RATE), len(fixed)-fade)
    head = fixed[:fade]
    search = fixed[length-2*fade:length+fade]
    corr = signal.correlate(search, head, mode='valid')
    power = signal.correlate(search**2, np.ones(fade), mode='valid')
    offset = length-2*fade+int(np.argmax(corr/np.sqrt(power)))
    loop = fixed[:offset].copy()
    w = np.sin(np.linspace(0, np.pi/2, fade))**2
    loop[:fade] = w*head+(1-w)*fixed[offset:offset+fade]
    loop *= min(.16/loop.std(), .91/abs(loop).max())
    print(rpm, round(rate.mean()*120), round(loop.std(), 3), round(len(loop)/RATE, 2))
    return loop.astype('<f4')


for start, end, rpm in [(35.25,38.85,1020), (3.45,5.65,1440), (7.9,10.3,1800),
                        (13.8,16.3,2250), (18.3,20.6,2820), (21.35,23.55,3540),
                        (24.1,26.5,4500), (30,32.43,5580)]:
    y = extract(start, end, rpm)
    outputs = {}
    for fmt, args in [('ogg',['-c:a','libvorbis','-q:a','3']), ('mp3',['-b:a','80k'])]:
        path = OUT / f'chevy-{rpm}.{fmt}'
        subprocess.run(['ffmpeg','-v','error','-y','-ar',str(RATE),'-ac','1','-f','f32le',
                        '-i','-', *args, str(path)], input=y.tobytes(), check=True)
        outputs[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
    receipt['takes'].append(dict(seconds=[start,end], rpm=rpm, outputs=outputs))
(OUT/'manifest.json').write_text(json.dumps(receipt, indent=2)+'\n')
