"""Render V6 locally using the verified Pocket TTS setup from generate.py.

python3 tools/narrative/voice/v6.py PATH_TO_PINNED_CHECKOUT [cue ...]
Use the original mono synthetic actors. Only the encoded lines ship.
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import generate as g
import numpy as np

# Keep the original performances wherever an entire take still fits.
KEPT = dict(opening02="A02", opening03="A03", opening06="A06", opening08="A08", opening09="A08",
            opening10="A09", opening11="A10", opening12="A11",
            opening13="A12", opening15="A13", photographer04="B07",
            photographer05="B08a", photographer06="B08b",
            photographer09="B09b", photographer10="B10", photographer11="B11")
ACTOR = dict(Man="Researcher", Woman="Mere", June="Mere",
             Driver="Driver", Photographer="West", Stranger="West")
OUT = g.ROOT / "public/audio/story-v6"


def build(repo, selected):
    g.verify(repo/"pocket_tts_onnx.py", g.BANK["runtimeSHA256"])
    for filename, digest in g.BANK["modelSHA256"].items():
        g.verify(repo/"onnx/english_2026-04"/filename, digest)
    sys.path.insert(0, str(repo))
    from pocket_tts_onnx import PocketTTSOnnx

    class Voice(PocketTTSOnnx):
        def _make_session_options(self):
            opts = g.ort.SessionOptions()
            opts.intra_op_num_threads = opts.inter_op_num_threads = 1
            return opts
    voice = Voice(models_dir=str(repo/"onnx"), language="english_2026-04",
                  precision="fp32", device="cpu", lsd_steps=3)
    lines = g.json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        'import {LINES} from "./src/narrative/v6-lines.js";console.log(JSON.stringify(Object.values(LINES)))'],
        cwd=g.ROOT))
    OUT.mkdir(parents=True, exist_ok=True)
    refs = {name: str(g.reference(name)) for name in set(ACTOR.values())}
    for i, line in enumerate(lines):
        cue, actor, duration = line["id"], line["speaker"], line["seconds"]
        if selected and cue not in selected:
            continue
        # Within the written pauses, fold a quiet double exhalation into
        # the same file. No additional spoken words or requests at playback.
        response = {"photographer05": (.80, 491, "Hah hah.", 1.91),
                    "reveal19": (1.05, 493, "Ha, ha...", 1.05)}.get(cue)
        if response:
            duration -= response[0]
        src = g.OUT / (cue+".wav")
        if cue in KEPT:
            src = g.ROOT/"public/audio/narrative"/(KEPT[cue]+".mp3")
            if cue in ("opening08","opening09"):
                samples, rate = g.sf.read(src)
                split = round(.60*rate)
                part = samples[:split] if cue=="opening08" else samples[split:]
                src = g.OUT / (cue+".wav")
                g.sf.write(src, part, rate)
            length = len(g.sf.read(src)[0])/g.sf.info(src).samplerate
        else:
            for take in range(4):
                np.random.seed(1708 + i + 401*take)
                voice.temperature = .76 if actor in ("Woman", "June") else .71
                samples = voice.generate(line["text"], refs[ACTOR[actor]], frames_after_eos=4)
                active = np.flatnonzero(np.abs(samples) > .007)
                if not len(active):
                    continue
                samples = samples[max(0, active[0]-1152):active[-1]+2640]
                length = len(samples)/24000
                if .33 < length <= duration*1.08:
                    break
            g.sf.write(src, samples, 24000)
        pitch = .938 if actor == "Stranger" else 1.
        pace = max(.95, length / (duration-.085) / pitch)
        filters = (f"aresample=24000,asetrate={round(24000*pitch)},aresample=24000,"
                   f"atempo={pace},highpass=f=70,loudnorm=I=-19:TP=-2:LRA=9")
        args = ["-af",filters]
        if response:
            _, seed, utterance, start = response
            voice.temperature = .83
            np.random.seed(seed)
            reaction = voice.generate(utterance, refs[ACTOR[actor]], frames_after_eos=4)
            path = g.OUT/(cue+"-aside.wav")
            g.sf.write(path, reaction, 24000)
            graph = (f"[0:a]{filters},aresample=24000[spoken];"
                     f"[1:a]highpass=f=120,volume=4dB,adelay={round(start*1000)}:all=1[chuckle];"
                     "[spoken][chuckle]amix=inputs=2:normalize=0")
            args = ["-i",str(path),"-filter_complex",graph]
        subprocess.run(["ffmpeg","-nostdin","-y","-loglevel","error","-i",str(src),
                        *args,"-ac","1","-ar","24000","-b:a","72k",
                        str(OUT/(cue+".mp3"))], check=True)
        print(cue, round(length,2), round(pace,2), flush=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        g.OUT = Path(folder)
        build(Path(sys.argv[1]).resolve(), sys.argv[2:])
