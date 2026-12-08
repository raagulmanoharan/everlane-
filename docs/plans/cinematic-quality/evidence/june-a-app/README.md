# Approved June voice A in the app

8 December 2026. `feat/atmosphere-and-visible-world` includes main `783a59e`
and preserves the implemented cinematic work. No main merge or production
promotion. The playable preview address and deployment receipt belong on the
[persistent review Page](https://chatgpt.com/space/page_bdf78c60276c81919f5122f3f2e8858d).

## What changed

- 44 complete Qwen recordings, **2,529,808 bytes / 314.928 seconds**. The approved
  `apology-0.mp3` is byte-identical to A (`870ebc56…712c`). The other 43 lines use
  the original unshifted fictional reference and pinned Qwen3-TTS Base 1.7B,
  then A's -1.5-semitone, formant-preserving treatment with unchanged tempo.
- Measured two-pass loudness normalization for new recordings. A single dynamic
  pass left one checked line at -18.20 LUFS despite its -22 target; the corrected
  complete bank measures -23.02 to -22.43 LUFS, with true peaks below -3.78 dBTP.
  The approved recording is not re-encoded or normalized again.
- Warm-yellow subtitles (`#f3d778`), 12–14 CSS px, restrained shadow and no
  opaque panel. Actual browser playback measured 12.8 px. Pause and disabling
  still hide captions and stop speech. The existing silent-driver conversation,
  context selection, black-dissolve boarding and controls remain intact.
- One fetch/decode at a time, two cached clips, 2 MiB decoded cache. No voice
  model, provider API, authoring dependencies or full-bank startup preload.
- Preview includes the branch's implemented overgrowth, passing weather, varied
  audio, cockpit presentation and driving/resource fixes. Unqualified regional
  delivery and curved-atlas candidates are not silently enabled. The wider
  cinematic program remains incomplete.

## Checks

- `packaged-validation.json`: all 44 MP3s decoded; text, hashes, durations,
  sample rate, channel count, levels and bank/per-clip budgets passed.
- `raw-transcripts.json`: local Whisper checked all 43 newly generated raws;
  the unchanged approved clip retains its earlier transcription check. Four
  machine transcript differences are retained: contractions in `thought-1`
  and `parting-0`, round/around in `father-0`, and were/are in `pickup-1`.
  These are not missing sentences. ASR does not establish exact pronunciation,
  acting quality or speaker consistency; full-ride listening remains the review.
- Broad suite: 185 of 186 checks passed during staging. Its sole voice-version
  mismatch was expected while the old bank remained installed. The complete new
  bank then passed `june-voice` and all **22 encounter checks**. Original results
  remain unedited; `validation-summary.json` explains this combined coverage.
- `browser-playback.json`: real new MP3 requests and rig speech, one shared
  AudioContext, yellow captions, uninterrupted steering speech, pause, departure
  and disposal passed. No chat/provider endpoint calls. This component test is
  not a full-world drive.
- `photo-storage.json`: actual Chromium local photo persistence, reload,
  duplicate rollback, full/corrupt localStorage and deletion checks passed.
- Local game build initially hit omitted historical review files in the sparse
  checkout. The existing linked files were restored and `npm run build:game` passed; no asset was
  invented or removed to work around that workspace issue.

## Native evidence boundaries

The native check uses the released world, native cockpit, nonwinter dusk/rain
and software WebGPU. Its initial pose is the parking bay and its encounter clock
is advanced for subtitle presentation. It is not an approach/exit journey,
boarding-animation qualification, long-session test or hardware FPS measure.
The software Chromium compositor returned black scene pixels; its failed capture
is retained separately. GPU-target readback passed at 960×540 with zero application/asset errors.
  `native-cockpit.png` is that unchanged rendered frame, without DOM subtitles.
  The frame retains coarse distant foliage and sparse horizon detail; it is a
  correctness capture, not an AAA visual-acceptance image.
External radio services are deliberately offline in this local harness.

The original A is user-approved. Remaining lines are new performances using its
fictional voice reference, and need the user's full-ride listening feedback.
No new visual asset was created; the ImageGen requirement is unaffected.

## Reproduction and rollback

`tools/june/author-qwen-bank.py` verifies model/reference hashes, resumes recorded
raws and packages into staging only. The model receipt, environment versions,
recipe, generation and processing records accompany this report. All model
weights and raw authoring audio stay outside Git/public. The prior Pocket bank
and UI are recoverable from parent commit `21955da`; revert this change to restore
both the old asset bank and its cache version together.
