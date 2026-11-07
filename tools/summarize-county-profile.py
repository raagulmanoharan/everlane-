"""Summarize diagnostic Chrome main-thread samples, retaining served source lines."""
import bisect
import collections
import json
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path(sys.argv[1])
report = json.loads((root / "report.json").read_text())


def location(frame):
    url = frame.get("url", "")
    served = unquote(urlsplit(url).path) if url.startswith(("http:", "https:")) else url
    return {
        "function": frame.get("functionName") or "(anonymous)",
        "path": served or "V8/runtime",
        "servedLine": frame.get("lineNumber", -1) + 1,
        "servedColumn": frame.get("columnNumber", -1) + 1,
        "url": url,
    }


def summarize(filename, navigation_start=None, stages=None):
    profile = json.loads((root / filename).read_text())
    nodes = {n["id"]: n for n in profile["nodes"]}
    parent = {}
    for node in nodes.values():
        for child in node.get("children", []):
            parent[child] = node["id"]
    info = {i: location(n["callFrame"]) for i, n in nodes.items()}
    key = {i: (v["function"], v["path"], v["servedLine"], v["servedColumn"]) for i, v in info.items()}
    frames = {key[i]: v for i, v in info.items()}
    chains = {}
    for i in nodes:
        chain, current = [], i
        while current in nodes:
            chain.append(current)
            current = parent.get(current)
        chains[i] = chain
    own = collections.defaultdict(float)
    inclusive = collections.defaultdict(float)
    own_node = collections.defaultdict(float)
    inclusive_node = collections.defaultdict(float)
    phase_own = collections.defaultdict(lambda: collections.defaultdict(float))
    phase_inclusive = collections.defaultdict(lambda: collections.defaultdict(float))
    stage_times = [s["ms"] for s in stages or []]
    sampled_ms = 0
    invalid_deltas = 0
    invalid_delta_ms = 0
    timestamp = profile["startTime"]
    samples = profile.get("samples", [])
    deltas = profile.get("timeDeltas", [])
    if len(samples) != len(deltas):
        raise ValueError("Sample/delta counts differ; refusing approximate durations")
    for i, delta in zip(samples, deltas):
        timestamp += delta
        if delta < 0:
            invalid_deltas += 1
            invalid_delta_ms += -delta / 1000
            continue
        if i not in nodes:
            continue
        ms = delta / 1000
        sampled_ms += ms
        own[key[i]] += ms
        own_node[i] += ms
        seen = set()
        for ancestor in chains[i]:
            inclusive_node[ancestor] += ms
            if key[ancestor] not in seen:
                inclusive[key[ancestor]] += ms
                seen.add(key[ancestor])
        if navigation_start is not None and stage_times:
            local_ms = (timestamp - navigation_start * 1_000_000) / 1000
            index = bisect.bisect_right(stage_times, local_ms) - 1
            phase = stages[index]["stage"] if index >= 0 else "module-imports-and-bootstrap"
            phase_own[phase][key[i]] += ms
            for k in seen:
                phase_inclusive[phase][k] += ms

    def ranked(values, count=20, phase_self=None, phase_inclusive=None):
        self_values = own if phase_self is None else phase_self
        inclusive_values = inclusive if phase_inclusive is None else phase_inclusive
        return [
            {**frames[k], "selfMs": self_values.get(k, 0), "inclusiveMs": inclusive_values.get(k, 0), "rankedMs": ms}
            for k, ms in sorted(values.items(), key=lambda item: item[1], reverse=True)[:count]
        ]

    hot_stacks = []
    for i, ms in sorted(own_node.items(), key=lambda item: item[1], reverse=True)[:25]:
        hot_stacks.append({
            "selfMs": ms,
            "inclusiveMs": inclusive_node[i],
            "stack": [info[n] for n in reversed(chains[i])],
        })
    phases = {}
    for phase, values in phase_own.items():
        phases[phase] = {
            "sampledMs": sum(values.values()),
            "topSelf": ranked(values, 10, values, phase_inclusive[phase]),
            "topInclusive": ranked(phase_inclusive[phase], 10, values, phase_inclusive[phase]),
        }
    return {
        "file": filename,
        "profileWallMs": (profile["endTime"] - profile["startTime"]) / 1000,
        "sampledMs": sampled_ms,
        "samples": len(samples),
        "nodes": len(nodes),
        "invalidNegativeDeltas": invalid_deltas,
        "invalidNegativeDeltaMagnitudeMs": invalid_delta_ms,
        "topSelf": ranked(own),
        "topInclusive": ranked(inclusive),
        "hotStacks": hot_stacks,
        "sampledPhases": phases,
    }


stages = report.get("startupStages", [])
phase_wall = []
for a, b in zip(stages, stages[1:]):
    phase_wall.append({"stage": a["stage"], "startMs": a["ms"], "endMs": b["ms"], "wallMs": b["ms"] - a["ms"]})
result = {
    "kind": "Diagnostic main-thread statistical CPU samples, not hardware FPS or primary comparison",
    "sourceSha256": report["sourceSha256"],
    "sourceStable": report.get("sourceUnchanged"),
    "sourceLines": "One-based served-module locations. Vite/dependency bundles may require source-map resolution before treating these as repository line numbers.",
    "startupPhaseWallMs": phase_wall,
    "profiles": {},
    "coarseSweepPhaseMs": report.get("result", {}).get("phaseMs"),
}
for filename, startup in [("startup-cpu-profile.json", True), ("cpu-profile.json", False)]:
    if (root / filename).exists():
        result["profiles"]["startup" if startup else "sweep-and-drain"] = summarize(
            filename,
            report.get("startupCpuTrace", {}).get("navigationStartSeconds") if startup else None,
            stages if startup else None,
        )
(root / "cpu-hotspots.json").write_text(json.dumps(result, indent=2) + "\n")
for name, profile in result["profiles"].items():
    print(name, "wall_ms", round(profile["profileWallMs"], 1), "sampled_ms", round(profile["sampledMs"], 1))
    print("SELF")
    for row in profile["topSelf"][:12]:
        print(f"{row['selfMs']:.1f} ms self; {row['inclusiveMs']:.1f} ms incl; {row['path']}:{row['servedLine']} {row['function']}")
    print("INCLUSIVE")
    for row in profile["topInclusive"][:12]:
        print(f"{row['selfMs']:.1f} ms self; {row['inclusiveMs']:.1f} ms incl; {row['path']}:{row['servedLine']} {row['function']}")
print("STARTUP PHASES")
for phase in phase_wall:
    print(phase["stage"], round(phase["wallMs"], 1), "ms")
