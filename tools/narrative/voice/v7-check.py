"""Verify V7 dialogue content, registration and audio without generating speech.

Run with Python 3.12 and FFmpeg 7.1. With --transcribe MODEL_DIR, also load a
local faster-whisper-base.en model via faster-whisper 1.2.1. Its independent
transcripts point to takes to listen to. A transcription disagreement isn't
proof of a missing word, and agreement isn't a performance review.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FOLDER = ROOT/'public/audio/story-v7'


def decode(path, rate):
    return subprocess.check_output([
        'ffmpeg', '-nostdin', '-loglevel', 'error', '-xerror', '-threads', '1',
        '-i', path, '-ar', str(rate), '-ac', '1', '-f', 'f32le', 'pipe:1',
    ])


def approved_lines():
    script = (ROOT/'docs/elsewhere-narrative/v7/SCRIPT.md').read_text()
    lines = re.findall(r'^\*\*([A-Z]+)\*\*  (.+)$', script, re.M)
    lines += [('ELIAS', re.search(r'^> “(I want him.*)”$', script, re.M)[1])]
    return Counter(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--transcribe', type=Path)
    args = parser.parse_args()
    bank = json.loads((HERE/'v7-cast.json').read_text())
    clips = bank['clips']
    if Counter((c['role'], c['text']) for c in clips.values()) != approved_lines():
        raise ValueError('Dialogue differs from the screenplay')
    if {p.name for p in FOLDER.iterdir()} != {k+'.mp3' for k in clips}:
        raise ValueError('Missing or extra V7 voice assets')
    if args.transcribe:
        import numpy as np
        from faster_whisper import WhisperModel
        model = WhisperModel(str(args.transcribe.resolve()), device='cpu',
                             compute_type='int8', cpu_threads=1, local_files_only=True)
    total = 0
    for cue, c in sorted(clips.items()):
        role = c['role']
        actor = dict(INTERVIEWER='Daniel', DRIVER='Daniel', PASSENGER='Elias').get(role, role.title())
        if role == 'ELIAS' and cue[:2] in {'E3', 'E4', 'E5'}:
            actor = 'Visitor'
        if c['actor'] != actor or actor not in bank['roles']:
            raise ValueError('Unexpected casting on '+cue)
        path = FOLDER/(cue+'.mp3')
        audio = path.read_bytes()
        if not 0 < len(audio) <= 768000 or hashlib.sha256(audio).hexdigest() != c['sha256']:
            raise ValueError('Invalid file or digest on '+cue)
        duration = len(decode(path, 24000))/(24000*4)
        if not .15 < duration or abs(duration-c['seconds']) > .002:
            raise ValueError(f'Duration mismatch on {cue}: {duration}')
        total += len(audio)
        if args.transcribe:
            audio = np.frombuffer(decode(path, 16000), dtype=np.float32)
            result, _ = model.transcribe(audio, beam_size=3, language='en',
                                         temperature=0., condition_on_previous_text=False)
            print(json.dumps(dict(cue=cue, text=c['text'],
                                  heard=' '.join(s.text.strip() for s in result))), flush=True)
    if clips['A0-03']['sha256'] != clips['E4-01']['sha256']:
        raise ValueError('The last question must replay the same take')
    print(f'{len(clips)} dialogue files, {total:,} bytes')


if __name__ == '__main__':
    main()
