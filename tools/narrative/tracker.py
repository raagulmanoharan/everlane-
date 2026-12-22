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

def dependencies(row):
    return row["dependencies"].split(", ") if row["dependencies"] != "–" else []


def read_work(body):
    """Read the register in chapter order. Only a task heading owns an item."""
    rows, chapters = {}, {}
    for group in body.split("\n## ")[1:]:
        intro, *tasks = group.split("\n### ")
        heading = intro.splitlines()[0]
        if not re.match(r"^\d\d ", heading):
            if tasks:
                raise ValueError(f"Tasks outside a chapter in {heading}")
            continue
        code, name = heading.split(" ", 1)
        if code != f"{len(chapters):02}" or not tasks:
            raise ValueError(f"Empty or out-of-order chapter {code}")
        info = dict(re.findall(r"(?m)^\*\*([^*]+)\*\* (.+)$", intro))
        current = chapters[code] = dict(
            code=code, name=name, stage=info["Stage"], start=info["Start"],
            check=info["Chapter check"], result=info.get("Check result", ""), items=[],
            cues=info["Cues"].split(", ") if "Cues" in info else [],
            related=info["Related"].split(", ") if "Related" in info else [])
        for block in tasks:
            title, metadata, *lines = filter(None, block.splitlines())
            key, title = title.split(" · ", 1)
            priority, state, sections, owner, deps, stream = metadata.split(" · ")
            if key in rows or priority not in ("P0", "P1", "P2") or state not in STATES:
                raise ValueError(f"Invalid task {key}")
            sections = sections.removeprefix("§").split(",")
            deps = deps.removeprefix("Needs ")
            data = dict(line.removeprefix("- **").split("** ", 1) for line in lines)
            if state == "Closed" and not data.get("Closure"):
                raise ValueError(f"Missing closure evidence for {key}")
            current["items"].append(key)
            rows[key] = dict(id=key, chapter=code, stream=stream, title=title, owner=owner, state=state,
                             priority=priority, sections=sections, dependencies=deps,
                             evidence=data["Evidence"], acceptance=data["To close"],
                             inspect=data["Inspect"], closure=data.get("Closure", ""),
                             files=data.get("Files", ""), cost=data.get("Cost", ""),
                             phase=data.get("Phase",""), change=data.get("Change",""),
                             checks=data.get("Checks",""), cases=data.get("Cases","").split())
    # The short index is also the independent inventory of IDs in the Markdown.
    # Require a single home for each task and put prerequisites before their users.
    directory = re.findall(r"(?m)^\| \[(\d\d) ([^\]]+)\]\([^)]+\) \| (\w+) \| (\d+) \| (.+) \|$", body)
    expected = [(c["code"], c["name"], c["stage"], str(len(c["items"])), ", ".join(c["items"]))
                for c in chapters.values()]
    if not expected or directory != expected:
        raise ValueError("The chapter index and its work items disagree")
    prior = set()
    for key, row in rows.items():
        unmet = set(dependencies(row)) - prior
        if unmet:
            raise ValueError(f"Missing or later prerequisite for {key}: {unmet}")
        prior.add(key)
        for ref in rows[key]["inspect"].split(", "):
            path = ref.split(" / ")[0].split(":")[0]
            bases = (ROOT, ROOT/"src/narrative", DOC, REPORT)
            if not any((base / path).exists() for base in bases):
                raise ValueError(f"Unknown source {key} {path}")
    for code, chapter in chapters.items():
        for other in chapter["related"]:
            if other not in rows or rows[other]["chapter"] == code:
                raise ValueError(f"Invalid cross-reference from {code} to {other}")
    return rows, list(chapters.values())


def assign_cues(chapters, cues):
    # The chapter where a line is heard can differ from its recording batch.
    assigned = [cue for ch in chapters for cue in ch["cues"]]
    if Counter(assigned) != Counter(c["id"] for c in cues):
        raise ValueError("Assign every dialogue cue to exactly one chapter")
    owner = {key: ch["code"] for ch in chapters for key in ch["cues"]}
    for line in cues:
        line["chapter"] = owner[line["id"]]
    cues.sort(key=lambda c: c["chapter"])


def read_cues(work, brief):
    script = "import {LINES} from './src/narrative/lines.js';console.log(JSON.stringify(Object.values(LINES)))"
    cues = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=ROOT))
    quotes = Counter(re.findall("“([^”]+)”", brief))
    addition = (DOC/"Opening-V3.ass").read_text(encoding="utf8")
    quotes.update(re.findall(r"(?m)^Dialogue: .*?,Caption,.*?,,(?:Researcher|Woman)   (.+)$", addition))
    # Only these timecodes and the recording slate supersede the first
    # timing sheet. Keep both other occurrences of the original prompt.
    trial = json.loads((DOC/"Opening-trial.json").read_text(encoding="utf8"))
    for key, update in trial.items():
        cue = next(c for c in cues if c["id"] == key)
        if not quotes[update["replaces"]] or cue["speaker"] != update["speaker"] or cue["text"] != update["text"]:
            raise ValueError(f"Check trial amendment {key}")
        quotes[update["replaces"]] -= 1
        quotes[update["text"]] += 1
    spoken = Counter(c["text"] for c in cues)
    if quotes != spoken:
        raise ValueError(f"Dialogue mismatch {quotes-spoken} {spoken-quotes}")
    hashes = json.loads((ROOT/"tools/narrative/voice/checksums.json").read_text())
    recorded = {c["id"] for c in cues if c["recorded"]}
    if set(hashes) != recorded or len(cues) != len({c["id"] for c in cues}):
        raise ValueError("Review duplicate IDs or the checksums register")
    for c in cues:
        key = c["id"]
        if key in ("A12","A13"):
            group, task = "Opening", "MAP05"
        elif key.startswith("R"):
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



def read_v3(work, body):
    reference = (DOC / "Elsewhere-Implementation-Plan-V3.md").read_text(encoding="utf8")
    parts = dict(re.findall(r"(?m)^## (\d\d)\. (.+)$", reference))
    if list(parts) != [f"{i:02}" for i in range(1,20)]:
        raise ValueError("Check V3 sections and their order")
    tests = reference.split("\n## 17. ")[1].split("\n## 18. ")[0]
    matrix = {}
    for group in tests.split("\n### ")[1:]:
        name, content = group.split("\n", 1)
        prefix = name.split()[0].title()
        for number, text in enumerate(re.findall(r"(?m)^- (.+)$", content), 1):
            matrix[f"{prefix}{number:02}"] = text
    owners = {}
    for row in work.values():
        if not any(n.startswith("V3.") for n in row["sections"]):
            continue
        if row["phase"] not in list("ABCDEFG") or not all(row[field] for field in
                ["owner","change","evidence","cost","checks","acceptance","inspect"]):
            raise ValueError(f"Incomplete V3 assignment {row['id']}")
        for case in row["cases"]:
            if case in owners:
                raise ValueError(f"Duplicate V3 test {case}")
            owners[case] = row["id"]
    if len(matrix) != 39 or set(matrix) != set(owners):
        raise ValueError(f"V3 acceptance matrix changed {set(matrix)^set(owners)}")
    results = {}
    for case, scope, proof, result in re.findall(
            r"(?m)^\| ((?:Discovery|Navigation|Persistence|Performance)\d\d) \| ([^|\n]+) \| ([^|\n]+) \| ([^|\n]+) \|$", body):
        if case in results or scope not in {"Browser","Simulated","Measured","Partial","Pending","Unavailable"}:
            raise ValueError(f"Invalid or duplicate V3 evidence for {case}")
        if not ((REPORT/proof).is_file() or (ROOT/proof).is_file()):
            raise ValueError(f"Missing evidence reference for {case}: {proof}")
        results[case] = (scope, proof, result)
    if results.keys() != matrix.keys():
        raise ValueError(f"V3 evidence mismatch {matrix.keys() ^ results.keys()}")
    cases = [[case,text,owners[case],*results[case]] for case,text in matrix.items()]
    for row in work.values():
        row["results"] = [case for case in cases if case[2] == row["id"]]
    print(f"V3 coverage · {len(parts)} sections · {len(matrix)} assigned cases", dict(Counter(r[3] for r in cases)))
    return {"V3."+k:title.capitalize() for k,title in parts.items()}, cases


def work_link(row):
    title = row["id"]+" · "+row["title"]
    slug = re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")
    return f"[{row['id']}](remaining.md#{slug})"


def open_view(work, chapters, cases, revision):
    """Build the open list and acceptance index from the register, without a second status store."""
    counts = Counter(r["state"] for r in work.values())
    risks = [work_link(r) + " " + r["title"] for r in work.values()
             if r["priority"] == "P0" and r["state"] != "Closed"]
    lines = [
        "# Elsewhere · V3 work archive", "",
        "**Superseded by [Story Mode V6](../STORY_MODE_V6.md).** "
        "Use the [current scene register](../../story/PROGRESS.md) and [QA report](../../story/QA_REPORT.md). "
        "Counts below are historical.", "",
        f"**{len(work) - counts['Closed']} open** · {counts['Closed']} closed · {len(chapters)} chapters. "
        f"Game `{revision}`. Story spoilers follow. Players can go anywhere.", "",
        "**Open P0 checks** " + " · ".join(risks) if risks else "No P0 checks remain.", "",
        "[Work register](remaining.md) · [V3 brief](../Elsewhere-Implementation-Plan-V3.md) · "
        "[Acceptance cases](#acceptance-cases) · [Evidence](v3.md) · [Workbook](Elsewhere-Chapters.xlsx)", "",
        "Edit the register and run `python3 tools/narrative/tracker.py --sync`. "
        "This index follows that file. **Verify** means the implementation still needs acceptance evidence.", "",
        "| Chapter | Open | Next open item |", "|---|---:|---|"]
    groups = []
    for c in chapters:
        items = [work[k] for k in c["items"] if work[k]["state"]!="Closed"]
        topic = c["code"]+" "+c["name"]
        lines.append(f"| [{topic}](#chapter-{c['code']}) | {len(items)} | "+
                     (items[0]["id"]+" · "+items[0]["title"] if items else "Chapter check")+" |")
        slug = topic.lower().replace(" ","-")
        groups += ["", "## Chapter "+c["code"], "",
                   f"**[{c['name']}](remaining.md#{slug})** · "+c["start"], "",
                   "**Evidence so far** "+(c["result"] or "No chapter result recorded."), "",
                   "| Work | Priority | Status | Responsibility | Phase | Needs |", "|---|---|---|---|---|---|"]
        for r in items:
            groups.append(f"| {work_link(r)} · {r['title']} | {r['priority']} | {r['state']} | "
                          f"{r['owner']} | {r['phase'] or '–'} | {r['dependencies']} |")
    lines.extend(groups)
    lines += ["","## Acceptance cases", "",
              "Each V3 §17 case links to its owning task and evidence. Scope describes what was exercised. "
              "The task stays open until its own acceptance criteria are met.", "",
              "| Case | Exercise | Work | Evidence | Result and remaining check |", "|---|---|---|---|---|"]
    for case, text, key, scope, proof, result in cases:
        path = proof if (REPORT/proof).is_file() else "../../../"+proof
        lines.append(f"| {case} | {text} | {work_link(work[key])} | [{scope}]({path}) | {result} |")
    return "\n".join(lines)+"\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=Path, help="Write review copies outside the game")
    parser.add_argument("--sync", action="store_true", help="Refresh Git copies of OPEN.md and the two chapter readers")
    args = parser.parse_args()
    brief = (DOC/"Elsewhere-Main-Session.txt").read_text(encoding="utf8")
    sections = dict(re.findall(r"(?m)^(\d\d)    (.+)$", brief))
    body = (REPORT/"remaining.md").read_text(encoding="utf8")
    work, chapters = read_work(body)
    extended,cases = read_v3(work, body)
    sections.update(extended)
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
    assign_cues(chapters, cues)
    print(len(chapters), "chapter groups,", sum(len(dependencies(r)) for r in work.values()),
          "dependencies in working order")
    states = Counter(c["status"] for c in cues)
    print(len(work), "tasks across", len(sections), "sections", dict(Counter(w["state"] for w in work.values())))
    print(len(cues), "quotes match", dict(states), sum(c["size"] for c in cues), "verified audio bytes")
    revision = re.search(r"Game revision `([0-9a-f]{7,40})`", body).group(1)[:7]
    summary = open_view(work, chapters, cases, revision)
    index = REPORT/"OPEN.md"
    fingerprint = hashlib.sha256()
    for path in (Path(__file__),Path(__file__).with_name("tracker.html"),REPORT/"remaining.md",
                 REPORT/"cast.json",REPORT/"performance.json",REPORT/"captures/handoff.jpg",DOC/"Opening-V3.ass",DOC/"Opening-trial.json",
                 DOC/"Elsewhere-Main-Session.txt",DOC/"Elsewhere-Implementation-Plan-V3.md",ROOT/"src/narrative/lines.js",
                 ROOT/"tools/narrative/voice/checksums.json"):
        fingerprint.update(path.read_bytes())
    summary += "\n<!-- reader inputs " + fingerprint.hexdigest() + " -->\n"
    readers = (REPORT/"Elsewhere-Chapters.html", REPORT/"Elsewhere-Chapters.xlsx")
    def stamped():
        digest = hashlib.sha256()
        for reader in readers:
            digest.update(reader.read_bytes())
        return summary + "<!-- reader outputs " + digest.hexdigest() + " -->\n"
    if not args.sync and (not all(x.exists() for x in readers) or
                          not index.exists() or index.read_text(encoding="utf8") != stamped()):
        raise ValueError("Refresh the open list with python3 tools/narrative/tracker.py --sync")
    for output in ([REPORT] if args.sync else []) + ([args.export] if args.export else []):
        out = output.resolve()
        if any(out.is_relative_to(ROOT/d) for d in ("public", "dist", "dist-game", "src")):
            raise ValueError("Keep the review outside the game")
        out.mkdir(parents=True, exist_ok=True)
        rows = list(work.values())
        status = re.search(r"(?m)^\*\*Review status\*\* (.+)$", body).group(1)
        export_book(out, rows, cues, sections, cast, chapters, revision, status, cases)
        # Local section links travel with the document. Evidence stays in the repository.
        def repo_reference(match):
            label, ref = match.groups()
            return f"{label} (`{(REPORT/ref).resolve().relative_to(ROOT)}`)"
        standalone = re.sub(r"\[([^\]\n]+)\]\((?!#)([^)\n]+)\)", repo_reference, body)
        if out != REPORT:
            (out/"Elsewhere-Chapters.md").write_text(standalone, encoding="utf8")
        template = Path(__file__).with_name("tracker.html").read_text(encoding="utf8")
        image = base64.b64encode((REPORT/"captures/handoff.jpg").read_bytes()).decode("ascii")
        from html import escape
        template = template.replace("/*IMAGE*/", image).replace("/*REVISION*/", revision)
        template = template.replace("/*STATUS*/", escape(status))
        data = json.dumps(dict(rows=rows, cues=cues, sections=sections, chapters=chapters),
                          ensure_ascii=False).replace("<", "\\u003c")
        (out/"Elsewhere-Chapters.html").write_text(template.replace("/*DATA*/", data), encoding="utf8")
    if args.sync:
        index.write_text(stamped(), encoding="utf8")


# Workbook generation is optional. The register checks above need only Python and Node.

def export_book(out, rows, cues, sections, cast, chapters, revision, status, cases):
    from datetime import datetime
    import textwrap
    import xlsxwriter

    wb = xlsxwriter.Workbook(str(out/"Elsewhere-Chapters.xlsx"))
    wb.set_properties({"created": datetime(2000,1,1), "title": "Elsewhere • Narrative production", "subject": "Internal work register"})
    plan, work, dialogue, summary, coverage = [
        wb.add_worksheet(n) for n in ("Chapters", "Work", "Dialogue", "Overview", "Brief")]
    labels = {c["code"]: c["code"] + "  " + c["name"] for c in chapters}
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
    matrix = wb.add_worksheet("V3 cases")
    for sheet in (plan, summary, work, dialogue, coverage, assets, perf, matrix):
        sheet.hide_gridlines(2)
        sheet.set_tab_color(teal if sheet == plan else "#79A29D")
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
    task_rows = [[r["id"], r["priority"], r["state"], labels[r["chapter"]], r["title"], r["owner"], r["stream"],
                  ", ".join(r["sections"]), r["dependencies"], r["evidence"], r["acceptance"],
                  r["inspect"], r["closure"], r["files"], r["cost"], r["phase"], r["change"], r["checks"],
                  ", ".join(r["cases"])] for r in rows]
    table(work, "01    /    Work in chapter order", "Filter by chapter in D. V3 phase, change, tests and case IDs are in P–S. Save approved edits in remaining.md.",
          ["ID", "Priority", "State", "Chapter", "Item", "Owner", "Stream", "Brief §", "Needs", "Evidence and gap",
           "To close", "Inspect", "Result / build / evidence", "Changed files", "Cost or budget", "V3 phase", "V3 change", "Test evidence", "V3 cases"],
          task_rows, [13, 13, 15, 28, 37, 19, 23, 14, 23, 53, 61, 37, 36, 29, 32, 14, 45, 46, 34])
    work.data_validation(3, 2, len(rows)+2, 2, {"validate": "list", "source": list(STATES)})
    work.data_validation(3, 1, len(rows)+2, 1, {"validate": "list", "source": ["P0", "P1", "P2"]})
    highlight(work, 1, len(rows), {"P0": red, "P2": blue})
    highlight(work, 2, len(rows), dict(zip(STATES, (red, gold, gold, blue, mint))))
    table(dialogue, "02    /    Dialogue and takes", "IDs follow the game manifest. Seconds are scheduled cue lengths. An unrecorded MP3 is a target filename only.",
          ["Cue", "Scene", "State", "Chapter", "Work ID", "Speaker", "Exact line", "Direction",
           "Seconds", "File or target", "Bytes", "Take notes"],
          [[c["id"], c["group"], c["status"], labels[c["chapter"]], c["task"], c["speaker"], c["text"], c["direction"],
            c["seconds"], c["id"]+".mp3", c["size"] or "", ""] for c in cues],
          [13, 25, 20, 28, 14, 23, 59, 42, 13, 22, 13, 35])
    highlight(dialogue, 2, len(cues), {"Recorded": mint, "Caption only": gold})
    table(coverage, "03    /    Full brief coverage",
          "Each section lists every applicable work ID. A task that spans sections is counted only once in Work.",
          ["Section", "Brief", "Work IDs"],
          [[n, title, "   ".join(r["id"] for r in rows if n in r["sections"])]
           for n, title in sections.items()], [15, 50, 74])

    work_rows = {r["id"]: i for i, r in enumerate(rows, 4)}
    table(matrix, "V3    /    Acceptance cases", "Open a Work ID for the full criteria. Scope records what was exercised. An item can require further review.",
          ["Case","Exercise","Work ID","Scope","Evidence","Result and remaining check"], cases, [24,45,14,19,39,68])
    for index, (_, _, key, *_) in enumerate(cases, 3):
        matrix.write_url(index, 2, f"internal:Work!A{work_rows[key]}", link, key)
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
    summary.merge_range("A2:G2", f"Private story details   •   Game {revision}   /   Brief ae79e45   •   Status reflects the reviewed build", sub)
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
            formula = f"=COUNTIFS(Work!G4:G{last},A{i},Work!C4:C{last},{col}5)"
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
            "Use Chapters to plan the review. Players can decline any lift and explore in their own order.",
            f"{len(cues)} cues match the script. {sum(c['recorded'] for c in cues)} MP3 files verified. The remaining lines have timed captions.",
            "Fix has a specific failure. Missing lacks an asset. Partial needs work. Verify requires evidence. Close only after recording the result.",
            status,
            "The source is docs/elsewhere-narrative/progress/remaining.md. Copy any workbook edits back before regenerating."
    ], end+6):
        summary.merge_range(f"A{i}:G{i}", text, sub)
        summary.set_row(i-1, 35)
    # Only Work has editable task states. The plan points to those same rows.
    voice_rows = {c["id"]: i for i, c in enumerate(cues, 4)}
    by_id = {r["id"]: r for r in rows}
    plan_rows = [[labels[c["code"]], "", "", "", "", "", c["start"], c["check"],
                  ", ".join(c["related"]) or "–", c["result"]] for c in chapters]
    table(plan, "ELSEWHERE    /    Chapter plan",
          "Select a chapter or its cue count. Change State in Work to update the totals. Record the chapter check in J.    •    Internal story details",
          ["Chapter", "Open", "Closed", "Next ID", "Cues", "To record", "Where to start",
           "Chapter check", "Related IDs", "Check evidence / build"], plan_rows,
          [33, 11, 12, 15, 11, 14, 47, 53, 23, 30])
    chapter_link = style(bg_color="#DCEAE6", font_color="#175550", underline=1, bold=True, indent=1)
    for i, ch in enumerate(chapters, 4):
        ids = ch["items"]
        live = [s for s in ids if by_id[s]["state"] != "Closed"]
        first = live[0] if live else ids[0]
        plan.write_url(f"A{i}", f"internal:Work!A{work_rows[first]}", chapter_link, labels[ch["code"]])
        for col, test, cached in (("B", "<>Closed", len(live)), ("C", "Closed", len(ids)-len(live))):
            formula = f'=COUNTIFS(Work!D4:D{last},A{i},Work!C4:C{last},"{test}")'
            plan.write_formula(f"{col}{i}", formula, total if col == "B" else centre, cached)
        next_id = '"Review"'
        for key in reversed(ids):
            test = f'COUNTIFS(Work!A4:A{last},"{key}",Work!C4:C{last},"Closed")'
            next_id = f'IF({test}=0,"{key}",{next_id})'
        plan.write_formula(f"D{i}", "="+next_id, centre, live[0] if live else "Review")
        lines = ch["cues"]
        if lines:
            plan.write_url(f"E{i}", f"internal:Dialogue!A{voice_rows[lines[0]]}", link, str(len(lines)))
        else:
            plan.write(f"E{i}", "–", centre)
        missing = sum(not c["recorded"] for c in cues if c["chapter"] == ch["code"])
        plan.write(f"F{i}", missing, centre)
    last_ch = len(chapters)+3
    plan.write(f"A{last_ch+1}", "All chapters and reviews", heading)
    closed = sum(r["state"] == "Closed" for r in rows)
    for col, count in (("B", len(rows)-closed), ("C", closed), ("F", sum(not c["recorded"] for c in cues))):
        plan.write_formula(f"{col}{last_ch+1}", f"=SUM({col}4:{col}{last_ch})", total, count)
    plan.write(f"E{last_ch+1}", len(cues), total)
    plan.set_row(last_ch, 28)
    wb.close()


if __name__ == "__main__":
    main()
