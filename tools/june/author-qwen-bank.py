"""Author June's fixed-reference Qwen bank into staging, never directly to public."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time


def sha(path):
    value = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(4 * 1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def save(path, data):
    temporary = path.with_suffix(path.suffix + '.partial')
    temporary.write_text(json.dumps(data, indent=2) + '\n')
    temporary.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model-dir', required=True, type=Path)
    parser.add_argument('--model-receipt', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--only', help='Comma-separated IDs for a pilot or repair')
    parser.add_argument('--batch-size', default=2, type=int, choices=[1, 2])
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    out = args.output.resolve()
    if out.is_relative_to(root / 'public'):
        raise ValueError('Generate in staging and validate before promotion.')
    out.mkdir(parents=True, exist_ok=True)
    source = root / 'docs/plans/cinematic-quality/evidence/june-qwen-audition'
    reference = source / 'qwen-june-audition.wav'
    expected = json.loads((source / 'receipt.json').read_text())['files'][reference.name]['sha256']
    if sha(reference) != expected:
        raise ValueError('Voice reference changed.')
    approved = root / 'docs/plans/cinematic-quality/evidence/june-preferred-deeper/a-gentle-candidate.mp3'
    approved_receipt = json.loads((approved.parent / 'validation.json').read_text())
    if sha(approved) != approved_receipt['files'][approved.name]['sha256']:
        raise ValueError('Approved A recording changed.')
    lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
        "import {JUNE_SPEECH} from './src/june-lines.js'; console.log(JSON.stringify(JUNE_SPEECH))"], cwd=root, text=True))
    model_receipt = json.loads(args.model_receipt.read_text())
    recipe = {'model': model_receipt['repo'], 'revision': model_receipt['revision'],
              'referenceSha256': expected, 'approvedASha256': sha(approved),
              'textSha256': hashlib.sha256(json.dumps(lines, sort_keys=True).encode()).hexdigest(),
              'pitchSemitones': -1.5, 'formant': 'preserved', 'tempo': 1,
              'batchSize': args.batch_size, 'nonStreaming': True, 'maxNewTokens': 256}
    recipe_file = out / 'recipe.json'
    if recipe_file.exists() and json.loads(recipe_file.read_text()) != recipe:
        raise ValueError('Staging recipe differs; preserve it and choose a fresh directory.')
    save(recipe_file, recipe)
    records = json.loads((out / 'generation-records.json').read_text()) if (out / 'generation-records.json').exists() else {}
    selected = args.only.split(',') if args.only else list(lines)
    if not set(selected) <= lines.keys():
        raise ValueError('Unknown dialogue ID.')
    model_root = args.model_dir.resolve()
    for item in model_receipt['files']:
        path = (model_root / item['path']).resolve()
        if not path.is_relative_to(model_root) or path.stat().st_size != item['bytes'] or sha(path) != item['sha256']:
            raise ValueError('Model receipt mismatch: ' + item['path'])
    print('Verified model and approved reference.', flush=True)

    os.environ.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1')
    import numpy as np
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(4)
    torch.set_num_interop_threads(1)
    model = None
    pending = [key for key in selected if key != 'apology-0' and not (
        key in records and (out / (key + '-raw.wav')).exists() and
        sha(out / (key + '-raw.wav')) == records[key]['rawSha256'])]
    if pending:
        model = Qwen3TTSModel.from_pretrained(str(model_root), device_map='cpu', dtype=torch.float32,
            attn_implementation='sdpa', local_files_only=True, low_cpu_mem_usage=True)
        reference_text = json.loads((source / 'request.json').read_text())['data'][0]
        prompt = model.create_voice_clone_prompt(ref_audio=str(reference), ref_text=reference_text, x_vector_only_mode=False)
        print('Fixed fictional voice reference prepared.', flush=True)
        for offset in range(0, len(pending), args.batch_size):
            ids = pending[offset:offset + args.batch_size]
            seed = int(hashlib.sha256('|'.join(ids).encode()).hexdigest()[:7], 16)
            torch.manual_seed(seed)
            started = time.monotonic()
            print('GENERATING', ', '.join(ids), flush=True)
            with torch.inference_mode():
                waves, rate = model.generate_voice_clone(text=[lines[key]['text'] for key in ids],
                    language='English', voice_clone_prompt=prompt, non_streaming_mode=True, max_new_tokens=256)
            for key, samples in zip(ids, waves, strict=True):
                samples = np.asarray(samples, dtype=np.float32)
                if samples.ndim != 1 or not np.isfinite(samples).all() or not 0 < len(samples) / rate < 20:
                    raise ValueError('Invalid or over-budget recording: ' + key)
                temporary = out / (key + '-partial.wav')
                sf.write(temporary, samples, rate, subtype='FLOAT')
                raw = out / (key + '-raw.wav')
                temporary.replace(raw)
                records[key] = {'text': lines[key]['text'], 'seed': seed, 'batch': ids,
                    'seconds': len(samples) / rate, 'sampleRate': rate, 'rawSha256': sha(raw),
                    'peak': float(np.max(np.abs(samples))), 'batchGenerationSeconds': time.monotonic() - started}
                save(out / 'generation-records.json', records)
                print('RECORDED', key, round(len(samples) / rate, 2), 'seconds;', round(time.monotonic() - started, 1), 's authoring', flush=True)
    files = {}
    pitch = 2 ** (-1.5 / 12)
    treatment = f'rubberband=tempo=1:pitch={pitch:.12f}:formant=preserved:pitchq=quality:transients=mixed,highpass=f=65'
    normalization = 'loudnorm=I=-22:TP=-3:LRA=9'
    processing = {}
    for key, entry in lines.items():
        target = out / (key + '.mp3')
        if key == 'apology-0':
            shutil.copyfile(approved, target)
        elif key in records:
            raw = out / (key + '-raw.wav')
            if sha(raw) != records[key]['rawSha256']:
                raise ValueError('Raw recording changed: ' + key)
            measured = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(raw),
                '-af', treatment + ',' + normalization + ':print_format=json',
                '-f', 'null', '-'], check=True, capture_output=True, text=True).stderr
            levels = json.JSONDecoder().raw_decode(measured[measured.rfind('{'):])[0]
            # A single dynamic pass can miss its target on short, sparse speech.
            # Use the measured first pass to keep separate lines at one level.
            correction = (f"{normalization}:measured_I={levels['input_i']}:measured_TP={levels['input_tp']}"
                f":measured_LRA={levels['input_lra']}:measured_thresh={levels['input_thresh']}"
                f":offset={levels['target_offset']}:linear=true")
            processing[key] = {'measurements': levels, 'filter': treatment + ',' + correction}
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(out / (key + '-raw.wav')),
                '-af', processing[key]['filter'], '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(target)], check=True)
        else:
            continue
        meta = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries',
            'format=duration:stream=sample_rate,channels', '-of', 'json', str(target)], text=True))
        duration = float(meta['format']['duration'])
        if duration >= 20 or target.stat().st_size >= 160000 or meta['streams'][0]['channels'] != 1:
            raise ValueError('Packaged clip exceeds budget: ' + key)
        files[key] = {'text': entry['text'], 'duration': duration, 'bytes': target.stat().st_size, 'sha256': sha(target)}
    if sum(item['bytes'] for item in files.values()) >= 3 * 1024 * 1024:
        raise ValueError('Voice bank exceeds its compressed budget.')
    save(out / 'processing-records.json', processing)
    save(out / 'manifest.json', {'version': 'qwen-june-a-1', 'engine': 'Qwen3-TTS Base 1.7B, CPU float32',
        'model': model_receipt['repo'], 'revision': model_receipt['revision'],
        'voice': 'Approved original Qwen fictional speaker; gentle A treatment',
        'processing': treatment + ', two-pass ' + normalization, 'complete': len(files) == len(lines), 'files': files})
    print('PACKAGED', len(files), '/', len(lines), 'clips;', sum(f['bytes'] for f in files.values()), 'bytes', flush=True)


if __name__ == '__main__':
    main()
