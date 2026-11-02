#!/usr/bin/env python3
"""Export inspected, source-bound gameplay comparisons for road grit and red bays."""
from __future__ import annotations

import argparse
import importlib.util
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts/road-grit-red-fill"
PUBLIC = ROOT / "public/review"
DESTINATION = PUBLIC / "road-grit-red-fill"
PDF = ROOT / "docs/reviews/road-grit-red-fill-before-after.pdf"
spec = importlib.util.spec_from_file_location("campus_review", ROOT / "tools/make-campus-lighting-wear-review.py")
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
helper.ARTIFACTS = ARTIFACTS
VIEWS = [
    ("north-covered-entry", "Wet-road reflections at the checkpoint", "Production chase camera", "The baseline already has asphalt texture. The candidate makes its wet coating follow the aggregate, with varied roughness and a thinner irregular water film that breaks up the reflected lamps."),
    ("highway-road-grit", "Aggregate and shallow wear", "QA road inspection at 1.1 m; production renderer and chase FOV", "This labelled close view inspects the actual road material, not a free-standing material sphere. Existing gravel/albedo samples provide grain and relief; the wet coat no longer uses a perfectly smooth normal."),
    ("north-red-sector", "The red instrumentation sector", "Production cockpit camera looking towards the apparatus", "A covered part of North Meridian receives broad red illumination from opposing panel assemblies. Walls, pavement, equipment and the car share the red atmosphere inside the local bay."),
    ("relay-red-sector", "The red process sector", "Production cockpit camera looking towards the apparatus", "Hollow Relay gains a second intentional red area. Other destinations retain their ordinary lighting; cool contrast comes from the natural night sky, without blue practical sources."),
]
NOTE = "Actual 1280 x 720 streamed gameplay, seed evergreen. Four overcast-day and four foggy-night comparison pairs use matching poses, cameras and recorded weather. The highway closeup alone is a labelled QA inspection; other views use ordinary cockpit/chase cameras. Screenshot pixels are unchanged."
LIMITS = "The two red areas reuse the existing frontage/bounce light slots as diffuse area proxies. All twelve local lights, shadow-map and rendering-pass budgets remain fixed. Road textures retain their existing counts, dimensions and shader fetch budgets. Chromium/SwiftShader captures do not establish hardware FPS parity."


def inspect_evidence(reviewed: str) -> tuple[dict, dict, dict]:
    captures = {label:helper.checked(label, VIEWS) for label in ["before", "after", "before-night", "after-night"]}
    if any(captures[label]["sourceContentSha256"] != reviewed for label in ["after", "after-night"]) or helper.COMMON["source_digest"]() != reviewed:
        raise ValueError("Current source differs from the reviewed candidate")
    if captures["before"]["sourceContentSha256"] != captures["before-night"]["sourceContentSha256"]:
        raise ValueError("Baseline source differs between day and night")
    matching = {condition:helper.matched(captures["before"+suffix], captures["after"+suffix], VIEWS)
                for suffix, condition in [("", "Overcast day"), ("-night", "Foggy night")]}
    for label in ["after", "after-night"]:
        for shot in captures[label]["shots"]:
            name = Path(shot["file"]).stem
            lighting = shot["lighting"]["night"]
            expected = 2 if name in {"north-red-sector", "relay-red-sector"} else 0
            if lighting["areaFillActive"] != expected:
                raise ValueError(f"{label}/{name}: area fill is missing or active outside its bays")
            if expected:
                fills = [light for light in shot["lighting"]["physicalPracticalLights"] if light["decay"] == 0 and light["intensity"] > .001]
                if len(fills) != 2 or any(((light["color"]>>16)&255) <= 8*max((light["color"]>>8)&255, light["color"]&255) for light in fills):
                    raise ValueError(f"{label}/{name}: the two reused area proxies must be actual deep-red diffuse sources")
    validation = json.loads((ARTIFACTS/"validation.json").read_text())
    if validation.get("passed") is not True or validation.get("sourceUnchanged") is not True or validation.get("sourceContentSha256") != reviewed or any(row["exitCode"] != 0 for row in validation["commands"]):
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
    c.setTitle("Everwild - gritty roads and red research bays")
    c.setAuthor("Everwild review")
    w,h = A4; margin, usable, number = 31,w-62,0; paragraph = common["paragraph"]

    def page(title: str, eyebrow="EVERWILD / ACTUAL GAMEPLAY REVIEW") -> float:
        nonlocal number
        number += 1
        c.setFillColor(HexColor("#11191b")); c.rect(0,0,w,h,fill=1,stroke=0)
        c.setFillColor(HexColor("#c6b17c")); c.setFont(common["FONT_BOLD"],8); c.drawString(margin,h-35,eyebrow)
        c.setFillColor(HexColor("#ede7d4")); c.setFont(common["FONT_SERIF"],24); c.drawString(margin,h-67,title)
        c.setFillColor(HexColor("#9ba8a2")); c.setFont(common["FONT_SANS"],7)
        c.drawString(margin,21,"Actual gameplay; software rendering does not establish hardware FPS.")
        c.drawRightString(w-margin,21,str(number)); return h-88

    ih = usable*720/1280
    y = page("Gritty roads and red research bays")
    y = paragraph(c, NOTE, margin,y,usable,size=10,leading=15)-17
    c.drawImage(ImageReader(str(ARTIFACTS/"after-night/north-red-sector.jpg")),margin,y-ih,width=usable,height=ih); y-=ih+20
    y = paragraph(c,"AFTER / actual North Meridian red bay / production cockpit",margin,y,usable,color="#dfc695")-15
    y = paragraph(c,"Road texture was already present in the baseline. This revision changes the reflected response as well as the underlying grain: aggregate normals, varied roughness and irregular shallow water interrupt the smooth wet film. Two covered research bays gain deliberate broad red illumination.",margin,y,usable,size=10,leading=15)-15
    paragraph(c,LIMITS,margin,y,usable);c.showPage()
    for suffix,condition in [("","OVERCAST DAY"),("-night","FOGGY NIGHT")]:
        for name,title,camera,finding in VIEWS:
            y=page(title,"EVERWILD / "+condition+" / ACTUAL GAMEPLAY")
            y=paragraph(c,finding,margin,y,usable,size=9,leading=12)-10
            for label in ["before","after"]:
                y=paragraph(c,f"{label.upper()} / {camera}",margin,y,usable,size=7.5,leading=11,color="#dfc695")-2
                c.drawImage(ImageReader(str(ARTIFACTS/(label+suffix)/(name+".jpg"))),margin,y-ih,width=usable,height=ih);y-=ih+16
            c.showPage()
    y=page("Capture evidence and validation")
    for label in ["before","after"]:
        data=captures[label]
        y=paragraph(c,label.upper()+" SOURCE HEAD: "+data["sourceCommit"],margin,y,usable,size=8,leading=12)-3
        y=paragraph(c,"src SHA-256: "+data["sourceContentSha256"],margin,y,usable,size=7.5,leading=11)-15
    y=paragraph(c,"The baseline is the game source committed at 497b462. Existing source-equivalent gate frames retain original capture provenance; other baseline poses were captured in an isolated checkout. Candidate HEAD records the parent commit of its working tree, while the complete src digest identifies the code actually rendered. Per-image hashes bind the assistant's visual review to the exact screenshots; they do not represent human user approval.",margin,y,usable)-14
    y=paragraph(c,"All eight pairs pass camera, requested-pose and weather checks. Lighting telemetry verifies two actual diffuse-only red area proxies inside each research bay and none at the road-only views. No postprocessing color tint or rendering-quality override creates the red rooms.",margin,y,usable)-14
    for row in validation["commands"]:
        y=paragraph(c,row["command"]+" - passed",margin,y,usable,size=8.5,leading=12)-4
    paragraph(c,LIMITS,margin,y-12,usable);c.showPage()
    y=page("Material and lighting concept","EVERWILD / IMAGEGEN REFERENCE - NOT GAMEPLAY")
    y=paragraph(c,"Generated and inspected before this material and red-panel revision. This is the intended direction, not an implemented-game screenshot. Actual comparisons occupy the preceding pages.",margin,y,usable)-17
    reader=ImageReader(str(PUBLIC/"road-grit-red-fill-reference.png"));iw,ih=reader.getSize();ih*=usable/iw
    c.drawImage(reader,margin,y-ih,width=usable,height=ih);c.save()


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--reviewed-after-sha",required=True);args=parser.parse_args()
    captures,matching,validation=inspect_evidence(args.reviewed_after_sha)
    articles=[]
    for suffix,condition in [("","Overcast day"),("-night","Foggy night")]:
        for name,title,camera,finding in VIEWS:
            figures=[]
            for label in ["before","after"]:
                folder=label+suffix;destination=DESTINATION/folder;destination.mkdir(parents=True,exist_ok=True)
                shutil.copy2(ARTIFACTS/folder/(name+".jpg"),destination)
                url=f"road-grit-red-fill/{folder}/{name}.jpg"
                figures.append(f'<figure><figcaption>{label.upper()} / {escape(camera)}</figcaption><a href="{url}"><img src="{url}" alt="{label}: {escape(title)}" loading="lazy" width="1280" height="720"></a></figure>')
            articles.append(f'<article><p class="eyebrow">{condition}</p><h2>{escape(title)}</h2><p>{escape(finding)}</p><div class="pair">'+"".join(figures)+"</div></article>")
    for label,data in captures.items():
        (DESTINATION/label/"capture.json").write_text(json.dumps({k:v for k,v in data.items() if k not in {"project","failure"}},indent=2)+"\n")
    review={"createdAt":datetime.now(timezone.utc).isoformat(),"kind":"Actual gameplay comparison; concept separately labelled","comparison":NOTE,"limits":LIMITS,"reviewedCandidateSourceSha256":args.reviewed_after_sha,"matching":matching,"validation":validation,"captureSources":{label:{k:data[k] for k in ["sourceCommit","sourceContentSha256","passed","sourceUnchanged"]} for label,data in captures.items()}}
    (DESTINATION/"review.json").write_text(json.dumps(review,indent=2)+"\n")
    document='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everwild - gritty roads and red bays</title><style>:root{color-scheme:dark;background:#11191b;color:#e7e4d5;font:16px/1.55 system-ui}main{max-width:1440px;margin:auto;padding:32px 24px 60px}h1,h2{font-family:Georgia,serif;font-weight:400}h1{font-size:clamp(35px,6vw,65px);line-height:1.1}h2{font-size:29px}.eyebrow,figcaption{color:#d5bb83;font-size:12px}.eyebrow{text-transform:uppercase;letter-spacing:.13em}a{color:#dfc695}article{border-top:1px solid #394344;margin-top:30px;padding-top:20px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px}figure{margin:0}img{display:block;width:100%;height:auto;margin:10px 0 20px}p{max-width:1000px;color:#c5c8bf}.concept{max-width:1000px}@media(max-width:760px){main{padding:24px 14px}.pair{grid-template-columns:1fr}}</style><main><div class="eyebrow">EVERWILD / ACTUAL GAMEPLAY REVIEW</div><h1>Gritty roads.<br>Red research bays.</h1>'''
    document+=f'<p>{escape(NOTE)}</p><p><a href="{PDF.name}">Download PDF</a> · <a href="road-grit-red-fill/review.json">Capture provenance and checks</a></p>'+"".join(articles)
    document+=f'<article><h2>Evidence and limits</h2><p>{escape(LIMITS)}</p></article><article><h2>Concept - not gameplay</h2><p>Generated and inspected before the new material response and red-area panel fixtures. Every comparison above is actual rendered game output.</p><img class="concept" src="road-grit-red-fill-reference.png" alt="Generated concept, not gameplay"></article></main></html>'
    (PUBLIC/"road-grit-red-fill.html").write_text(document);write_pdf(captures,validation);shutil.copy2(PDF,PUBLIC/PDF.name)
    print(json.dumps({"published":True,"pairs":8,"pdf":str(PDF),"candidateSourceSha256":args.reviewed_after_sha}))


if __name__ == "__main__":main()
