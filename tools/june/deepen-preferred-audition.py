"""Make two clearly labelled, formant-preserving edits of the preferred Qwen take.

Offline audition only. Requires FFmpeg with librubberband; never changes the game.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(*args):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, args)], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    previous = root / 'docs/plans/cinematic-quality/evidence/june-qwen-audition'
    source = previous / 'qwen-june-audition.wav'
    receipt = json.loads((previous / 'receipt.json').read_text())
    if sha(source) != receipt['files'][source.name]['sha256']:
        raise ValueError('Preferred source no longer matches its receipt.')
    out = args.output.resolve()
    if out.is_relative_to(root / 'public'):
        raise ValueError('Auditions must stay outside the runtime bank.')
    if out.exists() and any(out.iterdir()):
        raise FileExistsError('Use a fresh output directory to preserve earlier takes.')
    out.mkdir(parents=True, exist_ok=True)
    variants = []
    for key, semitones in [('a-gentle', -1.5), ('b-lower', -2.5)]:
        ratio = 2 ** (semitones / 12)
        edit = f'rubberband=tempo=1:pitch={ratio:.12f}:formant=preserved:pitchq=quality:transients=mixed'
        raw = out / f'{key}-raw.wav'
        packed = out / f'{key}-candidate.mp3'
        listen = out / f'{key}-listen.mp3'
        run('-i', source, '-af', edit, '-c:a', 'pcm_f32le', raw)
        run('-i', raw, '-af', 'highpass=f=65,loudnorm=I=-22:TP=-3:LRA=9',
            '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', packed)
        run('-i', packed, '-af', 'lowpass=f=9500,volume=0.78',
            '-c:a', 'libmp3lame', '-b:a', '96k', listen)
        meta = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_entries',
            'format=duration:stream=sample_rate,channels', '-of', 'json', str(packed)
        ], text=True))
        duration = float(meta['format']['duration'])
        if duration > 20 or packed.stat().st_size > 160000:
            raise ValueError('Candidate exceeds the existing single-clip budget.')
        variants.append({'id': key, 'semitones': semitones, 'tempo': 1,
                         'formant': 'preserved', 'filter': edit, 'duration': duration,
                         'rawSha256': sha(raw), 'candidateSha256': sha(packed),
                         'candidateBytes': packed.stat().st_size})

    # Reuse the exact previously auditioned original; all three clips receive
    # the same production playback treatment. The sole deliberate cast change
    # is the modest pitch edit, with no regenerated delivery or new speaker.
    original = previous / 'qwen-june-candidate.mp3'
    chain = '[0:a]lowpass=f=9500,volume=0.78,apad=pad_dur=1.5[a];'
    chain += '[1:a]lowpass=f=9500,volume=0.78,apad=pad_dur=1.5[b];'
    chain += '[2:a]lowpass=f=9500,volume=0.78[c];[a][b][c]concat=n=3:v=0:a=1[out]'
    run('-i', original, '-i', out / 'a-gentle-candidate.mp3',
        '-i', out / 'b-lower-candidate.mp3', '-filter_complex', chain,
        '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '96k', out / 'original-a-b.mp3')
    data = {'status': 'Processed audition; human listening review pending; no runtime change',
            'source': str(source.relative_to(root)), 'sourceSha256': sha(source),
            'sourceModel': 'Qwen3-TTS VoiceDesign, original hosted audition',
            'newNeuralSynthesis': False, 'providerCalls': 0,
            'order': ['original preferred Qwen take', 'A gentle', 'B lower'],
            'gapSeconds': 1.5, 'variants': variants,
            'ffmpegVersion': subprocess.check_output(['ffmpeg', '-version'], text=True).splitlines()[0],
            'limitations': 'Pitch processing may introduce artifacts; transcription and file checks do not establish natural acting.'}
    (out / 'processing-receipt.json').write_text(json.dumps(data, indent=2) + '\n')
    print(json.dumps(data, indent=2))


if __name__ == '__main__':
    main()
