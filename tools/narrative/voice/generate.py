"""Reperform the approved dialogue from original synthetic references. Offline only."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import onnxruntime as ort

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT/'artifacts/voiced/audition'
SESSION = json.loads((HERE/'session.json').read_text())
BANK = json.loads((ROOT/'public/assets/homecoming/voice.json').read_text())


def verify(file, expected):
    with file.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != expected:
            raise ValueError('Unexpected file hash for '+str(file))


def reference(name):
    info = SESSION['voices'][name]
    source = ROOT/info['reference'] if 'reference' in info else HERE/(name+'.flac')
    verify(source, info['sha256'])
    data, rate = sf.read(source, dtype='int16')
    if data.ndim != 1 or rate != 24000:
        raise ValueError('Expected mono 24 kHz for '+name)
    if 'cut' in info:
        first, last = info['cut']
        data = data[int(first*rate):int(last*rate)]
    path = OUT/(name+'.wav')
    sf.write(path, data, rate)
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pocket', type=Path, help='Path to the pinned Pocket TTS ONNX checkout')
    parser.add_argument('takes', nargs='*', help='Optional source names from session.json')
    args = parser.parse_args()
    repo = args.pocket.resolve()
    verify(repo/'pocket_tts_onnx.py', BANK['runtimeSHA256'])
    for filename, digest in BANK['modelSHA256'].items():
        verify(repo/'onnx/english_2026-04'/filename, digest)
    sys.path.insert(0, str(repo))
    from pocket_tts_onnx import PocketTTSOnnx

    class Voice(PocketTTSOnnx):
        def _make_session_options(self):
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = opts.inter_op_num_threads = 1
            return opts

    if ort.__version__ != BANK['onnxruntime']:
        raise ValueError('Use onnxruntime '+BANK['onnxruntime'])
    OUT.mkdir(parents=True, exist_ok=True)
    voice = Voice(models_dir=str(repo/'onnx'), language='english_2026-04',
                  precision='fp32', device='cpu', lsd_steps=3)
    for name in args.takes or SESSION['takes']:
        spec = SESSION['takes'][name]
        ref = reference(spec['character'])
        np.random.seed(spec['seed'])
        voice.temperature = spec['temperature']
        samples = voice.generate(spec['prompt'], str(ref), frames_after_eos=5)
        voice.save_audio(samples, OUT/(name+'.wav'))
        print(name, len(samples)/24000, flush=True)


if __name__ == '__main__':
    main()
