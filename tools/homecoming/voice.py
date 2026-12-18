"""Offline production of the five West Reach lines. See docs/art-direction/west-reach.
Render uncut performances first, audition them, then run edit on the same directory.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import wave

import numpy as np

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "public"
ASSETS = PUBLIC / "assets/homecoming"
RECIPE = ASSETS / "voice.json"
RATE = 24000


def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def check(path, digest):
    if sha(path) != digest:
        raise ValueError(f"Unexpected input {path}")


def bounds(times):
    return slice(*(round(t * RATE) for t in times))


def render(bank, takes, export):
    import onnxruntime as ort
    import soundfile as sf

    reference = HERE / "passenger-reference.flac"
    check(reference, bank["character"]["flacSHA256"])
    check(export / "pocket_tts_onnx.py", bank["runtimeSHA256"])
    language = "english_2026-04"
    for name, digest in bank["modelSHA256"].items():
        check(export / "onnx" / language / name, digest)
    sys.path.insert(0, str(export.resolve()))
    from pocket_tts_onnx import PocketTTSOnnx

    class Voice(PocketTTSOnnx):
        def _make_session_options(self):
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = opts.inter_op_num_threads = 1
            return opts

    voice = Voice(models_dir=str(export / "onnx"), language=language,
                  precision="fp32", device="cpu", lsd_steps=3)
    sample, rate = sf.read(reference, dtype="int16")
    if rate != RATE or sample.ndim != 1:
        raise ValueError("Expected mono reference at 24 kHz")
    takes.mkdir(parents=True, exist_ok=False)
    with TemporaryDirectory() as tmp:
        for name, cue in bank["files"].items():
            ref = Path(tmp) / (name + ".wav")
            sf.write(ref, sample[bounds(cue["reference"])], RATE, subtype="PCM_16")
            np.random.seed(cue["seed"])
            voice.temperature = cue["temperature"]
            data = voice.generate(cue["prompt"], str(ref), frames_after_eos=5)
            voice.save_audio(data, takes / (name + ".wav"))
            print(name, len(data) / RATE, flush=True)


def mix(path, cue, inside):
    from scipy import signal

    with wave.open(str(path)) as f:
        if f.getparams()[:3] != (1, 2, RATE):
            raise ValueError(f"Expected 24 kHz mono PCM16 in {path}")
        pcm = np.frombuffer(f.readframes(f.getnframes()), dtype="<i2")
    x = pcm[bounds(cue["cut"])].astype(float) / 32768
    if len(x) != round(RATE * cue["seconds"]) or len(x) >= RATE * 8:
        raise ValueError(f"Check the edit points and duration of {path}")
    x = signal.sosfilt(signal.butter(2, 70, "highpass", fs=RATE, output="sos"), x)
    x[:360] *= np.sin(np.linspace(0, np.pi / 2, 360)) ** 2
    x[-1200:] *= np.cos(np.linspace(0, np.pi / 2, 1200)) ** 2
    if inside:
        # A few dark early reflections within 23 ms. The first request is outside.
        taps = np.zeros(540)
        taps[[37, 68, 87, 127, 203, 294, 411, 539]] = [
            .081, -.07, .055, .047, -.034, .023, .015, -.011]
        dark = signal.sosfilt(signal.butter(1, 4500, fs=RATE, output="sos"), x)
        x += signal.fftconvolve(dark, taps)[:len(x)]
    x *= 10 ** (cue["gainDb"] / 20)
    if np.max(np.abs(x)) > .94:
        raise ValueError(f"Insufficient headroom in {path}")
    return np.rint(x * 32768).astype("<i2").tobytes()


def encode(pcm, dest, *quality):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le",
                    "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
                    "-c:a", "libmp3lame", *quality, dest], input=pcm, check=True)


def edit(bank, takes):
    preview = bytearray()
    gaps = [.72, 1.17, .86, 1.03, .22]  # review only, game pauses live in homecoming-script.js
    with TemporaryDirectory() as tmp:
        outputs = []
        for (name, cue), gap in zip(bank["files"].items(), gaps, strict=True):
            pcm = mix(takes / (name + ".wav"), cue, name != "dunwich")
            out = Path(tmp) / (name + ".mp3")
            encode(pcm, out, "-q:a", "1")
            cue["sha256"] = sha(out)
            cue["bytes"] = out.stat().st_size
            if cue["bytes"] >= 110000:
                raise ValueError(f"{name} exceeds the decoder limit")
            print(name, cue["seconds"], cue["bytes"])
            outputs.append(out)
            preview.extend(pcm)
            preview.extend(bytes(2 * round(RATE * gap)))
        if sum(p.stat().st_size for p in outputs) > 188380:
            raise ValueError("Voice bank exceeds the original download budget")
        for p in outputs:
            (ASSETS / p.name).write_bytes(p.read_bytes())
    encode(preview, PUBLIC / "review/west-reach/voice.mp3", "-b:a", "96k")
    RECIPE.write_text(json.dumps(bank, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True)
    record = commands.add_parser("render")
    record.add_argument("export", type=Path)
    record.add_argument("takes", type=Path)
    record.set_defaults(run=render)
    cut = commands.add_parser("edit")
    cut.add_argument("takes", type=Path)
    cut.set_defaults(run=edit)
    args = vars(parser.parse_args())
    args.pop("run")(json.loads(RECIPE.read_text()), **args)
