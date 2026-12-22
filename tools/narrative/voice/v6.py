"""Render V6 locally using the verified Pocket TTS setup from generate.py.

python3 tools/narrative/voice/v6.py PATH_TO_PINNED_CHECKOUT [cue ...]
Use the original mono synthetic actors. Only the encoded lines ship.
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import generate as g
import numpy as np

# Keep the original performances wherever an entire take still fits.
KEPT = dict(opening02="A02", opening03="A03", opening06="A06", opening10="A09",
            opening11="A10", opening12="A11", opening13="A12", photographer04="B07",
            photographer06="B08b", photographer09="B09b", photographer10="B10", photographer11="B11")

# Selected reads. The number selects a seed and temperature. Alternate
# punctuation is a performance direction only. Paired lines share one take.
READS = {
    "opening05": (2,), "opening07": (0,), "opening08": (1,),
    "opening09": (1, "Well, almost white!"),
    "opening15": (1, "I think I'd recognise it, if I saw it."),
    "window03": (1, "I used to wind the window down..."),
    "window04": (0, "You could hear the sea... before you could see it."),
    "familiarity03": (0, "Yes!"), "familiarity04": (1, "Exactly like that..."),
    "photographer05": (5, "My wife hated it!"),
    "photographer12": (1, "Sorry... couldn't resist!"),
    "stranger01": (2,), "stranger03": (1,), "stranger05": (0, "Yeah..."),
    "stranger06": (0,), "stranger07": (1,), "stranger09": (1,), "stranger10": (1,),
    "stranger11": (0, "There must be hundreds of versions of you, walking around inside other people’s heads."),
    "stranger13": (0, "What happens to all those people... when the last person remembers them for the last time?"),
    "stranger14": (2,), "stranger16": (1,), "stranger17": (2, "There!"),
    "stranger18": (1,), "stranger19": (0,),
    "road02": (0, "No?"), "stop03": (0, "No!"), "stop04": (1,),
    "meridian01": (2,), "meridian05": (1, "No."),
    "destination09": (0, "I remember being... very happy."),
    "reveal01": (0,), "reveal03": (2,), "reveal11": (1, "Oh.."), "reveal12": (2,),
    "reveal14": (0, "Yes?"), "reveal16": (1, "That wasn't me!"),
    "reveal19": (3, "Oh! Heh... that's his voice!"),
    "loss04": (0, "There was... someone with me."), "loss05": (0, "I can't remember... who."),
    "loss06": (0, "June?"), "loss07": (2, "June, can you HEAR me?")
}
PAIR = {"photographer13": "photographer12", "reveal20": "reveal19"}
ACTOR = dict(Man="Researcher", Woman="Mere", June="Mere",
             Driver="Driver", Photographer="West", Stranger="Stranger")
OUT = g.ROOT / "public/audio/story-v6"


def directed(voice, lines, refs, cue, duration):
    key = PAIR.get(cue, cue)
    index = next(i for i, line in enumerate(lines) if line["id"] == key)
    line = lines[index]
    take, *prompt = READS[key]
    cache = Path(os.environ.get("V6_TAKES", g.OUT)) / f"{key}-{take}.wav"
    if not cache.exists():
        np.random.seed(6095 + index * 31 + take)
        voice.temperature = (.77, .87, .945)[take % 3]
        result = voice.generate(prompt[0] if prompt else line["text"],
                                refs[ACTOR[line["speaker"]]], frames_after_eos=5)
        g.sf.write(cache, result, 24000)
    samples, rate = g.sf.read(cache)
    assert rate == 24000
    # Preserve the breath across each paired edit. No spoken stage directions.
    def cut(a, b=None):
        return samples[round(rate*a):None if b is None else round(rate*b)]
    if cue == "opening09":
        samples = np.concatenate([cut(.285, 1.03), cut(1.24, 2.39)])
    elif cue == "photographer12":
        samples = cut(.41, 1.23)
    elif cue == "photographer13":
        samples = cut(1.64)
    elif cue == "photographer05":
        # Keep the laugh in his breath. The actor's reference has two
        # unvoiced catches between sentences, recorded at a lower level.
        west, _ = g.sf.read(refs["West"])
        def air(a, b, scale):
            breath = west[round(a*rate):round(b*rate)]
            return breath * np.hanning(len(breath))**.55 * scale
        samples = np.concatenate([cut(.405, 2.04), air(6.724, 6.990, 3.75),
                                  air(3.038, 3.375, 2.35)])
    elif cue == "reveal19":
        samples = np.concatenate([cut(.30, 1.52), cut(1.83, 2.68)*.075])
    elif cue == "reveal20":
        samples = cut(3.88)
    elif line["speaker"] != "Stranger":
        # Skip a conditioning impulse in the first model frame.
        samples = cut(.024)
        active = np.flatnonzero(np.abs(samples) > .007)
        samples = samples[max(0,active[0]-2400):active[-1]+3200]
    src = g.OUT / (cue + "-edit.wav")
    g.sf.write(src, samples, rate)
    # The new actor speaks more quickly. Give the quieter phrases space
    # to settle without pitch shifting or hard gating the end of a word.
    length = len(samples)/rate
    pace = max(.931 if line["speaker"] == "Stranger" else .993, length/(duration-.09))
    fade = .108 if key in ("meridian01", "meridian05", "reveal11") else .026
    filters = (f"highpass=f=70,atempo={pace},loudnorm=I=-19:TP=-2:LRA=9,"
               f"aresample=24000,afade=t=in:d=0.009,areverse,afade=t=in:d={fade},areverse")
    return src, length, pace, filters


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
    sessions = {}
    def performer(steps):
        if steps not in sessions:
            sessions[steps] = Voice(models_dir=str(repo/"onnx"), language="english_2026-04",
                                    precision="fp32", device="cpu", lsd_steps=steps)
        return sessions[steps]
    lines = g.json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        'import {LINES} from "./src/narrative/v6-lines.js";console.log(JSON.stringify(Object.values(LINES)))'],
        cwd=g.ROOT))
    OUT.mkdir(parents=True, exist_ok=True)
    refs = {name: str(g.reference(name)) for name in set(ACTOR.values())}
    if selected == ["--directed"]:
        selected = list(READS)+list(PAIR)
    for i, line in enumerate(lines):
        cue, actor, duration = line["id"], line["speaker"], line["seconds"]
        if selected and cue not in selected:
            continue
        src = g.OUT / (cue+".wav")
        is_read = cue in READS or cue in PAIR
        if is_read:
            path = Path(os.environ.get("V6_TAKES", g.OUT))
            name = PAIR.get(cue, cue)
            cached = (path / f"{name}-{READS[name][0]}.wav").is_file()
            src, length, pace, filters = directed(None if cached else performer(4), lines, refs, cue, duration)
        elif cue in KEPT:
            src = g.ROOT/"public/audio/narrative"/(KEPT[cue]+".mp3")
            length = len(g.sf.read(src)[0])/g.sf.info(src).samplerate
        else:
            voice = performer(3)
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
        if not is_read:
            pace = max(.95, length / (duration-.085))
            filters = (f"aresample=24000,atempo={pace},highpass=f=70,loudnorm=I=-19:TP=-2:LRA=9")
        subprocess.run(["ffmpeg","-nostdin","-y","-loglevel","error","-i",str(src),
                        "-af",filters,"-ac","1","-ar","24000","-b:a","72k",
                        str(OUT/(cue+".mp3"))], check=True)
        print(cue, round(length,2), round(pace,2), flush=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        g.OUT = Path(folder)
        build(Path(sys.argv[1]).resolve(), sys.argv[2:])
