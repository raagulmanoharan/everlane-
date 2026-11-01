# Driving smoothness investigation

Baseline: `16ad250`, seed `evergreen`. Measurements below were taken in the
managed cloud environment, not on a Mac GPU. Browser streaming profiles do not
render WebGL or model a real driving frame; Node physics timings are CPU-only.

## Forest reserve transitions

The distant forest previously switched both buffers in one update. The reserve
probe found 711–1,253 new tree cards at each of five 128 m shifts; 79–120 were
within 650 m of the simulated car. This is root distance, not proof that the
cards were inside the camera view.

Retained trees now appear only once through the handoff. Arriving and departing
cards use complementary screen-space coverage over 0.65 seconds, while the
existing height fog still applies. No tree placements or fog density change.
The previous reserve remains visible during the handoff; no new build can
overwrite it until the transition ends. During that interval the forest uses
two draw calls instead of one, and common old cards are clipped in the vertex
shader. Mac GPU cost and real-world visibility still need verification.

The WebGL `forest-handoff` check covers the start, midpoint and end with height
fog, retained trees, reversal while building, movement during a transition and
preload completion. `tree-reveal` and `tree-shadow-shader` also passed.

## Main-thread vegetation

Understory placement and instance creation now yield during chunk building;
chunks remain unpublished until complete. A ten-chunk real-World browser CPU
probe produced identical plant counts and instance-data hashes before and after.
The slowest sampled single call was 4.1 ms before and the slowest individual
resumed slice was 0.8 ms after. These are single diagnostic runs with coarse
browser timing, not a frame-rate or total-work comparison. Incremental work may
take more frames to complete. The progress test covers suspension and cleanup
of a partially built chunk.

## Collision preparation

Jolt mesh settings and inactive collision bodies are prepared across physics
steps. The current collision set remains active until the full replacement is
ready, when it is published between physics steps. Cancellation destroys
unpublished bodies. The existing emergency synchronous path remains for a
missing or dangerously distant collision surface.

Two 400 m fixed-step Node driving probes recorded 4 and 3 collision-rebuild
steps above 8 ms before, versus none in those categories afterward. Other slow
steps remained, including candidate maxima around 9 ms, and p95 was not lower
in these small runs. This does not establish a Mac frame-time gain. Collision
staging, a 1.2 km road drive, recovery and lake-bridge checks exercise safety.
The first complete world-suite run stalled on the keeper-pier route near 589 m;
the full rerun passed, as did two isolated candidate and two unchanged-baseline
keeper-pier runs. This route had shown the same intermittent stall before this
change. The cause is not established, and the passing reruns do not rule it out.

## Streaming and next measurement

Two 700 m browser CPU sweeps recorded p95 world-update times of 5.1 and 5.7 ms
before, and 5.7 and 5.8 ms after. Maximums ranged from 20.9–25.3 ms before and
19.7–22.5 ms after. The runs use time budgets and finish differing amounts of
work; these numbers do not establish an overall improvement. All sampled nearby
coverage checks remained complete, but occasional slow updates remain.

Reproduce the probes with `tools/profile-forest-reserve.mjs`,
`tools/profile-understory.cjs`, `tools/profile-streaming.cjs` and
`tools/profile-physics-hitches.mjs`. Browser scripts use the managed
Chromium/Playwright paths and a running local Vite server. For the actual laptop,
use [MAC-PROFILING.md](MAC-PROFILING.md) and capture a performance trace while
the reported hitch occurs. Do not interpret these cloud timings as Mac FPS or a
guarantee that all scenery pop-in and freezes are eliminated.
