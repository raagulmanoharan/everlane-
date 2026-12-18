"""Validate the Markdown register and the current game. Optional offline exports."""
import argparse
import base64
import hashlib
import json
import re
import subprocess
from statistics import median
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT / "docs/elsewhere-narrative"
REPORT = DOC / "progress"
STATES = ("Fix", "Missing", "Partial", "Verify", "Closed")
BATCHES = {
    "A": ("Opening", "VO02"), "B": ("Photographer", "VO02"),
    "W": ("First window", "VO03"), "F": ("Fisherman", "VO04"),
    "T": ("Schoolteacher", "VO05"), "P": ("Reluctant passenger", "VO06"),
    "H": ("Final hitchhiker", "VO07"), "C": ("Bakery", "VO08"),
    "D": ("Farewell", "VO10")
}
# Dict entries mirror the Markdown headings and the three bullet labels.
def read_work():
    body = (REPORT / "remaining.md").read_text(encoding="utf8")
    rows = {}
    for group in body.split("\n## ")[1:]:
        stream = group.splitlines()[0]
        for block in group.split("\n### ")[1:]:
            title, metadata, *lines = filter(None, block.splitlines())
            key, title = title.split(" · ", 1)
            priority, state, sections, owner, deps = metadata.split(" · ")
            if key in rows or priority not in ("P0", "P1", "P2") or state not in STATES:
                raise ValueError(f"Invalid task {key}")
            sections = sections.removeprefix("§").split(",")
            deps = deps.removeprefix("Needs ")
            data = dict(line.removeprefix("- **").split("** ", 1) for line in lines)
            if state == "Closed" and not data.get("Closure"):
                raise ValueError(f"Missing closure evidence for {key}")
            rows[key] = dict(id=key, stream=stream, title=title, owner=owner, state=state,
                             priority=priority, sections=sections, dependencies=deps,
                             evidence=data["Evidence"], acceptance=data["To close"],
                             inspect=data["Inspect"], closure=data.get("Closure", ""))
    # Reject stale dependencies and cycles before producing a review copy.
    def check(key, stack):
        if key not in rows or key in stack:
            raise ValueError(f"Invalid dependency {stack} → {key}")
        for child in rows[key]["dependencies"].split(", "):
            if child != "–":
                check(child, stack+[key])
    for key in rows:
        check(key, [])
        for ref in rows[key]["inspect"].split(", "):
            path = ref.split(" / ")[0].split(":")[0]
            bases = (ROOT, ROOT/"src/narrative", DOC, REPORT)
            if not any((base / path).exists() for base in bases):
                raise ValueError(f"Unknown source {key} {path}")
    return rows


def read_cues(work, brief):
    script = "import {LINES} from './src/narrative/lines.js';console.log(JSON.stringify(Object.values(LINES)))"
    cues = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=ROOT))
    quotes = Counter(re.findall("“([^”]+)”", brief))
    spoken = Counter(c["text"] for c in cues)
    if quotes != spoken:
        raise ValueError(f"Dialogue mismatch {quotes-spoken} {spoken-quotes}")
    hashes = json.loads((ROOT/"tools/narrative/voice/checksums.json").read_text())
    recorded = {c["id"] for c in cues if c["recorded"]}
    if set(hashes) != recorded or len(cues) != len({c["id"] for c in cues}):
        raise ValueError("Review duplicate IDs or the checksums register")
    for c in cues:
        key = c["id"]
        if key.startswith("R"):
            group, task = "Radio "+key[:3], "VO08" if int(key[1:3]) <= 4 else "VO09"
        else:
            group, task = BATCHES[key[0]]
        if task not in work or not c["direction"] or c["seconds"] <= 0:
            raise ValueError(key)
        c.update(group=group, task=task, status="Caption only", size=0)
        src = ROOT/"public"/c["file"].lstrip("/")
        target = ROOT/"public/audio/narrative"/(key+".mp3")
        if c["recorded"]:
            if hashlib.sha256(src.read_bytes()).hexdigest() != hashes[key]:
                raise ValueError(f"Audio hash mismatch for {key}")
            c.update(status="Recorded", size=src.stat().st_size)
        elif src.exists() or target.exists():
            raise ValueError(f"Unregistered recording for {key}")
    return cues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=Path, help="Write review copies outside the game")
    args = parser.parse_args()
    brief = (DOC/"Elsewhere-Main-Session.txt").read_text(encoding="utf8")
    sections = dict(re.findall(r"(?m)^(\d\d)    (.+)$", brief))
    work = read_work()
    covered = {n for w in work.values() for n in w["sections"]}
    if not sections or set(sections) != covered:
        raise ValueError(f"Brief coverage mismatch {covered ^ set(sections)}")
    cast = json.loads((REPORT/"cast.json").read_text())
    for file, record in cast["outputs"].items():
        glb = (ROOT/"public/assets/narrative/people"/file).read_bytes()
        if len(glb) != record["bytes"] or hashlib.sha256(glb).hexdigest() != record["sha256"]:
            raise ValueError("Update cast register for "+file)
    print(len(cast["outputs"]), "GLB sizes and hashes match cast register")
    cues = read_cues(work, brief)
    states = Counter(c["status"] for c in cues)
    print(len(work), "tasks across", len(sections), "sections", dict(Counter(w["state"] for w in work.values())))
    print(len(cues), "quotes match", dict(states), sum(c["size"] for c in cues), "verified audio bytes")
    if args.export:
        out = args.export.resolve()
        if any(out.is_relative_to(ROOT/d) for d in ("public", "dist", "src")):
            raise ValueError("Keep the review outside the game")
        out.mkdir(parents=True, exist_ok=True)
        rows = sorted(work.values(), key=lambda w: w["priority"])
        export_book(out, rows, cues, sections, cast)
        template = Path(__file__).with_name("tracker.html").read_text(encoding="utf8")
        image = base64.b64encode((REPORT/"captures/handoff.jpg").read_bytes()).decode("ascii")
        template = template.replace("/*IMAGE*/", image)
        data = json.dumps(dict(rows=rows, cues=cues, sections=sections), ensure_ascii=False).replace("<", "\\u003c")
        (out/"Elsewhere-Narrative-Tracker.html").write_text(template.replace("/*DATA*/", data), encoding="utf8")


# Workbook generation is optional. The register checks above need only Python and Node.

def export_book(out, rows, cues, sections, cast):
    import textwrap
    import xlsxwriter

    wb = xlsxwriter.Workbook(str(out/"Elsewhere-Narrative-Tracker.xlsx"))
    wb.set_properties({"title": "Elsewhere • Narrative production", "subject": "Internal work register"})
    summary, work, dialogue, coverage = [wb.add_worksheet(n) for n in ("Overview", "Work", "Dialogue", "Brief")]
    pine, teal, ink, paper = "#183338", "#356965", "#223E43", "#EFF4F3"

    def style(**kwargs):
        return wb.add_format({"font_name": "Calibri", "font_size": 11, "font_color": ink,
                              "valign": "vcenter", "text_wrap": True, **kwargs})

    banner = style(bg_color=pine, font_color="white", bold=True, font_size=16, indent=1)
    sub = style(bg_color=paper, font_color=teal, indent=1)
    heading = style(bg_color=teal, font_color="white", bold=True, indent=1)
    link = style(bg_color="#DCEAE6", font_color="#175550", underline=1, bold=True, align="center")
    assets = wb.add_worksheet("Cast")
    perf = wb.add_worksheet("Physics")
    for sheet in (summary, work, dialogue, coverage, assets, perf):
        sheet.hide_gridlines(2)
        sheet.set_tab_color(teal if sheet == summary else "#79A29D")
        sheet.set_landscape()
        sheet.fit_to_pages(1, 0)
        sheet.set_footer("&LElsewhere   /   Internal production notes&R&P  of  &N")
        sheet.set_zoom(85)

    def table(sheet, title, note, columns, values, widths):
        for i, width in enumerate(widths):
            sheet.set_column(i, i, width)
        sheet.merge_range(0, 0, 0, len(columns)-1, title, banner)
        sheet.set_row(0, 39)
        sheet.merge_range(1, 0, 1, len(columns)-1, note, sub)
        sheet.set_row(1, 31)
        sheet.set_row(2, 28)
        for col, value in enumerate(columns):
            sheet.write(2, col, value, heading)
        sheet.freeze_panes(3, 3 if sheet == work else 1)
        sheet.repeat_rows(0, 2)
        sheet.autofilter(2, 0, len(values)+2, len(columns)-1)
        formats = [[style(bg_color=bg, bold=bold, indent=1) for bold in (True, False)]
                   for bg in ("#FFFFFF", paper)]
        for index, record in enumerate(values):
            n = index+3
            lines = max(len(textwrap.wrap(str(value), max(6, int((width-3)*.91))))
                        for value, width in zip(record, widths))
            sheet.set_row(n, min(390, max(34, lines*16+14)))
            for col, cell in enumerate(record):
                sheet.write(n, col, cell, formats[index % 2][int(col != 0)])

    def highlight(sheet, col, count, colours):
        for word, (bg, fg) in colours.items():
            sheet.conditional_format(3, col, count+2, col, {
                "type": "cell", "criteria": "equal to", "value": '"'+word+'"',
                "format": style(bg_color=bg, font_color=fg, bold=True)})

    red, gold = ("#F8DEDA", "#893630"), ("#F7EDD4", "#755426")
    mint, blue = ("#DAEEE4", "#1F634C"), ("#E2ECF4", "#365778")
    task_rows = [[r["id"], r["priority"], r["state"], r["title"], r["owner"], r["stream"],
                  ", ".join(r["sections"]), r["dependencies"], r["evidence"], r["acceptance"],
                  r["inspect"], r["closure"], "", ""] for r in rows]
    table(work, "01    /    Work register", "Filter by state, stream or owner. Update state in C and record evidence in L–N. Copy accepted changes back to remaining.md.",
          ["ID", "Priority", "State", "Item", "Owner", "Stream", "Brief §", "Needs", "Evidence and gap",
           "To close", "Inspect", "Result / build / evidence", "Changed files", "Measured cost change"],
          task_rows, [13, 13, 15, 37, 19, 23, 14, 23, 53, 61, 37, 36, 29, 25])
    work.data_validation(3, 2, len(rows)+2, 2, {"validate": "list", "source": list(STATES)})
    work.data_validation(3, 1, len(rows)+2, 1, {"validate": "list", "source": ["P0", "P1", "P2"]})
    highlight(work, 1, len(rows), {"P0": red, "P2": blue})
    highlight(work, 2, len(rows), dict(zip(STATES, (red, gold, gold, blue, mint))))
    table(dialogue, "02    /    Dialogue and takes", "IDs follow the game manifest. Seconds are scheduled cue lengths. An unrecorded MP3 is a target filename only.",
          ["Cue", "Scene", "State", "Work ID", "Speaker", "Exact line", "Direction",
           "Seconds", "File or target", "Bytes", "Take notes"],
          [[c["id"], c["group"], c["status"], c["task"], c["speaker"], c["text"], c["direction"],
            c["seconds"], c["id"]+".mp3", c["size"] or "", ""] for c in cues],
          [13, 25, 20, 14, 23, 59, 42, 13, 22, 13, 35])
    highlight(dialogue, 2, len(cues), {"Recorded": mint, "Caption only": gold})
    table(coverage, "03    /    Full brief coverage",
          "Each section lists every applicable work ID. A task that spans sections is counted only once in Work.",
          ["Section", "Brief", "Work IDs"],
          [[n, title, "   ".join(r["id"] for r in rows if n in r["sections"])]
           for n, title in sections.items()], [15, 50, 74])

    asset_rows = []
    for file, rec in cast["outputs"].items():
        surf = [rec["surfaces"][lod] for lod in ("near", "medium", "far")]
        asset_rows.append([file, rec["bytes"], *[v["triangles"] for v in surf],
                           " / ".join(str(v["draws"]) for v in surf), cast["source"], cast["license"],
                           rec["sha256"]])
    table(assets, "04    /    Five passengers", "ART01–04    •    LOD counts follow the cast register. File sizes and hashes checked against the game. Draws are listed from near to far.",
          ["GLB", "Bytes", "Near tris", "Mid tris", "Far tris", "Draws", "Source", "Licence", "SHA-256"],
          asset_rows, [25, 15, 15, 15, 15, 15, 32, 13, 45])
    routes = json.loads((REPORT/"performance.json").read_text())["routes"]
    records = []
    for r in routes["rows"]:
        def sample(stage, name):
            idx = routes["columns"].index(name)
            numbers = [run[idx] for run in r[stage]]
            return sum(numbers) if name == "over50ms" else median(numbers)
        row = [r["route"], round(r["length"])]
        for name in ("elapsedP95ms", "elapsedP99ms"):
            a, b = [sample(stage, name) for stage in ("before", "after")]
            row += [round(a, 3), round(b, 3), round(100*(b/a-1), 2)]
        row += [sample(s, "over50ms") for s in ("before", "after")]
        records.append(row)
    table(perf, "05    /    Earlier fixed-step results", "PERF02    •    Pre-voice CPU physics only. Medians in ms over three runs. Slow steps are summed. Hardware frame timings remain unverified.",
          ["Route", "Metres", "P95 base", "P95 test", "P95 Δ %", "P99 base", "P99 test", "P99 Δ %", ">50 base", ">50 test"],
          records, [42, 13, 14, 14, 14, 14, 14, 14, 14, 14])
    for col, limit in ((4, 5), (7, 10)):
        perf.conditional_format(3, col, len(records)+2, col, {"type": "cell", "criteria": ">",
                                "value": limit, "format": style(bg_color=red[0], font_color=red[1], bold=True)})

    # Cache formula results for readers without a spreadsheet calculation engine.
    summary.set_column("A:A", 33)
    summary.set_column("B:G", 14)
    summary.merge_range("A1:G1", "ELSEWHERE    /    Narrative production", banner)
    summary.set_row(0, 46)
    summary.merge_range("A2:G2", "Private story details   •   Game 91d9091   /   Brief ae79e45   •   Status reflects the reviewed build", sub)
    summary.set_row(1, 29)
    for cell, name in [("A3", "Work"), ("B3", "Dialogue"), ("C3", "Brief"), ("D3", "Cast"), ("E3", "Physics")]:
        summary.write_url(cell, f"internal:{name}!A1", link, name)
    summary.merge_range("F3:G3", "Review sheets", sub)
    summary.set_row(2, 27)
    summary.set_row(4, 26)
    for i, label in enumerate(["Workstream", *STATES, "Open"]):
        summary.write(4, i, label, heading)
    centre = style(align="center", bg_color=paper)
    total = style(align="center", bold=True, bg_color="#DCEAE6")
    names = list(dict.fromkeys(r["stream"] for r in rows))
    last = 3+len(rows)
    for i, name in enumerate(names, 6):
        summary.set_row(i-1, 27)
        summary.write(f"A{i}", name, sub)
        counts = Counter(r["state"] for r in rows if r["stream"] == name)
        for col, state in zip("BCDEF", STATES):
            formula = f"=COUNTIFS(Work!F4:F{last},A{i},Work!C4:C{last},{col}5)"
            summary.write_formula(f"{col}{i}", formula, centre, counts[state])
        summary.write_formula(f"G{i}", f"=SUM(B{i}:E{i})", total, sum(counts[s] for s in STATES[:-1]))
    end = len(names)+6
    summary.set_row(end-1, 30)
    summary.write(f"A{end}", "Items", heading)
    for col, s in zip("BCDEFG", [*STATES, "Open"]):
        count = sum((r["state"] != "Closed" if s == "Open" else r["state"] == s) for r in rows)
        summary.write_formula(f"{col}{end}", f"=SUM({col}6:{col}{end-1})", total, count)
    for i, (p, note) in enumerate([("P0", "Potential loss of progress or saved story"),
                                     ("P1", "Required for production sign-off"),
                                     ("P2", "Refine or document a creative decision")], end+2):
        summary.write(f"A{i}", p+"   /   open", sub)
        formula = f'=COUNTIFS(Work!B4:B{last},"{p}",Work!C4:C{last},"<>Closed")'
        summary.write_formula(f"B{i}", formula, total, sum(r["priority"] == p and r["state"] != "Closed" for r in rows))
        summary.merge_range(f"C{i}:G{i}", note, sub)
        summary.set_row(i-1, 25)
    for i, text in enumerate([
            "Start with ARC01–04. Check the live slowdown, last window reload, restored passenger and unfinished fisherman trip.",
            f"{len(cues)} cues match the script. {sum(c['recorded'] for c in cues)} MP3 files verified. The remaining lines have timed captions.",
            "Fix has a specific failure. Missing lacks an asset. Partial needs work. Verify requires evidence. Close only after recording the result.",
            "12 narrative checks passed. The separate streaming test failed. Real device frame times and full-length unbriefed drives are open.",
            "Work is the editable copy. The repository register is docs/elsewhere-narrative/progress/remaining.md."
    ], end+6):
        summary.merge_range(f"A{i}:G{i}", text, sub)
        summary.set_row(i-1, 35)
    wb.close()


if __name__ == "__main__":
    main()
