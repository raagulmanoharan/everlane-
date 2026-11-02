#!/usr/bin/env python3
"""Publish source-bound, inspected gameplay comparisons for natural night-sky fill."""
from __future__ import annotations

import argparse
import importlib.util
import json
import shutil
from datetime import datetime, timezone
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts/night-sky-fill"
PUBLIC = ROOT / "public/review"
DESTINATION = PUBLIC / "night-sky-fill"
PDF = ROOT / "docs/reviews/night-sky-fill-before-after.pdf"
spec = importlib.util.spec_from_file_location("campus_review", ROOT / "tools/make-campus-lighting-wear-review.py")
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
helper.ARTIFACTS = ARTIFACTS
VIEWS = [
    ("north-covered-entry", "Faint blue light on the approach", "Production chase camera", "The natural night sky contributes more soft illumination to the road, fencing and distant buildings. The checkpoint's red lamps remain distinct."),
    ("highway-road-grit", "The unlit highway and sky", "QA road inspection at 1.1 m; production renderer and chase FOV", "The higher sky contribution keeps the surrounding terrain and horizon readable beyond the headlamps. The gritty road material and irregular wet reflections are unchanged."),
    ("north-red-sector", "Red instrumentation sector", "Production cockpit camera with upward head tilt", "Broad red illumination still defines the covered research bay. The lifted natural sky is visible beyond its opening without replacing the red interior light."),
    ("relay-red-sector", "Red process sector", "Production cockpit camera with upward head tilt", "The process vessels, worn surfaces and cabin retain the red atmosphere. Cool contrast outside comes from the sky, without blue practical lights."),
]
DAY = [("north-covered-entry", "Daylight control", "Production chase camera", "The additional sky fill fades completely with daylight. The original daytime illumination, road material and practical lighting remain unchanged.")]
CONDITIONS = [("-night", "Foggy night", VIEWS), ("", "Overcast day control", DAY)]
NOTE = "Five matched comparisons of actual streamed gameplay at 1280 x 720, seed evergreen: four foggy-night views and one daylight control. The highway closeup is a labelled QA inspection; all other views use production cockpit/chase cameras. Screenshot pixels are unchanged."
LIMITS = "The existing hemisphere light supplies the additional natural sky illumination. Exposure, red fixtures, the single startup reflection bake, all twelve local lights, shadow maps, textures and render passes retain their budgets. Chromium/SwiftShader captures do not establish hardware FPS parity or continuous-driving evidence."


def inspect_evidence(reviewed: str) -> tuple[dict, dict, dict]:
    captures = {label+suffix: helper.checked(label+suffix, views)
                for suffix, _, views in CONDITIONS for label in ["before", "after"]}
    if helper.COMMON["source_digest"]() != reviewed or any(captures[label]["sourceContentSha256"] != reviewed for label in ["after", "after-night"]):
        raise ValueError("Current source differs from the inspected candidate")
    if captures["before"]["sourceContentSha256"] != captures["before-night"]["sourceContentSha256"]:
        raise ValueError("Baseline source differs between day and night")
    matching = {condition: helper.matched(captures["before"+suffix], captures["after"+suffix], views)
                for suffix, condition, views in CONDITIONS}
    for suffix, _, views in CONDITIONS:
        before = {s["file"]: s for s in captures["before"+suffix]["shots"]}
        after = {s["file"]: s for s in captures["after"+suffix]["shots"]}
        for name, *_ in views:
            old, shot = before[name+".jpg"], after[name+".jpg"]
            if abs(old["lighting"]["intensity"]-shot["lighting"]["intensity"]) > 1e-8:
                raise ValueError(f"{name}: reflection probe energy changed")
            sky = shot["lighting"]["skyFill"]
            expected = 2 if name in {"north-red-sector", "relay-red-sector"} else 0
            if shot["lighting"]["night"]["areaFillActive"] != expected:
                raise ValueError(f"{name}: red-area activation changed")
            if suffix:
                r,g,b = ((sky["skyColor"]>>shift)&255 for shift in [16,8,0])
                if not (.45 < sky["hemisphereIntensity"] < .6 and b > g > r and sky["sunIntensity"] == 0):
                    raise ValueError(f"{name}: natural night-sky fill telemetry is invalid")
            elif shot["weather"]["daylight"] != 1:
                raise ValueError("The day control must reach the unchanged daylight endpoint")
    validation = json.loads((ARTIFACTS/"validation.json").read_text())
    if validation.get("passed") is not True or validation.get("sourceUnchanged") is not True or validation.get("sourceContentSha256") != reviewed or not validation.get("commands") or any(row["exitCode"] != 0 for row in validation["commands"]):
        raise ValueError("Source-bound validation is incomplete or failed")
    return captures, matching, validation


def write_pdf(captures: dict, validation: dict) -> None:
    from reportlab.lib.colors import HexColor
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.pdfgen.canvas import Canvas
    import reportlab

    font_dir = Path("/usr/share/fonts/truetype/liberation")
    files = ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSerif-Regular.ttf"]
    if not font_dir.exists():
        font_dir = Path(reportlab.__file__).parent/"fonts"; files = ["Vera.ttf", "VeraBd.ttf", "Vera.ttf"]
    common = helper.COMMON
    for name, filename in zip([common["FONT_SANS"], common["FONT_BOLD"], common["FONT_SERIF"]], files):
        pdfmetrics.registerFont(TTFont(name, str(font_dir/filename)))
    PDF.parent.mkdir(parents=True, exist_ok=True)
    c = Canvas(str(PDF), pagesize=A4, pageCompression=1)
    c.setTitle("Everwild - natural night-sky illumination before / after"); c.setAuthor("Everwild review")
    w,h = A4; margin,usable,number = 31,w-62,0; paragraph = common["paragraph"]; ih=usable*720/1280

    def page(title: str, eyebrow="EVERWILD / ACTUAL GAMEPLAY REVIEW") -> float:
        nonlocal number
        number += 1
        c.setFillColor(HexColor("#11191b")); c.rect(0,0,w,h,fill=1,stroke=0)
        c.setFillColor(HexColor("#c6b17c")); c.setFont(common["FONT_BOLD"],8); c.drawString(margin,h-35,eyebrow)
        c.setFillColor(HexColor("#ede7d4")); c.setFont(common["FONT_SERIF"],24); c.drawString(margin,h-67,title)
        c.setFillColor(HexColor("#9ba8a2")); c.setFont(common["FONT_SANS"],7)
        c.drawString(margin,21,"Actual gameplay; software rendering does not establish hardware FPS.")
        c.drawRightString(w-margin,21,str(number)); return h-88

    y=page("Faint light from the night sky")
    y=paragraph(c,NOTE,margin,y,usable,size=10,leading=15)-18
    c.drawImage(ImageReader(str(ARTIFACTS/"after-night/north-covered-entry.jpg")),margin,y-ih,width=usable,height=ih);y-=ih+20
    y=paragraph(c,"AFTER / actual night approach / production chase camera",margin,y,usable,color="#dfc695")-16
    y=paragraph(c,"The night sky and shared hemisphere illumination lift the unlit world with a restrained blue tone. The added ambient contribution fades out with daylight. Film exposure stays fixed, and the red research bays retain their deliberate local lighting.",margin,y,usable,size=10,leading=15)-16
    paragraph(c,LIMITS,margin,y,usable);c.showPage()
    for suffix,condition,views in CONDITIONS:
        for name,title,camera,finding in views:
            y=page(title,"EVERWILD / "+condition.upper()+" / ACTUAL GAMEPLAY")
            y=paragraph(c,finding,margin,y,usable,size=9,leading=12)-10
            for label in ["before","after"]:
                y=paragraph(c,f"{label.upper()} / {camera}",margin,y,usable,size=7.5,leading=11,color="#dfc695")-2
                c.drawImage(ImageReader(str(ARTIFACTS/(label+suffix)/(name+".jpg"))),margin,y-ih,width=usable,height=ih);y-=ih+16
            c.showPage()
    y=page("Capture evidence and validation")
    for label in ["before-night","after-night"]:
        data=captures[label]
        y=paragraph(c,label.upper()+" SOURCE HEAD: "+data["sourceCommit"],margin,y,usable,size=8,leading=12)-3
        y=paragraph(c,"src SHA-256: "+data["sourceContentSha256"],margin,y,usable,size=7.5,leading=11)-15
    y=paragraph(c,"The baseline is the game source committed at a107f0b. Reused, source-equivalent screenshots preserve their original capture provenance. Candidate HEAD records the parent commit of its working tree; the complete source digest identifies the code actually rendered. Per-image hashes bind the assistant's visual inspection to these exact screenshots, rather than representing user approval.",margin,y,usable)-14
    y=paragraph(c,"All five comparisons match requested poses, actual camera/FOV and recorded weather. Candidate telemetry records cool hemisphere illumination at night, zero night sun, unchanged reflection energy and the existing local-light pools. The baseline predates the added sky-light telemetry; its original metadata is preserved.",margin,y,usable)-14
    for row in {row["command"]:row for row in validation["commands"]}.values():
        y=paragraph(c,row["command"]+" - passed",margin,y,usable,size=8.5,leading=12)-4
    paragraph(c,LIMITS,margin,y-12,usable);c.save()


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--reviewed-after-sha",required=True);args=parser.parse_args()
    captures,matching,validation=inspect_evidence(args.reviewed_after_sha)
    articles=[]
    for suffix,condition,views in CONDITIONS:
        for name,title,camera,finding in views:
            figures=[]
            for label in ["before","after"]:
                folder=label+suffix;destination=DESTINATION/folder;destination.mkdir(parents=True,exist_ok=True)
                shutil.copy2(ARTIFACTS/folder/(name+".jpg"),destination)
                url=f"night-sky-fill/{folder}/{name}.jpg"
                figures.append(f'<figure><figcaption>{label.upper()} / {escape(camera)}</figcaption><a href="{url}"><img src="{url}" alt="{label}: {escape(title)}" loading="lazy" width="1280" height="720"></a></figure>')
            articles.append(f'<article><p class="eyebrow">{condition}</p><h2>{escape(title)}</h2><p>{escape(finding)}</p><div class="pair">'+"".join(figures)+"</div></article>")
    for label,data in captures.items():
        (DESTINATION/label/"capture.json").write_text(json.dumps({k:v for k,v in data.items() if k not in {"project","failure"}},indent=2)+"\n")
    review={"createdAt":datetime.now(timezone.utc).isoformat(),"kind":"Actual gameplay comparison","comparison":NOTE,"limits":LIMITS,"reviewedCandidateSourceSha256":args.reviewed_after_sha,"matching":matching,"validation":validation,"captureSources":{label:{k:data[k] for k in ["sourceCommit","sourceContentSha256","passed","sourceUnchanged"]} for label,data in captures.items()}}
    (DESTINATION/"review.json").write_text(json.dumps(review,indent=2)+"\n")
    document='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everwild - natural night-sky illumination</title><style>:root{color-scheme:dark;background:#11191b;color:#e7e4d5;font:16px/1.55 system-ui}main{max-width:1440px;margin:auto;padding:32px 24px 60px}h1,h2{font-family:Georgia,serif;font-weight:400}h1{font-size:clamp(35px,6vw,65px);line-height:1.1}h2{font-size:29px}.eyebrow,figcaption{color:#d5bb83;font-size:12px}.eyebrow{text-transform:uppercase;letter-spacing:.13em}a{color:#dfc695}article{border-top:1px solid #394344;margin-top:30px;padding-top:20px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px}figure{margin:0}img{display:block;width:100%;height:auto;margin:10px 0 20px}p{max-width:1000px;color:#c5c8bf}@media(max-width:760px){main{padding:24px 14px}.pair{grid-template-columns:1fr}}</style><main><div class="eyebrow">EVERWILD / ACTUAL GAMEPLAY REVIEW</div><h1>Faint light from the night sky.</h1>'''
    document+=f'<p>{escape(NOTE)}</p><p><a href="{PDF.name}">Download PDF</a> · <a href="night-sky-fill/review.json">Capture provenance and checks</a></p>'+"".join(articles)
    document+=f'<article><h2>Evidence and limits</h2><p>{escape(LIMITS)}</p></article></main></html>'
    (PUBLIC/"night-sky-fill.html").write_text(document);write_pdf(captures,validation);shutil.copy2(PDF,PUBLIC/PDF.name)
    print(json.dumps({"published":True,"pairs":5,"pdf":str(PDF),"candidateSourceSha256":args.reviewed_after_sha}))


if __name__ == "__main__":main()
