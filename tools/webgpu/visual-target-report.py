"""Package unretouched native captures and a phone-friendly comparison review.

This only lays out screenshots; it never grades, sharpens or generates scenery.
Usage: python3 tools/webgpu/visual-target-report.py BEFORE AFTER OUTPUT [REVIEW.md]
"""
import json
import math
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

before, after, output = map(Path, sys.argv[1:4])
review_name = sys.argv[4] if len(sys.argv) > 4 else "VISUAL-TARGET-REVIEW.md"
output.mkdir(parents=True, exist_ok=True)
a, b = [json.loads((p / "capture.json").read_text()) for p in (before, after)]
assert not a["errors"] and not b["errors"], "Native capture has application/GPU errors"
assert a.get("passed") and a.get("sourceUnchanged"), "Baseline must complete against frozen source"
assert b.get("passed") and b.get("sourceUnchanged"), "Candidate must complete against frozen source"
assert a["viewport"] == b["viewport"], "Comparison resolution differs"
assert a["atlas"]["manifestSha256"] == b["atlas"]["manifestSha256"], "World changed"
baseline = {s["requested"]["name"]: s for s in a["shots"]}
font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
font = ImageFont.truetype(font_path, 27) if Path(font_path).exists() else ImageFont.load_default()
rows, panels, pairs = [], [], []
for current in b["shots"]:
    name = current["requested"]["name"]
    previous = baseline[name]
    assert previous["requested"] == current["requested"], name + ": different requested pose"
    # Separate runs settle the same Jolt pose with micrometre-scale rounding.
    # Refuse meaningful framing drift and record the residual, never hide it.
    ca, cb = previous["camera"], current["camera"]
    pose_error = math.dist(ca["position"], cb["position"])
    qa, qb = ca["quaternion"], cb["quaternion"]
    cosine = abs(sum(x*y for x, y in zip(qa, qb))) / math.sqrt(sum(x*x for x in qa)*sum(y*y for y in qb))
    angle_error = 2*math.acos(min(1, cosine))
    assert ca["fov"] == cb["fov"] and pose_error < .0001 and angle_error < .00001, name + ": camera changed"
    for field in ("wetness", "snowBlend", "solarElapsed", "fogDensity", "wind", "cloudCover"):
        assert previous["weather"][field] == current["weather"][field], name + ": climate changed"
    images = []
    for label, root, shot in (("before", before, previous), ("after", after, current)):
        source = root / shot["file"]
        dest = output / f"{name}-{label}.png"
        shutil.copyfile(source, dest)
        images.append(Image.open(dest).convert("RGB"))
    width, height = images[0].size
    assert images[1].size == (width, height)
    sheet = Image.new("RGB", (width * 2, height + 62), (17, 21, 25))
    sheet.paste(images[0], (0, 62)); sheet.paste(images[1], (width, 62))
    draw = ImageDraw.Draw(sheet)
    draw.text((22, 15), "BEFORE · actual gameplay", font=font, fill=(230, 233, 236))
    draw.text((width + 22, 15), "AFTER · actual gameplay", font=font, fill=(230, 233, 236))
    sheet.save(output / f"{name}-comparison.jpg", quality=94, subsampling=0)
    title = {"coast-chase": "Coastal arrival · chase camera", "grove-cockpit": "Woodland · cockpit camera",
             "forest-highway": "Town receiving road · chase camera", "coast-night": "Coastal arrival · night",
             "headlamps-night": "Headlamps · native orbit camera at night"}.get(name, name.replace("-", " ").title())
    panels.append(f'''<section><h2>{title}</h2><div class="compare">
      <img src="{name}-after.png" alt="Actual candidate gameplay">
      <img class="before" src="{name}-before.png" alt="Actual baseline gameplay">
      <span class="left">Before</span><span class="right">After</span><div class="line"></div></div>
      <label>Compare before and after <input type="range" min="0" max="100" value="50" aria-label="{title} comparison"></label>
      <p><a href="{name}-before.png">Full before</a> · <a href="{name}-after.png">Full after</a></p></section>''')
    rows.append(f"### {title}\n\n![Actual before and after]({name}-comparison.jpg)\n\n[Full before]({name}-before.png) · [Full after]({name}-after.png)\n")
    def populations(s):
        r = s["resources"]
        return {"grass": r["understory"]["groundDetail"], "vegetation": r["vegetation"], "memory": s["memory"], "render": s["render"]}
    pairs.append({"name": name, "camera": current["camera"], "beforeCamera": previous["camera"],
                  "cameraErrorMetres": pose_error, "cameraErrorRadians": angle_error, "requested": current["requested"],
                  "beforeEvidenceOrigin": previous.get("evidenceOrigin", {"kind": "Baseline capture", "sourceCommit": a["sourceCommit"]}),
                  "afterEvidenceOrigin": current.get("evidenceOrigin", {"kind": "Candidate capture", "sourceCommit": b["sourceCommit"]}),
                  "before": populations(previous), "after": populations(current)})
metadata = {"kind": "Actual native gameplay stills, matched QA placements; not completed drives",
            "baselineCommit": a["sourceCommit"], "candidateBaseCommit": b["sourceCommit"],
            "beforeSourceHash": a["sourceContentSha256"], "afterSourceHash": b["sourceContentSha256"],
            "viewport": b["viewport"], "softwareRenderer": b["softwareRenderer"],
            "atlas": b["atlas"], "pairs": pairs,
            "baselineRunLimitation": a.get("failure"), "baselineSources": a.get("assembledFrom"),
            "candidateSources": b.get("assembledFrom"), "candidatePassed": b["passed"]}
(output / "comparison.json").write_text(json.dumps(metadata, indent=2) + "\n")
baseline_note = "The baseline combines a fresh headlamp view with the last approved captures, verified to have the identical runtime source hash. Each frame's origin is recorded.\n\n" if a.get("assembledFrom") else ""
(output / "README.md").write_text("# Native visual comparison\n\nActual WebGPU gameplay, matched native cameras and identical weather/resolution. Micrometre-scale camera rounding is recorded in the metadata. No image retouching. These are stationary QA placements on a software adapter, not completed drives or hardware FPS evidence.\n\n" + baseline_note + "\n".join(rows) + f"\n[Evidence metadata](comparison.json) · [Implementation and limitations](../../{review_name})\n")
(output / "index.html").write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everwild — native visual review</title>
<style>body{margin:0;background:#111519;color:#e6e9eb;font:16px/1.55 system-ui}main{max-width:1280px;margin:auto;padding:24px}h1{font-size:26px}h2{font-size:20px}p{color:#aebbc3}a{color:#c4d8e7}section{margin:36px 0}.compare{position:relative;--split:50%;overflow:hidden;border-radius:5px}.compare img{display:block;width:100%;height:auto}.before{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}.line{position:absolute;top:0;bottom:0;left:var(--split);width:2px;background:#fff8}.left,.right{position:absolute;top:12px;padding:4px 9px;background:#101418c9;font-size:13px}.left{left:12px}.right{right:12px}label{display:block;margin-top:14px}input{display:block;width:100%;margin-top:8px;accent-color:#b9c9d3}</style>
<main><h1>Everwild · actual gameplay comparison</h1><p>Matched native cameras, weather and resolution. No retouching. Software WebGPU captures; these stills do not establish driving performance or completion of the visual target.</p>''' + "".join(panels) + '''<p><a href="comparison.json">Capture metadata</a></p></main><script>document.querySelectorAll('input').forEach(i=>i.addEventListener('input',()=>i.closest('section').querySelector('.compare').style.setProperty('--split',i.value+'%')))</script></html>''')
print(json.dumps({"pairs": len(pairs), "output": str(output), "matched": True}))
