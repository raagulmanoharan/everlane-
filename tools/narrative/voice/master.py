"""Cut chosen performances for the game. Run from the project root."""
import json, hashlib, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy import signal

ROOT = Path(__file__).resolve().parent
RATE = 24000
OUT = Path('public/audio/narrative')
OUT.mkdir(exist_ok=True, parents=True)
SESSION = Path('artifacts/voiced')
TAKES = SESSION/'audition'
script = "import {LINES} from './src/narrative/lines.js'; console.log(JSON.stringify(LINES))"
lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script]))
cuts = json.loads((ROOT/'cuts.json').read_text())
ffmpeg = ['ffmpeg', '-v', 'error', '-nostdin', '-y', '-threads', '1']
frames = lambda s: round(s * RATE)
amp = lambda dB: 10**(dB/20)


def extract(take, spans):
    sr, samples = wavfile.read(TAKES/(take+'.wav'))
    assert sr == RATE and samples.ndim == 1 and samples.dtype == 'int16'
    pieces = []
    for start, end in spans:
        assert frames(end) <= len(samples) and start < end
        x = samples[frames(start):frames(end)].astype(float) / 32768
        fade = np.sin(np.linspace(0, np.pi/2, frames(.012)))**2
        x[:len(fade)] *= fade
        x[-len(fade):] *= fade[::-1]
        pieces.append(x)
    return np.concatenate(pieces)


def master(id, take, offset, trim, *spans):
    x = extract(take, spans)
    # Remove mic rumble. The first question comes through the side window.
    sos = signal.butter(2, [70, 3650 if id=='B03' else 10200], fs=RATE,
                        btype='bandpass', output='sos')
    x = signal.sosfilt(sos, x)
    # Level only the spoken portion so the breaths and internal dynamics stay intact.
    power = np.mean(np.pad(x, (0, -len(x)%960)).reshape(-1,960)**2, axis=1)
    active = power[power > max(power)*.008]
    x *= amp(-19.7+trim)/np.sqrt(np.mean(active))
    # Quiet, short first reflections. No pitch, rate or intonation manipulation.
    out = np.zeros(frames(lines[id]['seconds']))
    start = frames(offset)
    assert start+len(x) <= len(out), (id,(start+len(x))/RATE,len(out)/RATE)
    taps = [(0,1),(.012,.048),(.019,-.027),(.032,.020)] if id[0]=='A' else [(0,1),(.007,.062),(.013,-.04),(.024,.022)]
    for sec, weight in taps:
        dest = out[start+frames(sec):][:len(x)]
        dest += x[:len(dest)]*weight
    # Round off only exceptional transients. Leave the rest linear.
    excess = np.maximum(np.abs(out)-.58,0)
    out -= np.sign(out)*(excess-.206*np.tanh(excess/.206))
    path = OUT/(id+'.mp3')
    subprocess.run(ffmpeg+['-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0',
                            '-c:a','libmp3lame','-b:a','80k','-write_xing','1',str(path)],
                   input=out.astype('<f4').tobytes(), check=True)
    decoded = np.frombuffer(subprocess.check_output(ffmpeg+['-i',str(path),'-f','f32le','pipe:1']),dtype='<f4')
    assert len(out)==len(decoded) and np.max(np.abs(decoded))<.978
    print(id, take, len(decoded)/RATE, 'peak %.2f dB'%(20*np.log10(np.max(np.abs(decoded)))), flush=True)
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__=='__main__':
    hashes = {id:master(id,*cut) for id,cut in cuts.items() if not sys.argv[1:] or id in sys.argv[1:]}
    # A new mastered take must also be registerable before the runtime list
    # contains it. Preserve reviewed recordings from separate sessions.
    approved = json.loads((ROOT/'checksums.json').read_text())
    if not sys.argv[1:]:
        (ROOT/'checksums.json').write_text(json.dumps(approved | hashes, indent=2)+'\n')
