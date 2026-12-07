"""Build an offline, self-contained evidence review. No hosted dependencies."""
from pathlib import Path
import base64
import gzip
import html
import json

root = Path(__file__).resolve().parents[1]
plan = root / 'docs/plans/cinematic-quality'
evidence = plan / 'evidence/continuation'
backlog = json.loads((plan / 'BACKLOG.json').read_text())

def image_uri(path):
    return 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode()

def comparison(title, before, after, caption):
    return f'''<section><h2>{html.escape(title)}</h2><div class="comparison">
<img src="{image_uri(before)}" alt="Before: original texture delivery">
<div class="after"><img src="{image_uri(after)}" alt="After: candidate compressed texture delivery"></div>
<span class="label original">Original</span><span class="label candidate">Candidate</span>
</div><label class="slider">Reveal candidate<input type="range" min="0" max="100" value="50" aria-label="Reveal candidate: {html.escape(title)}"></label>
<p>{html.escape(caption)}</p></section>'''

panels = comparison('Mere City — native cockpit', plan / 'evidence/foundation/final-native.png', evidence / 'city-compressed.png', 'Same source artwork, dimensions, native camera and output. Tracked texture allocation: 402.9 → 296.2 MiB (106.6 MiB lower). This is memory preservation work, not a new cinematic art pass.')
panels += comparison('Forest road — rain at dusk', evidence / 'forest-before.png', evidence / 'forest-after.png', 'Tracked texture allocation: 318.5 → 243.9 MiB (74.6 MiB lower). Visible pale distant foliage and thin crowns remain defects to resolve. The opening has not elapsed long enough to judge mature windshield wetness. Asynchronous geometry allocations differ slightly; this is not an FPS comparison.')
columns = ''
for state, title in [('done', 'Accepted tasks'), ('in_progress', 'Implemented / partial'), ('queued', 'Still gated / queued')]:
    tasks = [t for t in backlog['tasks'] if t['status'] == state]
    cards = ''
    for task in tasks:
        body = task.get('evidence', task['work'])
        criteria = ''.join('<li>' + html.escape(a) + '</li>' for a in task['acceptance'])
        cards += f'<details><summary><b>{task["id"]}</b> {html.escape(task["title"])}</summary><p>{html.escape(body)}</p><p>Gate {task["gate"]}; dependencies: {", ".join(task["depends_on"]) or "none"}.</p><ul>{criteria}</ul></details>'
    columns += f'<div class="column"><h3>{title} · {len(tasks)}</h3>{cards}</div>'
checks_path = evidence / 'checks.json'
checks = json.loads(checks_path.read_text()) if checks_path.exists() else {'status': 'Broad checks still running; do not infer a pass.'}
check_text = html.escape(json.dumps(checks, indent=2))
page = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Everlane — cinematic quality review</title>
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#12171d;color:#e5e9ed;line-height:1.55}*{box-sizing:border-box}body{margin:0 auto;max-width:1160px;padding:30px 22px 60px}h1{font-size:clamp(1.8rem,5vw,3rem);line-height:1.12;max-width:800px}h2{font-size:1.35rem;margin-top:0}h3{font-size:1rem}p{max-width:85ch;color:#bec8d0}small{color:#a7b5bf}.status{display:inline-block;border:1px solid #b89357;padding:5px 12px;color:#efd0a1;border-radius:30px}section{margin:28px 0;padding:22px;background:#1b232c;border:1px solid #35414d;border-radius:14px}.comparison{position:relative;aspect-ratio:16/9;overflow:hidden;background:black}.comparison>img,.after img{display:block;width:100%;height:100%}.after{position:absolute;inset:0;clip-path:inset(0 50% 0 0)}.label{position:absolute;top:12px;background:#080b0fd9;border-radius:4px;padding:5px 9px;font-size:12px}.original{right:12px}.candidate{left:12px}.slider{display:flex;align-items:center;gap:16px;font-size:13px;margin-top:12px}.slider input{flex:1;min-width:40px;accent-color:#adcbd5}table{width:100%;border-collapse:collapse;font-size:.92rem}td,th{padding:10px;text-align:left;border-bottom:1px solid #37424b}.table{overflow:auto}.board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.column{min-width:0}details{background:#101820;border:1px solid #384754;border-radius:8px;padding:12px;margin:10px 0}summary{cursor:pointer;font-size:14px}summary b{color:#9bc5d8}details p,details li{font-size:13px}pre{overflow:auto;font-size:12px;color:#bfd0dc}a{color:#b5d5e9}li{margin:7px 0}.limits{border-left:4px solid #c3a36e;padding-left:18px}@media(max-width:760px){body{padding:22px 12px 44px}section{padding:15px}.board{grid-template-columns:1fr}.comparison .label{font-size:10px;padding:3px 6px;top:7px}}
</style><header><small>EVERLANE · 7 DECEMBER 2026 · CONTINUATION</small><h1>Cinematic quality: implementation and evidence</h1><span class="status">Not release-qualified</span><p>Real game captures and measured work. No concept imagery, external image dependencies or live-site claims. This file works offline; it is not a deployed game.</p></header>
<section class="limits"><h2>What this evidence establishes</h2><p>The native WebGPU game boots and renders with 16 original-size compressed textures, with no compressed-texture fallbacks in these captures. The images are 640 × 360 diagnostics from Chromium using SwiftShader. They do not establish hardware FPS, 1080p visual quality, a complete rendered drive or hour-long stability.</p><p>No merge or deployment. Default texture delivery and the selected immutable road atlas remain unchanged. The candidate is explicitly opt-in via <code>?textures=compressed</code>.</p></section>'''
page += panels
page += '''<section><h2>Continuous driving and remaining hitches</h2><div class="table"><table><thead><tr><th>Matched 301 m CPU drive</th><th>Foundation</th><th>Continuation</th></tr></thead><tbody><tr><td>World update p95 / p99</td><td>10.0 / 19.6 ms</td><td>9.8 / 17.9 ms</td></tr><tr><td>Driving events &gt;50 ms</td><td>2</td><td>2</td></tr><tr><td>Queue drain wall time</td><td>16.7 s</td><td>11.0 s</td></tr><tr><td>Maximum drain update</td><td>122.2 ms</td><td>102.8 ms</td></tr><tr><td>Near-road gaps / recoveries</td><td>0 / 0</td><td>0 / 0</td></tr><tr><td>Final terrain tiles / tree records</td><td>81 / 525</td><td>81 / 525</td></tr></tbody></table></div><p>One matched pair, with actual Jolt controls and full world generation but no rendering. Scheduling completed slightly different work. These are CPU update timings, not game FPS. Hitches still fail the target. An additional coordinate cache made the measurements worse and was removed.</p><p>Keeper Pier, Old-growth Grove and Return Crossing passed entry → photo-spur/apron stop → reverse → exit in both directions: about 12.8 km of ordinary-control production physics and zero recoveries. These are not rendered journey or saved-photo passes.</p></section>
<section><h2>What remains</h2><ul><li>Reproduce minutes-later degradation, prove five-loop allocation stability, then qualify native 45–60 minute driving on actual supported GPUs.</li><li>Finish regional opening, staged GPU publication and predictive visibility. The conservative package prototype only removes 0.41 MiB from the compressed manifest; it does not solve the large safety payload.</li><li>Complete the city stopping circuit and all four rendered pilots; then execute the remaining material, vegetation, lighting, fog, windshield/rain, audio and handling work under their budgets.</li><li>Qualify the curved atlas and Second Bell separately. Extend to the rest of the county only after pilot gates.</li><li>Open the private <a href="https://chatgpt.com/space/page_bdf78c60276c81919f5122f3f2e8858d">review Page</a> for persistent captures and the task board. Page/file access was verified; actual phone-client rendering was not manually tested.</li></ul></section>'''
page += f'<section><h2>Complete task board</h2><p>All 30 items remain visible. “Partial” does not mean its acceptance gate passed.</p><div class="board">{columns}</div></section>'
page += f'<section><h2>Validation receipt</h2><details><summary>Exact checks and failures</summary><pre>{check_text}</pre></details><p>Source baseline: main 783a59e; foundation 60ff8c5. Active branch: feat/cinematic-quality-continuation. Selected county: 269e4d3d…b26800. Raw reports remain alongside this file in the repository.</p></section>'
page += '''<script>document.querySelectorAll('.slider input').forEach(input=>{input.addEventListener('input',()=>{input.closest('section').querySelector('.after').style.clipPath='inset(0 '+(100-Number(input.value))+'% 0 0)';});});</script></html>'''
(plan / 'REVIEW.html').write_text(page)
print(json.dumps({'file': str(plan / 'REVIEW.html'), 'bytes': len(page.encode()), 'comparisons': 2, 'tasks': len(backlog['tasks']), 'externalDependencies': 0}))
