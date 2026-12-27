# The Minute You Keep

This is the V7 review material for Elsewhere. The report contains spoilers for all five chapters.

Open [index.html](index.html) locally in Chrome for the illustrated report with recordings. The [PDF edition](Elsewhere.pdf) includes clickable media links while the private screening server is available. In a local copy the short videos and isolated dialogue tracks are in [clips](clips) and [audio](audio). The two hour-long recordings stay on the private preview server.

## Play from a source checkout

Use Node 24. From the root of the implementation branch run the commands below.

```sh
npm ci
npm run build:game
node node_modules/vite/bin/vite.js preview --outDir dist-game --host 127.0.0.1 --port 4173
```

Open [the V7 story](http://127.0.0.1:4173/?story=v7&mode=elsewhere) in Chrome. Choose Story Mode, enable sound and keep the tab active. The opening hands over after about 40 seconds. Drive with the arrow keys or WASD. Use Space for the handbrake, C for the camera and M for the map. Return to the same origin in the same browser profile for Continue.

The default story and its saves remain separate. A desktop without a WebGPU adapter can use [compatibility mode](http://127.0.0.1:4173/?story=v7&mode=elsewhere&graphics=safe). For the standalone game ZIP follow the included START.txt instead.

## Evidence

[Current register](../STATUS.md) · [Checkpoint index](../evidence/checkpoints.md) · [Independent agent reviews](../evidence/review-ledger.md) · [Two real-time runs](../evidence/real-time.md) · [Media inventory](../evidence/screening.json).

The synthetic cast and character work are provisional. Performance on the target MacBook and unbriefed human play remain open. All recordings are identified in the report as live captures, fixed-step game studies, or separate dialogue stems.
