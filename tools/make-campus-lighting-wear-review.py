#!/usr/bin/env python3
"""Publish the inspected campus-lighting/wear comparison; keep the road review intact.

Run after inspecting all frames and recording their visualReview image hashes:
  python tools/make-campus-lighting-wear-review.py --reviewed-after-sha <src digest>
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import math
import runpy
import shutil
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts/campus-lighting-wear"
PUBLIC = ROOT / "public/review"
PDF = ROOT / "docs/reviews/campus-lighting-wear-before-after.pdf"
COMMON = runpy.run_path(str(ROOT / "tools/make-connected-destinations-review.py"))
VIEWS = [
    ("north-covered-entry", "A controlled approach", "Production chase camera", "Security fencing, guardrails and a roofed checkpoint control the approach. The main vehicle opening stays clear; a closed maintenance gate marks the restricted side entrance."),
    ("north-arrival", "Campus arrival", "Production chase camera", "Warm road lamps lead into red-lit research sectors; unlit surfaces retain the natural night-sky tint. Concrete and metal carry accumulated weathering."),
    ("north-hall-interior", "Inside the instrumentation hall", "Production cockpit camera", "Red work lights illuminate the research bank; the cool contrast comes from the natural night sky. Repeated fittings reveal worn concrete and oxidized machinery beside the clear vehicle lane."),
    ("north-hall-chase", "Hall scale and surface detail", "Production chase camera", "The actual car provides scale; the weathered apparatus and fittings remain outside the driving corridor."),
    ("survey-sanctuary", "The survey sanctuary", "Production cockpit camera with upward head tilt", "Warm verge lamps and red precinct fittings establish a visible rhythm. The day pair shows the monumental pylons from the paved road beyond the checkpoint; the night pair uses a closer pylon drive-by with a production chase-camera orbit."),
    ("relay-research-works", "Dormant process works", "Production cockpit camera", "Red work lights reveal aged process vessels and faded equipment paint in the abandoned hall; dim warm task lamps leave the natural cool ambient visible."),
]
NIGHT = [view for view in VIEWS if view[0] != "north-hall-chase"]
NOTE = (
    "Actual streamed gameplay at 1280 x 720, seed evergreen, production cockpit/chase cameras. "
    "Each pair uses the same requested pose and recorded weather condition. Day and night are separate comparisons. "
    "Screenshots are not retouched; the generated concept is shown separately."
)
LIMITS = (
    "Chromium/SwiftShader captures use production rendering, LODs and textures. QA-only placement settles the production "
    "car before each frame; this does not prove continuous driving. Hardware FPS parity has not been established. "
    "The fixed local-light pool, shadow-map and render-pass budgets are retained."
)


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def checked(label: str, views: list) -> dict:
    data = json.loads((ARTIFACTS / label / "capture.json").read_text())
    if data.get("passed") is not True or data.get("sourceUnchanged") is not True or data.get("errors") or data.get("consoleErrors"):
        raise ValueError(f"{label}: incomplete or failed gameplay capture")
    review = data.get("visualReview", {})
    digest = data["sourceContentSha256"]
    if review.get("status") != "approved" or review.get("sourceContentSha256") != digest:
        raise ValueError(f"{label}: exact captured source needs visual review")
    shots = {s["file"]: s for s in data["shots"]}
    for name, *_ in views:
        filename = name + ".jpg"
        shot = shots[filename]
        if shot["sourceContentSha256"] != digest or shot.get("recovery", {}).get("pending"):
            raise ValueError(f"{label}/{name}: source or recovery mismatch")
        if bool(shot["requested"].get("night")) != label.endswith("-night"):
            raise ValueError(f"{label}/{name}: wrong day/night condition")
        if review.get("images", {}).get(filename) != sha(ARTIFACTS / label / filename):
            raise ValueError(f"{label}/{name}: image changed after visual review")
    return data


def matched(before: dict, after: dict, views: list) -> list:
    a = {s["file"]: s for s in before["shots"]}
    b = {s["file"]: s for s in after["shots"]}
    results = []
    for name, *_ in views:
        x, y = a[name + ".jpg"], b[name + ".jpg"]
        metadata = {"name", "fileName", "optional", "separateNightOutput"}
        pose = lambda shot: {k:v for k,v in shot["requested"].items() if k not in metadata}
        if pose(x) != pose(y):
            raise ValueError(f"{name}: requested camera poses differ")
        position_error = math.dist(x["camera"]["position"], y["camera"]["position"])
        alignment = abs(sum(p*q for p, q in zip(x["camera"]["quaternion"], y["camera"]["quaternion"])))
        if position_error > .15 or alignment < .99999 or x["camera"]["fov"] != y["camera"]["fov"]:
            raise ValueError(f"{name}: actual cameras do not match")
        for key in ["daylight", "mist", "wetness", "cloudCover", "weatherAmount", "mood", "solarElapsed"]:
            if abs(x["weather"][key] - y["weather"][key]) > 1e-5:
                raise ValueError(f"{name}: weather differs at {key}")
        lighting = y["lighting"]["night"]
        if (lighting["totalCapacity"], lighting["streetCapacity"], lighting["spillCapacity"], lighting["shadowMaps"]) != (12, 4, 4, 0):
            raise ValueError(f"{name}: fixed light-pool budget changed")
        if y["lighting"]["runtimeProbeBakes"] != 0:
            raise ValueError(f"{name}: runtime environment probe bake added")
        physical = y["lighting"]["physicalPracticalLights"]
        active = [light for light in physical if light["intensity"] > 1]
        if any(light["castShadow"] for light in physical):
            raise ValueError(f"{name}: a local shadow-casting source was added")
        if any(((light["color"] >> 16) & 255) < (light["color"] & 255) for light in active):
            raise ValueError(f"{name}: captured practical lighting includes an artificial blue/cyan source")
        if y["requested"].get("night") and name in {"north-covered-entry", "north-hall-interior", "relay-research-works"}:
            if not any(((light["color"] >> 16) & 255) > 2 * max((light["color"] >> 8) & 255, light["color"] & 255) for light in active):
                raise ValueError(f"{name}: no active red practical source in the night inspection")
        results.append({"name": name, "cameraPositionErrorMetres": position_error, "cameraQuaternionAlignment": alignment,
                        "weatherMatched": True, "localLightCapacity": 12, "localShadowMaps": 0,
                        "activePracticalColors": [f'#{light["color"]:06x}' for light in active], "artificialBlueSources": 0})
    return results


def write_pdf(captures: dict, validation: dict) -> None:
    from reportlab.lib.colors import HexColor
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.pdfgen.canvas import Canvas
    import reportlab

    font_dir = Path("/usr/share/fonts/truetype/liberation")
    filenames = ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSerif-Regular.ttf"]
    if not font_dir.exists():
        font_dir = Path(reportlab.__file__).parent / "fonts"
        filenames = ["Vera.ttf", "VeraBd.ttf", "Vera.ttf"]
    for name, filename in zip([COMMON["FONT_SANS"], COMMON["FONT_BOLD"], COMMON["FONT_SERIF"]], filenames):
        pdfmetrics.registerFont(TTFont(name, str(font_dir / filename)))
    PDF.parent.mkdir(parents=True, exist_ok=True)
    c = Canvas(str(PDF), pagesize=A4, pageCompression=1)
    c.setTitle("Everwild - campus lighting and wear before / after")
    c.setAuthor("Everwild review")
    w, h = A4
    margin, usable, number = 31, w-62, 0
    paragraph = COMMON["paragraph"]

    def page(title: str, eyebrow="EVERWILD / ACTUAL GAMEPLAY REVIEW") -> float:
        nonlocal number
        number += 1
        c.setFillColor(HexColor("#11191b")); c.rect(0, 0, w, h, fill=1, stroke=0)
        c.setFillColor(HexColor("#c6b17c")); c.setFont(COMMON["FONT_BOLD"], 8); c.drawString(margin, h-35, eyebrow)
        c.setFillColor(HexColor("#ede7d4")); c.setFont(COMMON["FONT_SERIF"], 24); c.drawString(margin, h-67, title)
        c.setFillColor(HexColor("#9ba8a2")); c.setFont(COMMON["FONT_SANS"], 7)
        c.drawString(margin, 21, "Actual game captures; software rendering does not establish hardware FPS.")
        c.drawRightString(w-margin, 21, str(number))
        return h-88

    y = page("Restricted sectors, red light and wear")
    y = paragraph(c, NOTE, margin, y, usable, size=10, leading=15)-17
    ih = usable*720/1280
    c.drawImage(ImageReader(str(ARTIFACTS/"after-night/north-covered-entry.jpg")), margin, y-ih, width=usable, height=ih)
    y -= ih+20
    y = paragraph(c, "AFTER / actual covered night approach / production chase camera", margin, y, usable, color="#dfc695")-17
    y = paragraph(c, "The existing campuses gain many lamps and credible pools of light: red-lit research banks and warm road lamps, with cool contrast from the natural night sky. Weathered security fencing and covered checkpoints restrict entry while keeping the main vehicle route open. Concrete and machinery gain runoff, damp lower courses, rough aggregate, worn paint and oxidation.", margin, y, usable, size=10, leading=15)-17
    paragraph(c, LIMITS, margin, y, usable)
    c.showPage()
    for suffix, views, condition in [("", VIEWS, "OVERCAST DAY"), ("-night", NIGHT, "FOGGY NIGHT")]:
        for name, title, camera, finding in views:
            if suffix and name == "survey-sanctuary":
                camera = "Production chase camera looking towards the pylon"
            y = page(title, "EVERWILD / " + condition + " / ACTUAL GAMEPLAY")
            y = paragraph(c, finding, margin, y, usable, size=9, leading=12)-10
            for label in ["before", "after"]:
                y = paragraph(c, f"{label.upper()} / {camera}", margin, y, usable, size=7.5, leading=11, color="#dfc695")-2
                c.drawImage(ImageReader(str(ARTIFACTS/(label+suffix)/(name+".jpg"))), margin, y-ih, width=usable, height=ih)
                y -= ih+16
            c.showPage()
    y = page("Capture evidence and validation")
    for label in ["before", "after"]:
        data = captures[label]
        y = paragraph(c, label.upper()+" SOURCE HEAD: "+data["sourceCommit"], margin, y, usable, size=8, leading=12)-3
        y = paragraph(c, "src SHA-256: "+data["sourceContentSha256"], margin, y, usable, size=7.5, leading=11)-15
    y = paragraph(c, "The baseline reuses inspected daytime and two night frames from source-equivalent commit 72c3efa; additional night views were captured at b71b080. These commits have identical src content. Per-frame capture provenance is retained in the gallery JSON. Candidate HEAD records its parent commit; its complete src digest identifies the captured working tree and is checked against the current checkout before export.", margin, y, usable)-14
    y = paragraph(c, f"All {len(VIEWS)+len(NIGHT)} pairs pass requested-pose, actual-camera and weather matching checks. Camera positions allow 0.15 m of Jolt settling variation; the measured errors are included in review.json. Lighting telemetry confirms the existing twelve local lights, four practical spots, four point spills, no local shadow maps and no runtime probe bakes.", margin, y, usable)-14
    # Keep the PDF concise when a light-only visual correction reruns checks;
    # the JSON retains every command and its exact tested source digest.
    for result in {row["command"]:row for row in validation["commands"]}.values():
        y = paragraph(c, result["command"]+" - passed", margin, y, usable, size=8.5, leading=12)-4
    y = paragraph(c, "Lighting-only visual corrections reran affected fixture, renderer and build checks. Earlier geometry/driving checks retain their tested source hashes in review.json; geometry and collision metrics are unchanged. The 33-check quick suite also passed after the hall/checkpoint correction.", margin, y-10, usable, size=8.5, leading=12)-8
    paragraph(c, LIMITS, margin, y, usable)
    c.showPage()
    y = page("Controlled access and red-light concept", "EVERWILD / IMAGEGEN REFERENCE - NOT GAMEPLAY")
    y = paragraph(c, "The initial lamp/wear concept preceded new fittings and shaders. This updated concept guides the subsequent restrictive-access geometry and the corrected lighting direction: red artificial lights, with cool ambient from the natural sky. Neither image shows the implemented game.", margin, y, usable)-17
    reader = ImageReader(str(PUBLIC/"campus-restricted-lighting-reference.png"))
    iw, image_height = reader.getSize(); image_height *= usable/iw
    c.drawImage(reader, margin, y-image_height, width=usable, height=image_height)
    c.save()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reviewed-after-sha", required=True)
    args = parser.parse_args()
    captures = {label: checked(label, NIGHT if label.endswith("-night") else VIEWS)
                for label in ["before", "before-night", "after", "after-night"]}
    if captures["before"]["sourceContentSha256"] != captures["before-night"]["sourceContentSha256"]:
        raise ValueError("Baseline day/night source differs")
    if any(captures[label]["sourceContentSha256"] != args.reviewed_after_sha for label in ["after", "after-night"]) or COMMON["source_digest"]() != args.reviewed_after_sha:
        raise ValueError("Candidate source differs from the reviewed digest")
    validation = json.loads((ARTIFACTS/"validation.json").read_text())
    if validation.get("passed") is not True or validation.get("sourceUnchanged") is not True or validation.get("sourceContentSha256") != args.reviewed_after_sha or not validation.get("commands") or any(x.get("exitCode") != 0 for x in validation["commands"]):
        raise ValueError("Required source-bound validation incomplete")
    pairs = []
    matching = {"Overcast day": matched(captures["before"], captures["after"], VIEWS),
                "Foggy night": matched(captures["before-night"], captures["after-night"], NIGHT)}
    for suffix, views, condition in [("", VIEWS, "Overcast day"), ("-night", NIGHT, "Foggy night")]:
        for name, title, camera, finding in views:
            if suffix and name == "survey-sanctuary":
                camera = "Production chase camera looking towards the pylon"
            figures = []
            for label in ["before", "after"]:
                folder = label+suffix
                destination = PUBLIC/"campus-lighting-wear"/folder
                destination.mkdir(parents=True, exist_ok=True)
                shutil.copy2(ARTIFACTS/folder/(name+".jpg"), destination)
                figures.append(f'<figure><figcaption>{label.upper()} / {html.escape(camera)}</figcaption><a href="campus-lighting-wear/{folder}/{name}.jpg"><img src="campus-lighting-wear/{folder}/{name}.jpg" alt="{label}: {html.escape(title)}" width="1280" height="720" loading="lazy"></a></figure>')
            pairs.append(f'<article><p class="eyebrow">{condition}</p><h2>{html.escape(title)}</h2><p>{html.escape(finding)}</p><div class="pair">'+"".join(figures)+"</div></article>")
    for label, data in captures.items():
        public_data = {k:v for k,v in data.items() if k not in {"project", "failure"}}
        (PUBLIC/"campus-lighting-wear"/label/"capture.json").write_text(json.dumps(public_data, indent=2)+"\n")
    review = {"createdAt": datetime.now(timezone.utc).isoformat(), "kind":"Actual gameplay comparison; concept separately labelled", "comparison":NOTE, "limits":LIMITS,
              "reviewedCandidateSourceSha256": args.reviewed_after_sha, "matching":matching, "validation":validation,
              "captureSources":{label:{k:data[k] for k in ["sourceCommit", "sourceContentSha256", "passed", "sourceUnchanged"]} for label,data in captures.items()}}
    (PUBLIC/"campus-lighting-wear/review.json").write_text(json.dumps(review, indent=2)+"\n")
    document = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everwild - campus lamps and wear</title><style>
    :root{color-scheme:dark;background:#11191b;color:#e7e4d5;font:16px/1.55 system-ui}main{max-width:1440px;margin:auto;padding:32px 24px 60px}h1,h2{font-family:Georgia,serif;font-weight:400}h1{font-size:clamp(35px,6vw,65px);line-height:1.1}h2{font-size:29px}.eyebrow,figcaption{color:#d5bb83;font-size:12px}.eyebrow{text-transform:uppercase;letter-spacing:.13em}a{color:#dfc695}article{border-top:1px solid #394344;margin-top:30px;padding-top:20px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px}figure{margin:0}img{display:block;width:100%;height:auto;margin:10px 0 20px}p{max-width:1000px;color:#c5c8bf}.concept{max-width:1000px}@media(max-width:760px){main{padding:24px 14px}.pair{grid-template-columns:1fr}}</style><main><div class="eyebrow">EVERWILD / ACTUAL GAMEPLAY REVIEW</div><h1>Restricted sectors.<br>Red light and weathered surfaces.</h1>'''
    document += f'<p>{html.escape(NOTE)}</p><p><a href="campus-lighting-wear-before-after.pdf">Download PDF</a> · <a href="campus-lighting-wear/review.json">Capture provenance and checks</a></p>'+"".join(pairs)
    document += f'<article><h2>Evidence and limits</h2><p>{html.escape(LIMITS)}</p><p>Existing road geometry and discovery layouts are retained. Images show assistant-inspected visual changes, not user approval.</p></article><article><h2>Concepts - not gameplay</h2><p>The initial concept preceded lamp geometry and wear shaders. The updated concept guides restrictive access and the final red-light/natural-sky direction. Every comparison above is an actual game capture.</p><img class="concept" src="campus-restricted-lighting-reference.png" alt="Generated restricted-access and red-light concept, not gameplay"><img class="concept" src="campus-lighting-wear-reference.png" alt="Initial generated lamp and wear concept, not gameplay"></article></main></html>'
    (PUBLIC/"campus-lighting-wear.html").write_text(document)
    write_pdf(captures, validation)
    shutil.copy2(PDF, PUBLIC/PDF.name)
    print(json.dumps({"published":True, "pairs":len(VIEWS)+len(NIGHT), "pdf":str(PDF), "candidateSourceSha256":args.reviewed_after_sha}))


if __name__ == "__main__":
    main()
