"""Author one Qwen VoiceDesign audition using verified local weights on CPU.

This offline tool never changes the public bank. See tools/june/README.md.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import time


def digest(path):
    value = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(4 * 1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model-dir', type=Path, required=True)
    parser.add_argument('--model-receipt', type=Path, required=True)
    parser.add_argument('--request', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--seed', type=int, default=2819)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    target = args.output / 'june-deeper-raw.wav'
    if target.exists():
        raise FileExistsError('Use a fresh output directory; auditions are preserved.')

    model_receipt = json.loads(args.model_receipt.read_text())
    root = args.model_dir.resolve()
    for item in model_receipt['files']:
        path = (root / item['path']).resolve()
        if not path.is_relative_to(root):
            raise ValueError('Model receipt contains a path outside the model directory.')
        if path.stat().st_size != item['bytes'] or digest(path) != item['sha256']:
            raise ValueError(f'Model checksum failed: {item["path"]}')
    print('Verified local model hashes.', flush=True)
    text, language, direction = json.loads(args.request.read_text())['data']
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['TRANSFORMERS_OFFLINE'] = '1'
    os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
    import numpy as np
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel

    torch.set_num_threads(4)
    torch.set_num_interop_threads(1)
    torch.manual_seed(args.seed)
    started = time.monotonic()
    model = Qwen3TTSModel.from_pretrained(
        str(root), device_map='cpu', dtype=torch.float32,
        attn_implementation='sdpa', local_files_only=True,
        low_cpu_mem_usage=True,
    )
    loaded = time.monotonic()
    print(f'Model loaded on CPU in {loaded - started:.1f}s. Generating...', flush=True)
    with torch.inference_mode():
        waves, rate = model.generate_voice_design(
            text=text, language=language, instruct=direction,
            non_streaming_mode=True, max_new_tokens=384,
        )
    elapsed = time.monotonic() - loaded
    samples = np.asarray(waves[0], dtype=np.float32)
    if samples.ndim != 1 or not np.isfinite(samples).all() or samples.size == 0:
        raise ValueError('Invalid generated samples.')
    # Float WAV preserves the model output without clipping at PCM16 full scale.
    sf.write(target, samples, rate, subtype='FLOAT')
    duration = len(samples) / rate
    receipt = {
        'status': 'generated audition; not listening-approved or deployed',
        'model': model_receipt['repo'], 'modelRevision': model_receipt['revision'],
        'modelReceiptSha256': digest(args.model_receipt),
        'requestSha256': digest(args.request), 'seed': args.seed,
        'device': 'cpu', 'dtype': 'float32', 'attention': 'sdpa',
        'maxNewTokens': 384, 'otherSampling': 'pinned checkpoint defaults',
        'versions': {name: importlib.metadata.version(name) for name in
                     ['qwen-tts', 'torch', 'transformers', 'soundfile']},
        'loadSeconds': loaded - started, 'generationSeconds': elapsed,
        'sampleRate': rate, 'channels': 1, 'durationSeconds': duration,
        'peakAbsoluteFloat': float(np.max(np.abs(samples))),
        'rawFile': target.name, 'rawSha256': digest(target),
        'withinRuntimeDurationLimit': duration <= 20, 'networkInference': False,
    }
    (args.output / 'generation-receipt.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps(receipt, indent=2), flush=True)
    if duration > 20:
        raise ValueError('Recording exceeds the 20-second runtime clip budget.')


if __name__ == '__main__':
    main()
