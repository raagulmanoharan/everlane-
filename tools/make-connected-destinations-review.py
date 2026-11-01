#!/usr/bin/env python3
"""Publish reviewed gameplay evidence and a PDF without altering screenshots.

Preparation is safe before capture completes:
  python tools/make-connected-destinations-review.py --prepare

After inspecting every candidate frame, publish only the exact reviewed source:
  python tools/make-connected-destinations-review.py --publish \
    --reviewed-after-sha <capture.json sourceContentSha256>

The digest is an evidence guard, not a substitute for visual inspection.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts/connected-destinations"
PUBLIC = ROOT / "public/review"
PDF = ROOT / "docs/reviews/connected-destinations-before-after.pdf"
DOC = ROOT / "docs/qa/CONNECTED-DESTINATIONS.md"
FONT_SANS, FONT_BOLD, FONT_SERIF = "ReviewSans", "ReviewSansBold", "ReviewSerif"

VIEWS = [
    ("north-highway-split", "A road choice from the highway", "Production cockpit camera with a small head turn",
     "The old entrance reads as a roadside access. The candidate gives North Meridian a paved highway branch with continuous road markings."),
    ("north-connector", "The connected flyover", "Production chase camera",
     "The former narrow ground approach is compared with the new supported crossing. These are corresponding route contexts, not the same road station."),
    ("north-arrival", "Arrival at North Meridian", "Production chase camera",
     "The broad repeated arrival pad is replaced by campus circulation beside the retained observatory and its instrumentation sector."),
    ("north-campus-context", "Campus scale and arrangement", "Raised QA inspection camera — actual streamed scene",
     "This elevated inspection view explains the relationship between the dome, assembly hall, support wings and paved routes. It is not a normal driving camera."),
    ("north-hall-interior", "Inside the instrumentation hall", "Production cockpit camera",
     "At the same site-local driving pose, the new hall surrounds a clear paved lane. Dormant vacuum equipment and maintenance details occupy the side banks."),
    ("north-hall-chase", "Clearance through the hall", "Production chase camera",
     "The car and chase camera provide scale inside the new shell. Personnel stairs, platforms and machinery remain beside the vehicle route."),
    ("north-outbound", "A separate outbound street", "Production chase camera",
     "A campus street continues towards a distinct highway connection. The visit can be driven through rather than ending at a façade."),
    ("survey-sanctuary", "The survey sanctuary", "Production cockpit camera with an upward head tilt",
     "Last Mile gains monumental pylons and an open colonnade. These are corresponding approach views from the old and new roads, not identical local poses. The vehicle route passes through the precinct without using personnel stairs."),
    ("relay-research-works", "The dormant research works", "Production cockpit camera",
     "Hollow Relay gains a process hall and coherent abandoned experiment equipment. The ordinary driving lane remains separate from the apparatus."),
]
NIGHT_VIEWS = [view for view in VIEWS if view[0] in {"north-hall-interior", "relay-research-works"}]

COMPARISON_NOTE = (
    "All comparison images are actual streamed game screenshots at 1280 × 720. "
    "The seed is evergreen. Corresponding site-local poses and semantic route positions are used; "
    "new planning changes addresses, layouts and route lengths. Overcast wet daytime conditions are "
    "recorded per frame. Cloud-animation phase is not pixel-matched."
)
EVIDENCE_NOTE = (
    "QA-only placement sets and settles the production car before each screenshot. "
    "It does not prove a route was driven continuously. Separate Jolt tests supply that evidence. "
    "Chromium/SwiftShader uses the production renderer, LODs, lighting, textures and passes. "
    "Software captures and draw counts do not establish hardware FPS or parity."
)
REPORTS = [
    "connected-destination-roads.json", "connected-campus-driving.json",
    "flyover-directions.json", "authored-sites.json", "discovery-journeys.json",
    "connected-highway-access.json", "discovery-detours.json",
    "connected-destinations/campus-street-driving.json",
]


def load_json(path: Path) -> dict:
    return json.loads(path.read_text())


def source_digest() -> str:
    # Match the capture tool's recursive JavaScript localeCompare ordering
    # exactly; Python's bytewise path ordering produces a different digest.
    script = """const fs=require('node:fs'),path=require('node:path'),hash=require('node:crypto').createHash('sha256'),project=process.cwd();function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile()){hash.update(path.relative(project,f));hash.update(fs.readFileSync(f));}}}walk(path.join(project,'src'));process.stdout.write(hash.digest('hex'));"""
    return subprocess.check_output(["node", "-e", script], cwd=ROOT, text=True).strip()


def validation_summary() -> dict:
    reports = {}
    for name in REPORTS:
        p = ROOT / "artifacts" / name
        if not p.exists():
            reports[name] = {"passed": None, "missing": True}
            continue
        data = load_json(p)
        summary = {"passed": data.get("passed"), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        for field in ["seed", "samples", "cells", "overlappingRoadPairs", "maximumGrade", "minimumDeckClearance", "worstGrade", "worstRoadChange", "maxGrade", "maxSurfaceError", "accessCells", "openBeyondJunction", "worldFixtureSamples", "retainedLowerRails", "requestedSites", "requestedEdges"]:
            if field in data:
                summary[field] = data[field]
        if isinstance(data.get("seeds"), list):
            summary["seeds"] = [s.get("seed", s) if isinstance(s, dict) else s for s in data["seeds"]]
        if isinstance(data.get("results"), list):
            summary["traversals"] = len(data["results"])
            summary["results"] = [{k: r[k] for k in ["id", "edge", "direction", "reverse", "level", "passed", "length", "progress", "steps", "maxTrackingError", "maxError", "maximumError", "insideHall", "resets", "visitedEdges", "manualRecovery"] if k in r} for r in data["results"]]
            summary["physicsSteps"] = sum(r.get("steps", 0) for r in data["results"])
            if data.get("requestedEdges") == "all":
                summary["coveredMetres"] = sum(r["length"]-r["progress"] if r.get("reverse") else r["progress"] for r in data["results"])
        if "manualHallRecovery" in data:
            summary["manualHallRecovery"] = data["manualHallRecovery"]
        reports[name] = summary
    return reports


def checked_capture(label: str, views=VIEWS) -> dict:
    path = ARTIFACTS / label / "capture.json"
    data = load_json(path)
    if data.get("passed") is not True or data.get("sourceUnchanged") is not True or data.get("errors") or data.get("previewOnly"):
        raise ValueError(f"{label} capture is incomplete, failed, or changed source: {path}")
    review = data.get("visualReview", {})
    if review.get("status") != "approved" or review.get("sourceContentSha256") != data["sourceContentSha256"]:
        raise ValueError(f"{label} images still need a completed visual review")
    by_name = {s["requested"].get("fileName", s["requested"]["name"]): s for s in data.get("shots", [])}
    for name, *_ in views:
        shot = by_name.get(name)
        if shot is None or not (ARTIFACTS / label / (name + ".jpg")).is_file():
            raise ValueError(f"Missing {label} image/metadata: {name}")
        image_sha = hashlib.sha256((ARTIFACTS / label / (name + ".jpg")).read_bytes()).hexdigest()
        if review.get("images", {}).get(name + ".jpg") != image_sha:
            raise ValueError(f"{label}/{name} differs from the visually reviewed image")
        if shot.get("recovery", {}).get("pending"):
            raise ValueError(f"{label}/{name} was captured during pending recovery")
        shot_sha = shot.get("sourceContentSha256")
        if shot_sha and shot_sha != data["sourceContentSha256"]:
            raise ValueError(f"{label}/{name} was captured from a different source digest")
    return data


def write_html(preparing: bool = False, night: dict | None = None) -> None:
    pairs = []
    for name, title, camera, finding in VIEWS:
        figures = "".join(
            f'<figure><figcaption><strong>{label.title()}</strong> · {html.escape(camera)}</figcaption>'
            f'<a href="connected-destinations/{label}/{name}.jpg"><img src="connected-destinations/{label}/{name}.jpg" '
            f'alt="{label.title()}: {html.escape(title)}" loading="lazy" width="1280" height="720"></a></figure>'
            for label in ["before", "after"]
        )
        pairs.append(f'<article id="{name}"><h2>{html.escape(title)}</h2><p>{html.escape(finding)}</p><div class="pair">{figures}</div></article>')
    draft = '<p class="draft">Preparation draft: screenshots are published only after capture validation and visual review.</p>' if preparing else ""
    night_section = ""
    if night:
        figures = "".join(
            f'<figure><figcaption><strong>Additional actual night view</strong> · {html.escape(camera)}</figcaption>'
            f'<a href="connected-destinations/after-night/{name}.jpg"><img src="connected-destinations/after-night/{name}.jpg" '
            f'alt="Actual night inspection: {html.escape(title)}" loading="lazy" width="1280" height="720"></a></figure>'
            for name, title, camera, _ in NIGHT_VIEWS
        )
        night_section = '<article id="night-inspection"><h2>Additional night inspections</h2><p>Actual candidate gameplay under a separate fixed foggy-night condition. These images have no matched night baseline and are not part of the daytime before/after pairs.</p><div class="pair">'+figures+'</div><p><a href="connected-destinations/after-night/capture.json">Night camera and weather records</a></p></article>'
    text = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everwild · Connected destinations review</title>
<style>
:root{{color-scheme:dark;background:#11191b;color:#e7e4d5;font:16px/1.55 system-ui,sans-serif}}body{{margin:0}}main{{max-width:1440px;margin:auto;padding:36px 24px 64px}}h1{{font:normal clamp(36px,6vw,70px)/1.08 Georgia,serif;max-width:1000px;margin:12px 0 20px}}h2{{font:normal 29px/1.2 Georgia,serif;margin:0 0 14px}}p{{max-width:1000px}}a{{color:#d5bb83;text-underline-offset:4px}}.eyebrow{{letter-spacing:.17em;font-size:12px;color:#c6b17c}}.intro{{color:#bbbfb8}}nav{{display:flex;flex-wrap:wrap;gap:12px 24px;margin:24px 0}}article{{border-top:1px solid #394344;padding:30px 0 38px}}article p{{color:#c5c8bf}}.pair{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}figure{{margin:0}}figcaption{{font-size:13px;color:#bac0b9;margin:0 0 9px}}figcaption strong{{color:#e5d4a8;text-transform:uppercase;letter-spacing:.1em;font-size:11px}}img{{display:block;width:100%;height:auto;border:1px solid #394344;box-sizing:border-box}}.notes{{border-top:1px solid #394344;padding-top:28px;font-size:14px;color:#bfc4bd}}.concept{{max-width:1000px}}.draft{{padding:14px;background:#493c27;color:#fff2d8}}@media(max-width:760px){{main{{padding:26px 15px 48px}}.pair{{grid-template-columns:1fr}}h2{{font-size:25px}}}}@media print{{:root{{color-scheme:light;background:white;color:#111}}article{{break-inside:avoid}}a{{color:#333}}}}
</style></head><body><main>
<div class="eyebrow">EVERWILD / ACTUAL GAMEPLAY REVIEW</div><h1>Connected roads.<br>Deserted research sectors.</h1>
{draft}<p class="intro">Highway branches lead into large campuses with paved circulation, distinct exits and details to explore from the car.</p>
<nav><a href="#north-highway-split">Highway</a><a href="#north-hall-interior">Research hall</a><a href="#survey-sanctuary">Sanctuary</a><a href="#relay-research-works">Research works</a><a href="#evidence">Capture evidence</a><a href="connected-destinations-before-after.pdf">Download PDF</a></nav>
<p>{html.escape(COMPARISON_NOTE)}</p>
{''.join(pairs)}
{night_section}
<section class="notes" id="evidence"><h2>What these images establish</h2><p>{html.escape(EVIDENCE_NOTE)}</p>
<p>All nine before/after pairs use actual full-world rendering. The campus context pair alone uses a raised QA inspection camera. Screenshots are not retouched. Technical and driving evidence is recorded separately in the review data.</p>
<p><a href="connected-destinations/review.json">Capture provenance and validation summary</a> · <a href="connected-destinations/before/capture.json">Baseline camera records</a> · <a href="connected-destinations/after/capture.json">Candidate camera records</a></p>
<h2>Art direction concept — not gameplay</h2><p>The ImageGen reference below guided road continuity, building scale and dormant research equipment. It is separate from every gameplay comparison above.</p>
<a class="concept" href="connected-destinations-reference.png"><img class="concept" src="connected-destinations-reference.png" alt="Generated four-panel art direction concept, not a game screenshot" loading="lazy"></a></section>
</main></body></html>'''
    (PUBLIC / "connected-destinations.html").write_text(text)


def paragraph(canvas, text: str, x: float, y: float, width: float, *, size=9.5, leading=13, color="#c1c8c0") -> float:
    from reportlab.lib.colors import HexColor
    from reportlab.lib.utils import simpleSplit
    canvas.setFillColor(HexColor(color));canvas.setFont(FONT_SANS, size)
    for line in simpleSplit(text, FONT_SANS, size, width):
        canvas.drawString(x, y, line);y -= leading
    return y


def write_pdf(before: dict, after: dict, summaries: dict, night: dict | None = None) -> None:
    from reportlab.pdfgen import canvas as pdfcanvas
    from reportlab.lib.colors import HexColor
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    import reportlab

    font_dir = Path("/usr/share/fonts/truetype/liberation")
    if font_dir.exists():
        fonts = ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSerif-Regular.ttf"]
    else:
        font_dir = Path(reportlab.__file__).parent / "fonts"
        fonts = ["Vera.ttf", "VeraBd.ttf", "Vera.ttf"]
    for name, filename in zip([FONT_SANS, FONT_BOLD, FONT_SERIF], fonts):
        pdfmetrics.registerFont(TTFont(name, str(font_dir / filename)))

    PDF.parent.mkdir(parents=True, exist_ok=True)
    c = pdfcanvas.Canvas(str(PDF), pagesize=A4)
    c.setTitle("Everwild — connected destinations before and after")
    c.setAuthor("Everwild review")
    width, height = A4; margin = 31; usable = width - 2 * margin

    def page(number: int, title: str, eyebrow="EVERWILD / ACTUAL GAMEPLAY REVIEW") -> float:
        c.setFillColor(HexColor("#11191b"));c.rect(0, 0, width, height, fill=1, stroke=0)
        c.setFillColor(HexColor("#c6b17c"));c.setFont(FONT_BOLD, 8);c.drawString(margin, height-35, eyebrow)
        c.setFillColor(HexColor("#ede7d4"));c.setFont(FONT_SERIF, 24);c.drawString(margin, height-67, title)
        c.setFont(FONT_SANS, 7);c.setFillColor(HexColor("#9ba8a2"));c.drawString(margin, 21, "Actual game captures; software rendering does not establish hardware FPS.")
        c.drawRightString(width-margin, 21, str(number))
        return height - 88

    y = page(1, "Connected roads, deserted sectors")
    y = paragraph(c, "Before / after visual review · 9 corresponding views", margin, y, usable, size=11, leading=16, color="#e2d6b8") - 12
    y = paragraph(c, "The highway now branches into paved campus roads and distinct exits. North Meridian gains a supported flyover and a drive-through instrumentation hall. Hollow Relay gains a process hall; the reservoir gains a pump bay; Last Mile gains monumental survey architecture.", margin, y, usable, size=10, leading=15) - 16
    image = ARTIFACTS / "after/north-arrival.jpg"
    image_height = usable * 720 / 1280
    c.drawImage(ImageReader(str(image)), margin, y-image_height, width=usable, height=image_height)
    y -= image_height + 18
    y = paragraph(c, COMPARISON_NOTE, margin, y, usable) - 12
    y = paragraph(c, EVIDENCE_NOTE, margin, y, usable) - 12
    y = paragraph(c, "Normal personnel stairs and machinery remain outside the vehicle routes. Licensed Building Tools models provide detailed support wings; research apparatus and the new monumental forms reuse shared materials and the existing light pools.", margin, y, usable)
    c.showPage()

    for number, (name, title, camera, finding) in enumerate(VIEWS, start=2):
        y = page(number, title)
        y = paragraph(c, finding, margin, y, usable, size=9, leading=12) - 9
        for label in ["before", "after"]:
            y = paragraph(c, f"{label.upper()}  /  {camera.replace('—', '-')}", margin, y, usable, size=7.5, leading=11, color="#dfc695") - 2
            image_height = usable * 720 / 1280
            c.drawImage(ImageReader(str(ARTIFACTS / label / (name + ".jpg"))), margin, y-image_height, width=usable, height=image_height)
            y -= image_height + 16
        c.showPage()

    next_page = 11
    if night:
        y = page(next_page, "Additional night inspections")
        y = paragraph(c, "Actual candidate gameplay under a separate fixed foggy-night condition. No matched night baseline was captured; these images are additional inspections, not daytime before/after pairs.", margin, y, usable, size=9, leading=12) - 9
        for name, title, camera, _ in NIGHT_VIEWS:
            y = paragraph(c, f"NIGHT / {title} / {camera}", margin, y, usable, size=7.5, leading=11, color="#dfc695") - 2
            image_height = usable * 720 / 1280
            c.drawImage(ImageReader(str(ARTIFACTS / "after-night" / (name + ".jpg"))), margin, y-image_height, width=usable, height=image_height)
            y -= image_height + 16
        c.showPage();next_page += 1

    y = page(next_page, "Provenance and limits", "EVERWILD / CAPTURE EVIDENCE")
    for label, data in [("Baseline", before), ("Candidate", after)]:
        y = paragraph(c, label, margin, y, usable, size=11, color="#e8d3a3") - 3
        y = paragraph(c, "Source HEAD: " + data["sourceCommit"], margin, y, usable, size=8, leading=12)
        y = paragraph(c, "Source-content SHA-256: " + data["sourceContentSha256"], margin, y, usable, size=7.5, leading=11) - 12
    y = paragraph(c, "The candidate was captured from an uncommitted working tree; its source-content digest identifies the exact code, while source HEAD records the parent commit. Each captured frame records its requested pose, actual camera, weather and recovery state. Both captures must complete with unchanged source and no recorded rendering errors before this document can be published.", margin, y, usable) - 12
    y = paragraph(c, "Driving validation is separate from image placement. Reports include highway-to-campus-to-highway Jolt itineraries, both levels of the flyover, manual recovery, all campus streets, geometry and query-order checks. See the adjacent review JSON for the exact report hashes, parameters and results.", margin, y, usable) - 12
    passed = sum(v.get("passed") is True for v in summaries.values())
    y = paragraph(c, f"Validation reports available at publication: {passed} / {len(summaries)} report files marked passed. Build and complete suite command results are recorded in docs/qa/CONNECTED-DESTINATIONS.md.", margin, y, usable) - 12
    y = paragraph(c, EVIDENCE_NOTE, margin, y, usable)
    c.showPage()

    y = page(next_page+1, "Art direction concept — not gameplay", "EVERWILD / IMAGEGEN REFERENCE")
    y = paragraph(c, "Generated before the new road and campus geometry. This reference guides the intended forms, materials, scale and lighting; it does not show implemented gameplay.", margin, y, usable) - 15
    concept = PUBLIC / "connected-destinations-reference.png"
    reader = ImageReader(str(concept)); iw, ih = reader.getSize(); image_height = usable * ih / iw
    c.drawImage(reader, margin, y-image_height, width=usable, height=image_height)
    y -= image_height + 20
    paragraph(c, "ImageGen original: exec-5b7e2c34-8f30-46b0-b42d-f913140e0a3a.png. Actual game screenshots are shown only in the before/after pages above.", margin, y, usable)
    c.save()


def publish(reviewed_sha: str, include_night: bool = False) -> None:
    before, after = checked_capture("before"), checked_capture("after")
    if not reviewed_sha or reviewed_sha != after["sourceContentSha256"]:
        raise ValueError("Pass the exact visually reviewed candidate sourceContentSha256 using --reviewed-after-sha")
    if source_digest() != reviewed_sha:
        raise ValueError("Current game source differs from the visually reviewed capture; recapture before publishing")
    night = checked_capture("after-night", NIGHT_VIEWS) if include_night else None
    if night and (night["sourceContentSha256"] != reviewed_sha or not all(s.get("requested", {}).get("night") for s in night["shots"])):
        raise ValueError("Night evidence must use the reviewed candidate source and an explicit night condition")
    summaries = validation_summary()
    if any(v.get("passed") is not True for v in summaries.values()):
        raise ValueError("A required validation report is missing or failed; complete validation before publishing")
    for name in ["connected-destination-roads.json", "authored-sites.json", "discovery-journeys.json"]:
        if len(summaries[name].get("seeds", [])) < 3:
            raise ValueError(f"{name} contains only a partial seed run; complete the three-seed review")
    for name, count in [("connected-campus-driving.json", 2), ("flyover-directions.json", 4), ("connected-destinations/campus-street-driving.json", 18)]:
        if summaries[name].get("traversals", 0) < count:
            raise ValueError(f"{name} is missing required forward/reverse traversals")
    detours = load_json(ROOT / "artifacts/discovery-detours.json")
    if detours.get("requestedSites") != "all" or detours.get("requestedEdges") != "all":
        raise ValueError("The physical detour report must cover every site and edge")
    directions = {}
    for result in detours.get("results", []):
        directions.setdefault((result["id"], result["edge"]), set()).add(bool(result.get("reverse")))
    if len({site for site, _ in directions}) != 10 or any(d != {False, True} for d in directions.values()):
        raise ValueError("Every physical road must pass in both directions across all ten sites")
    for label, data in [("before", before), ("after", after)]:
        destination = PUBLIC / "connected-destinations" / label;destination.mkdir(parents=True, exist_ok=True)
        for name, *_ in VIEWS:
            shutil.copy2(ARTIFACTS / label / (name + ".jpg"), destination)
        # Exclude local workspace/server paths while retaining actual camera data.
        public_data = {k: v for k, v in data.items() if k not in {"project", "failure"}}
        (destination / "capture.json").write_text(json.dumps(public_data, indent=2) + "\n")
    if night:
        destination = PUBLIC / "connected-destinations/after-night";destination.mkdir(parents=True, exist_ok=True)
        for name, *_ in NIGHT_VIEWS:
            shutil.copy2(ARTIFACTS / "after-night" / (name + ".jpg"), destination)
        (destination / "capture.json").write_text(json.dumps({k: v for k, v in night.items() if k not in {"project", "failure"}}, indent=2) + "\n")
    review = {"createdAt": datetime.now(timezone.utc).isoformat(), "kind": "Actual game before/after review; concept separately labelled", "seed": "evergreen", "comparison": COMPARISON_NOTE, "evidenceLimits": EVIDENCE_NOTE, "reviewedCandidateSourceSha256": reviewed_sha, "captureSources": {label: {k: data[k] for k in ["sourceCommit", "sourceContentSha256", "passed", "sourceUnchanged", "viewport", "softwareRenderer"]} for label, data in [("before", before), ("after", after)]}, "views": [{"name": name, "title": title, "camera": camera, "finding": finding} for name, title, camera, finding in VIEWS], "validation": summaries}
    if night:
        review["additionalNightInspection"] = {"sourceContentSha256": night["sourceContentSha256"], "passed": True, "matchedBaseline": False, "views": [v[0] for v in NIGHT_VIEWS]}
    (PUBLIC / "connected-destinations/review.json").write_text(json.dumps(review, indent=2) + "\n")
    write_html(night=night);write_pdf(before, after, summaries, night)
    shutil.copy2(PDF, PUBLIC / "connected-destinations-before-after.pdf")
    print(json.dumps({"published": True, "html": str(PUBLIC / "connected-destinations.html"), "pdf": str(PDF), "candidateSourceSha256": reviewed_sha}))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prepare", action="store_true", help="Write the draft HTML layout only; do not copy captures or create a PDF")
    mode.add_argument("--check", action="store_true", help="Validate capture completeness without publishing")
    mode.add_argument("--publish", action="store_true", help="Publish the exact source digest that has been visually reviewed")
    parser.add_argument("--reviewed-after-sha", default="")
    parser.add_argument("--include-night", action="store_true", help="Include the two separately inspected night views; never added automatically")
    args = parser.parse_args()
    if args.prepare:
        write_html(preparing=True);print("Prepared draft HTML; no candidate images or PDF published.")
    elif args.check:
        for label in ["before", "after"]:
            data = checked_capture(label);print(label, data["sourceContentSha256"], "complete")
    else:
        publish(args.reviewed_after_sha, args.include_night)


if __name__ == "__main__":
    main()
