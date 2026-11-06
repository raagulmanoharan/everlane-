"""Read-only atlas evidence for the November 2026 pattern-language review.

Diagrams are measured plans, never gameplay captures or proposed game assets.
Requires the preserved candidate atlas at CANDIDATE for the separate comparison.
"""
import collections
import gzip
import hashlib
import json
import math
import os
import pathlib
import subprocess

os.environ.setdefault("MPLCONFIGDIR", "/tmp/everwild-matplotlib")
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.patches import Ellipse, Rectangle
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/plans/pattern-language-audit/evidence/current-review-2026-11-06"
ACTIVE = ROOT / "public/world/mere-v2"
CANDIDATE = ROOT / "artifacts/pattern-language-pilots-2026-11-05/pilot-design-r2/atlas"
if "COUNTY_ASSET_ROOT = '/world/mere-v2'" not in (ROOT / "src/county-release.js").read_text():
    raise SystemExit("Active atlas changed: update the review inputs before reusing this evidence tool.")
if not (CANDIDATE / "manifest.json.gz").exists():
    raise SystemExit("The preserved pilot-design-r2 candidate is required for the comparison; do not substitute the active atlas.")
OUT.mkdir(parents=True, exist_ok=True)


def read_json(path):
    return json.loads(gzip.decompress(path.read_bytes()) if path.suffix == ".gz" else path.read_bytes())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


m = read_json(ACTIVE / "manifest.json.gz")
sites = read_json(ACTIVE / "sites.json")
layout = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", """
import {CAMPUS_LAYOUTS} from './src/authored-campus-layouts.js';
import {coastlinePoints} from './src/county-coast.js';
import {COUNTY} from './src/county-config.js';
console.log(JSON.stringify({layouts:CAMPUS_LAYOUTS,
  coastline:coastlinePoints(COUNTY.bounds.minZ,COUNTY.bounds.maxZ,128)}));
"""], cwd=ROOT, text=True))
cm = read_json(CANDIDATE / "manifest.json.gz")
cs = read_json(CANDIDATE / "sites.json")
points = np.concatenate([np.frombuffer(gzip.decompress((ACTIVE / name).read_bytes()), dtype="<f4")
                         for name in m["buffers"]["roads"]]).reshape(-1, 8)
trunk = np.frombuffer((ACTIVE / "trunk.bin").read_bytes(), dtype="<f4").reshape(-1, 3)
trunk_z = m["trunk"]["minZ"] + np.arange(len(trunk)) * m["trunk"]["step"]
xs, zs = [s["x"] for s in sites], [s["z"] for s in sites]
bounds = m["bounds"]
site_bounds = {"minX": min(xs), "maxX": max(xs), "minZ": min(zs), "maxZ": max(zs)}
box_area = (max(xs) - min(xs)) * (max(zs) - min(zs)) / 1e6

rows = []
for s in sites:
    edges = {e["id"]: e for e in s["journey"]["edges"]}
    itinerary = s["journey"]["primaryItinerary"]
    joins = []
    for a, b in zip(itinerary, itinerary[1:]):
        p = edges[a["edge"]]["points"][-1 if a["direction"] > 0 else 0]
        q = edges[b["edge"]]["points"][0 if b["direction"] > 0 else -1]
        joins.append({"from": a["edge"], "to": b["edge"],
                      "horizontalGapMetres": math.hypot(p["x"]-q["x"], p["z"]-q["z"]),
                      "verticalGapMetres": abs(p["y"]-q["y"])})
    rows.append({"id": s["id"], "name": s["name"], "address": {k: s[k] for k in ["x", "y", "z"]},
                 "approachMetres": edges["main"]["length"],
                 "primaryRouteMetres": sum(edges[p["edge"]]["length"] for p in itinerary),
                 "primaryItinerary": itinerary, "joins": joins,
                 "photoEdge": "photo" in edges,
                 "hallOnCampusRoute": "hall" in layout["layouts"][s["id"]],
                 "junctionCount": len(s["journey"]["junctions"]),
                 "clues": [c["id"] for c in m["clues"] if c["siteId"] == s["id"]]})

summary = {
    "kind": "Fresh read-only atlas/code measurements; not a human wayfinding or rendered-drive pass",
    "date": "2026-11-06",
    "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
    "mainCommit": subprocess.check_output(["git", "rev-parse", "origin/main"], cwd=ROOT, text=True).strip(),
    "activeRoot": str(ACTIVE.relative_to(ROOT)), "activeManifestSha256": digest(ACTIVE / "manifest.json.gz"),
    "activeSitesSha256": digest(ACTIVE / "sites.json"),
    "candidateRoot": str(CANDIDATE.relative_to(ROOT)), "candidateManifestSha256": digest(CANDIDATE / "manifest.json.gz"),
    "candidateSelectedByGame": False, "activeCivicSpaces": len(m.get("civicSpaces", [])),
    "candidateCivicSpaces": [s["id"] for s in cm.get("civicSpaces", [])],
    "candidateSiteRevisions": {s["id"]: s["pilotRevision"] for s in cs if s.get("pilotRevision")},
    "countyBoundingRectangleKm2": m["statistics"]["countyAreaKm2"],
    "countyAreaNote": "Bounding rectangle includes sea; not measured dry land area.",
    "roads": len(m["roads"]), "nodes": len(m["nodes"]), "districtParcels": len(m["districtLots"]),
    "districts": len(m["districts"]), "roadKinds": dict(collections.Counter(r["kind"] for r in m["roads"])),
    "sampledPathKm": m["statistics"]["roadKilometres"],
    "mileageNote": "Includes junction movements/overlapping representations; not unique road mileage.",
    "secretSiteBounds": site_bounds, "secretSiteBoundingRectangleKm2": box_area,
    "siteRectangleFractionOfCountyRectangle": box_area / m["statistics"]["countyAreaKm2"],
    "clueBounds": {"minX": min(c["x"] for c in m["clues"]), "maxX": max(c["x"] for c in m["clues"]),
                   "minZ": min(c["z"] for c in m["clues"]), "maxZ": max(c["z"] for c in m["clues"])},
    "clueKinds": dict(collections.Counter(c["kind"] for c in m["clues"])), "sites": rows,
}
(OUT / "atlas-review.json").write_text(json.dumps(summary, indent=2) + "\n")

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9})
fig, ax = plt.subplots(figsize=(12, 13), facecolor="#10191d")
ax.set_facecolor("#1b2c32")
coast = np.array(layout["coastline"]) / 1000
land = np.vstack([[bounds["maxX"]/1000, bounds["maxZ"]/1000], coast,
                  [bounds["maxX"]/1000, bounds["minZ"]/1000]])
ax.fill(land[:, 0], land[:, 1], color="#202d29", zorder=0)
for lake in m["lakes"]:
    ax.add_patch(Ellipse((lake["x"]/1000, lake["z"]/1000), lake["rx"]/500, lake["rz"]/500,
                         facecolor="#284a57", edgecolor="none", zorder=1))
for major in [False, True]:
    segments = []
    for r in m["roads"]:
        if (r["kind"] in ["highway", "coast", "arterial"]) != major:
            continue
        q = points[r["start"]:r["start"]+r["count"], :]
        segments.append(q[:, [0, 2]]/1000)
    ax.add_collection(LineCollection(segments, colors="#b5a777" if major else "#6c7974",
                                     linewidths=.65 if major else .22, alpha=.85 if major else .5, zorder=2))
ax.plot(trunk[:, 0]/1000, trunk_z/1000, color="#ced8c6", linewidth=.8, alpha=.9, zorder=3)
for d in m["districts"]:
    ax.text(d["x"]/1000, d["z"]/1000, d["name"], color="#d3dcd4", ha="center", fontsize=8,
            bbox={"facecolor":"#142027", "edgecolor":"none", "alpha":.8, "pad":2}, zorder=4)
rect = Rectangle((min(xs)/1000, min(zs)/1000), (max(xs)-min(xs))/1000, (max(zs)-min(zs))/1000,
                 fill=False, edgecolor="#e7a076", linestyle="--", linewidth=1.2, zorder=5)
ax.add_patch(rect)
ax.scatter([c["x"]/1000 for c in m["clues"]], [c["z"]/1000 for c in m["clues"]],
           s=13, marker="x", color="#b8d8f0", linewidths=.7, zorder=6, label="Existing clue locations")
for i, s in enumerate(sites, 1):
    ax.scatter(s["x"]/1000, s["z"]/1000, s=36, color="#edb990", edgecolor="#17232a", zorder=7)
    ax.annotate(str(i), (s["x"]/1000, s["z"]/1000), xytext=(8, 0), textcoords="offset points",
                color="white", weight="bold", fontsize=9, zorder=8)
ax.set(xlim=(bounds["minX"]/1000, bounds["maxX"]/1000), ylim=(bounds["minZ"]/1000, bounds["maxZ"]/1000),
       aspect="equal", xlabel="World X (km)", ylabel="World Z (km)")
ax.tick_params(colors="#aebcc4")
ax.xaxis.label.set_color("#aebcc4"); ax.yaxis.label.set_color("#aebcc4")
ax.set_title("ACTIVE COUNTY — DESTINATION DISTRIBUTION", color="white", fontsize=16, pad=16)
fig.text(.12, .035, "Fresh measured plan · not a gameplay screenshot · 6,144 km² bounding rectangle includes sea\n"
         "12 frozen destinations occupy a 5.45 × 27.92 km corridor. Blue crosses are clues; gold lines are major routes.",
         color="#bfccd0", fontsize=9)
ax.legend(loc="lower left", facecolor="#25343a", labelcolor="white", edgecolor="none")
fig.savefig(OUT / "county-destinations.png", dpi=160, bbox_inches="tight"); plt.close(fig)

palette = {"main":"#b7a372", "campus":"#66a0ad", "exit":"#6e9876", "photo":"#c27859", "service":"#9b7fa6", "view":"#a7a6a1"}


def site_plan(ax, site, title):
    for edge in site["journey"]["edges"]:
        q = np.array([[p["x"], p["z"]] for p in edge["points"]])
        ax.plot(q[:, 0], q[:, 1], color=palette.get(edge["id"], "grey"), lw=2.8, label=edge["id"])
    l = layout["layouts"][site["id"]]
    if l.get("hall"):
        h=l["hall"]; ax.add_patch(Rectangle((h["x"]-h["width"]/2, h["z"]-h["depth"]/2), h["width"], h["depth"],
                                            facecolor="#dddddd", edgecolor="#777777", zorder=0))
        ax.text(h["x"],h["z"],"HALL",fontsize=7,ha="center")
    photo = site.get("campus", l).get("photo", l["photo"])
    ax.scatter([photo["x"]], [photo["z"]], marker="s", color=palette["photo"], s=22, zorder=5)
    ax.set(xlim=(-180, 210), ylim=(-180, 210), aspect="equal")
    ax.set_title(title, fontsize=9); ax.grid(alpha=.2); ax.tick_params(labelsize=7)


fig, axs = plt.subplots(4, 3, figsize=(12, 15))
for i, (ax, s) in enumerate(zip(axs.flat, sites), 1):
    site_plan(ax, s, f"{i:02d}  {s['name']}")
fig.suptitle("Active site circulation — same 390 × 390 m local window", fontsize=15)
fig.text(.08, .035, "Measured atlas diagrams, not renders. Approach gold · campus blue · exit green · photo spur rust · view grey.\n"
         "Squares: designated photo positions. Grey rectangles: actual hall footprints. Long approaches continue outside frame.\n"
         "Most sites share an approach → perimeter campus road → exit structure; this is connectivity, not proof of intuitive arrival.", fontsize=10)
fig.subplots_adjust(hspace=.33, wspace=.18, top=.94, bottom=.1)
fig.savefig(OUT / "site-circulation.png", dpi=145); plt.close(fig)

fig, axs = plt.subplots(1, 2, figsize=(12, 6))
for ax, source, name in zip(axs, [sites, cs], ["ACTIVE: public route through hall", "CANDIDATE ONLY: front arrival + optional hall"]):
    s = next(s for s in source if s["id"] == "north_observatory")
    site_plan(ax, s, name)
    ax.add_patch(Rectangle((-13.5, -25.5), 27, 25, facecolor="#d9c59c", edgecolor="#887753"))
    ax.text(0,-13,"Reception",ha="center",fontsize=7)
    ax.legend(loc="upper right",fontsize=8)
fig.suptitle("North Meridian Observatory — route hierarchy, not a proposed relocation", fontsize=13)
fig.text(.07,.03,"The candidate is preserved separately and is not selected by src/county-release.js. Both diagrams retain the frozen site address.",fontsize=9)
fig.subplots_adjust(bottom=.12,top=.88,wspace=.18)
fig.savefig(OUT / "north-active-vs-candidate.png", dpi=160); plt.close(fig)
print(json.dumps({"output": str(OUT.relative_to(ROOT)), "sites": len(rows), "siteBoxKm2": round(box_area, 2)}))
