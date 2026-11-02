# Everwild launch Reel

[Download the MP4](everwild-launch-reel.mp4?raw=true) · [Cover image](everwild-launch-reel-cover.jpg) · [Suggested caption](everwild-launch-reel-caption.txt) · [Subtitle file](everwild-launch-reel.srt)

36 seconds · 1080 × 1920 · 9:16 · 30 fps · H.264/AAC.

The Reel includes actual driving, dashboard radio tuning, lighthouse and observatory reveals, the instant camera taking a real photo, and the saved print in the local gallery. Narration and burned-in captions use the creator's casual first-person script. The open-source line describes a plan, not a current license status.

![Reel cover](everwild-launch-reel-cover.jpg)

## Voiceover script

Been building a world you can drive around and explore.

Roads, terrain and towns generate as you go.

Tune the dashboard radio and head into the mist.

Find lighthouses, strange landmarks, and quiet places to stop.

Grab the instant camera, take a photo, and keep it in your gallery.

It's called Everwild, and it runs in your browser.

I want to open-source it so people can build their own worlds too.

Give it a spin on desktop. Link in bio.

## Production notes

- Gameplay source: `ed4208f` on `codex/atmosphere-realism`; no shipping game files changed to make the video. Main was not merged or modified.
- Fresh actual game captures, not generated concept pictures. Capture-only camera/viewport hooks frame the desktop game vertically. The call to action explicitly asks viewers to play on desktop.
- Offline software capture uses earlier existing forest LODs, cached static sun shadows, and reduced internal pixel ratio. The five-second drive is conformed to eight seconds with optical-flow slow motion; slow landmark views reuse unchanged frames. This is an edited launch video, not a hardware FPS demonstration.
- The real radio controller/display uses original local music during capture, rather than recording third-party broadcaster audio. Actual radio state and photo-save evidence are retained in the capture report.
- Voiceover: stock Kokoro `am_michael`; no user voice clone. Original synthesized music and effects are mixed with offline game engine/weather DSP sound design.
- Created with HyperFrames. Composition checks pass for runtime, layout, motion, contrast, caption readability and audio. The final format, loudness and keyframes were inspected.
- Editable composition, raw clips, narration timings and provenance are retained locally under `artifacts/launch-reel/`. Generated dependency/model caches are not committed.

Only the deliverable media and this review note are published on the review branch. This does not post anything to Instagram.
