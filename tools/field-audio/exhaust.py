"""Build the Open Drive tailpipe layer from the CC0 field recordings.
Usage: python3 tools/field-audio/exhaust.py /path/to/numbered-mp3s
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys

import numpy as np
from scipy import signal

root = Path(sys.argv[1])
out = Path('public/assets/v8')
rate = 32000
sources = {
    146832: ('Ears68', '97cc63cc74243dbe7961150d8493de53d6326f7ce84fbe465b5ecf2246a32c08'),
    391671: ('romanholtwick', '8dfaffc70b7d90e0b6b2e8442f1b733826eeb07b3d5c275a25f299a593b4a085'),
    127980: ('Henaway', '288aa6632b1c4158868f7c3d0060a8caf3ded72bd72a3b7b0672635db0ff3549')
}
receipt = {'license': 'https://creativecommons.org/publicdomain/zero/1.0/', 'takes': []}
# Rough idle, steady exhaust, then the loaded section of a big-block rev.
# Tune by ear / dominant exhaust bands. These are playback anchors, not tach readings.
for key, rpm, start, end, high in [(146832, 1020, 7.75, 9.85, 1350),
                                  (391671, 1740, 17.85, 20.1, 2200),
                                  (127980, 3510, .79, 1.65, 3500)]:
    path = root / f'{key}.mp3'
    artist, digest = sources[key]
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'Unexpected source for {key}')
    data = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path),
                         '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-']), '<f4')
    data = signal.sosfiltfilt(signal.butter(2, [39, high], 'band', fs=rate, output='sos'), data)
    x = data[round(start*rate):round(end*rate)]
    # Retain individual pulses and level the broad rev envelope.
    env = signal.sosfiltfilt(signal.butter(2, 4, fs=rate, output='sos'), x*x)
    x = x / np.sqrt(np.maximum(env, x.var()*.26))
    fade = round(.11*rate)
    tail = x[-3*fade:]
    corr = signal.correlate(tail, x[:fade], mode='valid')
    energy = signal.correlate(tail*tail, np.ones(fade), mode='valid')
    cut = len(x)-len(tail)+int(np.argmax(corr/np.sqrt(energy)))
    y = x[:cut].copy()
    w = np.sin(np.linspace(0, np.pi/2, fade))**2
    y[:fade] = w*y[:fade]+(1-w)*x[cut:cut+fade]
    y *= min(.20/y.std(), .94/abs(y).max())
    files = {}
    for fmt, codec in [('ogg', ['-c:a','libvorbis','-q:a','3']), ('mp3',['-b:a','80k'])]:
        file = out/f'pipe-{rpm}.{fmt}'
        subprocess.run(['ffmpeg','-v','error','-y','-ar',str(rate),'-ac','1','-f','f32le',
                        '-i','-',*codec,str(file)],input=y.astype('<f4').tobytes(),check=True)
        files[file.name] = hashlib.sha256(file.read_bytes()).hexdigest()
    receipt['takes'].append(dict(page=f'https://freesound.org/people/{artist}/sounds/{key}/',
          source=digest, anchor=rpm, seconds=[start, end], outputs=files))
(out/'exhaust.json').write_text(json.dumps(receipt,indent=2)+'\n')
