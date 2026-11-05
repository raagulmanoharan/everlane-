# Elsewhere: why was the grass shivering?

[Download the reel](elsewhere-grass-60s.mp4?raw=true).

60 seconds · 1080 × 1920 · 30 fps · H.264/AAC · 29 MB.

The story follows the grass-wind correction in commit `794e511`: weather-dependent speed multiplied by absolute elapsed time made the original sway jump in phase. The replacement keeps time continuous, changes bend strength with the wind, and gives neighbouring tufts a shared travelling gust.

The video uses actual production grass geometry, materials and old/new shader code in clearly labelled isolated test scenes, plus the checked-in matched comparison clips. The closing roadside view is an actual game still with editorial camera movement. Diagrams and code overlays explain the technique; this is not a hardware frame-rate demonstration.

Narration uses the user-selected local stock Kokoro `am_michael` voice. The ambience is rendered from the game's original weather synthesizer; no broadcaster music or voice cloning is used. Existing [asset credits](../../ASSET-CREDITS.md) apply to the source game assets.

The exported file was fully decoded and checked: 1,800 frames, exactly 60.000 seconds, no decode errors or detected black segments, -14.7 LUFS integrated loudness and -1.4 dBFS true peak. Exported story frames were visually inspected. Audio was measured, not independently auditioned in this session.

SHA-256: `a008543f597ba8adca68c75e4fae71e10dce7f96a168be19197f2994945ec7e6`.
