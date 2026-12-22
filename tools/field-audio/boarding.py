"""Print V6 boarding and key contacts. Run from the repo root with NumPy,
SciPy and FFmpeg. All inputs are the game's CC0 recordings. See takes.json,
public/assets/impacts/credits.json and public/assets/car-audio/CREDITS.txt.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

assets = Path('public/assets')
rate = 24000
sheet = np.zeros(round(rate * 3.08))


def read(path):
    data = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-nostdin',
        '-i', str(assets / path), '-ar', str(rate), '-ac', '1', '-f', 'f32le', '-'])
    return np.frombuffer(data, '<f4')


def lay(at, source, peak, speed=1, cutoff=8500, begin=0, span=.6):
    cut = source[round(begin*rate):round((begin+span)*rate)]
    x = np.interp(np.arange(0, len(cut), speed), np.arange(len(cut)), cut)
    x = sosfilt(butter(2, [52, cutoff], btype='band', fs=rate, output='sos'), x)
    x[:18] *= np.linspace(0, 1, 18)
    x[-640:] *= np.linspace(1, 0, 640)
    start = round(at * rate)
    sheet[start:start+len(x)] += x * (peak / np.max(abs(x)))


gear = [read(f'car-audio/gear-heavy-{i}.ogg') for i in range(3)]
steel = read('impacts/metal-light-0.ogg')
block = read('impacts/wood-heavy-2.ogg')
click = read('field-audio/controls.mp3')

# Four 640 ms cells, room around the downbeats for MP3 priming. The first
# catch releases in two stages. The second sound is weight on the seat.
lay(.052, click, .122, .83, 4800, 2.51, .14)
lay(.118, gear[2], .215, .84, 4900)
lay(.145, steel, .055, .92, 790, span=.31)
lay(.713, block, .13, .66, 390)
lay(.84, gear[1], .027, .74, 970)

# Metal shell, frame resonance, lock and the return of the linkage.
lay(1.33, steel, .15, .83, 1890, span=.42)
lay(1.347, block, .416, .80, 670)
lay(1.365, gear[1], .176, 1.08)
lay(1.446, gear[0], .038, .96, 3160)

# Tongue and spring. The detent sits 240 ms after the belt starts to pull.
lay(1.984, click, .043, .94, 4400, 3.13, .16)
lay(2.198, gear[0], .156, 1.33, 7900)
lay(2.219, click, .165, 1.16, 8200, 2.82, .15)

# A loose keyring followed by the turn in the barrel.
lay(2.594, steel, .048, 1.72, 7100, span=.17)
lay(2.659, click, .082, 1.13, 7400, 3.12, .16)
lay(2.735, gear[0], .116, 1.07, 3870, span=.235)
lay(2.804, click, .083, .96, 4700, 2.83, .17)

assert abs(sheet).max() < .68
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ar', str(rate), '-ac', '1',
    '-f', 'f32le', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '80k',
    str(assets/'field-audio/boarding.mp3')], input=sheet.astype('<f4').tobytes(), check=True)
