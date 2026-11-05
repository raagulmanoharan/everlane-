# Audit validation

Baseline: `9c3e639d6a157f8b3a5051f06b19e5a581987283`. Remote main matched when checked through `git ls-remote`; no reset/pull or source modification was needed.

## Sharing this handoff

Only PLAN.md, BACKLOG.json and VALIDATION.md are included in the planning commit. The uploaded book PDF and ignored artifacts/pattern-audit/ captures, OCR, helpers and raw logs are local to the audit workspace and are not included in Git. A new session should use the recorded findings as historical evidence, regenerate current captures and rerun relevant checks. If it needs the original PDF, obtain the user-provided attachment rather than assuming the workspace path exists.

## Passed in this audit

- `npm ci --no-audit --no-fund`: locked dependency installation using Node 24.22.1, npm 11.9.0. The command sandbox could not reach the proxy; permitted execution outside that sandbox succeeded with TLS verification retained.
- `npm test`: all **70 quick checks passed**, including atlas/graph, districts, streaming, road surface physics, lighting, camera transitions, phone-controller logic, interface settings and photography logic. These are not substitutes for native browser interaction or external service availability.
- `npm run build`: passed. Vite emitted its large-chunk warning; no bundle splitting was performed in an audit task.
- `node tests/road-engineering-driving.mjs`: **12 continuous Jolt drives passed**, **3.9276 km**, maximum centreline error **0.2566 m**, **zero recoveries**, **zero emergency collision builds**. Covers four urban flyover ramp drives plus eight track-entry/return drives.
- Published-atlas adaptation of `tests/connected-campus-driving.mjs`, `keeper_pier`: both directions passed, each **1.865 km** through highway/main/campus/exit. Maximum tracking error **0.630 m**. No recovery. Minimum chassis-road clearance about **0.907 m**.
- Same published-atlas adaptation, `north_observatory`: both directions passed, each **2.604 km**, highway/main/campus/exit including hall interior. Maximum error **0.567 m**. No recovery. Minimum chassis-road clearance about **0.907 m**. Existing deliberate interior-recovery scenario also completed; it is separate from the uninterrupted drives.

The original campus test constructs a legacy authoring world. The temporary audit adaptation instead supplied `readAtlas()`, the published atlas seed and `createCountyRoute(atlas)` to the world; it retained the existing physics/controller/assertions. It changed no tracked test or application file. The helper and raw logs are retained under ignored `artifacts/pattern-audit/`.

Each campus-direction drive records **one startup emergency collider build**, and the total remains one after travel. Thus no additional emergency build occurred during the continuous drive. Do not report these as zero total emergency builds. CPU slice timings were collected under concurrent software rendering and do not establish hardware frame-rate performance.

## Source and historical visual review

Inspected the checked-in county map and Mere City flyover image plus 22 historical destination/approach images. Those demonstrate previous appearance; they are not all current-frame evidence. Source/atlas coverage includes all twelve survey destinations and all thirteen districts. Detailed fresh driving coverage is selective, as listed above.

The uploaded scanned PDF was OCR-extracted across all 313 supplied pages. Its full index and selected chapter bodies confirm it is a selection, not every chapter of the complete book. `PLAN.md` identifies the relevant chapters and PDF page references. OCR may contain typographical errors and is a reading aid, not a new authoritative edition.

## Not established by these checks

- Unassisted player recognition of entrances, public/service areas and stopping places.
- Every approach in every weather state or every one of the county's roads.
- Radio stream availability or phone pairing over external infrastructure.
- Native browser photo capture/storage persistence after the proposed redesign.
- Hardware FPS parity, a complete world-authoring suite, or restored fresh-environment behaviour.

The implementation plan explicitly makes these acceptance work where applicable. No visual assets or application code were changed, and no branch was merged or deployment performed.

## Fresh browser evidence and limitations

The first multi-site capture attempt crashed while returning full QA world objects. A retry used bounded return data and reached gameplay; it produced `artifacts/pattern-audit/keeper_pier-wide.jpg`, which was inspected. Later destination surveying was too slow to finish reliably and the audit harness was stopped. A separate native-view capture reached live frames and stopped the animation loop; its screenshot outcome is recorded below. These failures do not establish a production crash or a performance result: software WebGL, QA relocation, serialization and capture overhead were involved. They do prevent a claim of fresh visual coverage for all twelve locations.

The fresh lighthouse frame shows nonwinter ground and water, the tower backed by a rising dark hillside, a quay, foreground shelter and paths. Its frozen QA view has reveal/dither detail, so it is not a clean material-quality or fully settled streaming acceptance image. The plan calls for a proper driver-level sightline review rather than declaring a shader defect.

The bounded native capture completed successfully: `native-initial.png` shows the real cockpit and initial road in overcast, nonwinter conditions. `native-map.png` is misleadingly named by the helper: it shows the **pause menu**, not the county map, because Escape opens that menu. Both were inspected. Fresh county-map interaction was not validated; county-map layout assessment uses the checked-in map plus current atlas data. Do not cite the pause image as a map capture. External HTTPS services were deliberately stubbed in browser auditing, so radio streaming and phone pairing remain unverified.
