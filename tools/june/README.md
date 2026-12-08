# Rigged June

`authoring/june-rigged.blend` is the editable, packed Blender 4.3.2 source.
The seven NLA tracks are muted to preserve the original bind on export. To
preview, select **June_Rig**, open the NLA editor and unmute one named track;
unmute the matching **June_Umbrella → Shape Keys** track for fabric folding.
The source uses 24 Hz sampled motion with continuous quaternion interpolation.

Source: Microsoft Rocketbox **Female_Adult_07**, MIT, pinned at
`0943055db6ec570bcef9f2c8b41c9e5467c808f9`. Source motion uses the same license.
The full source FBX/TGA files are not shipped or loaded by the game.

Rebuild in staging (Python/Pillow and Blender required):

```sh
python tools/june/fetch-rigged.py /tmp/june-source
blender -b -t 1 --python tools/june/extract-motion.py -- /tmp/june-source
blender -b -t 1 --python tools/june/prepare-rigged.py -- /tmp/june-source /tmp/june-candidate
```

The exporter verifies the closed source receipt. Review the candidate before
copying its closed, hashed package into `public/assets/june`. Runtime budget:
10,804 triangles, one skeleton, eight primitives, seven clips, under 6 MiB.
The editable Blender file is development-only and is outside `public`.

The original sedan's rear door comes from connected Blender mesh islands
77–87 of `Vehicle_Body`, triangulated in the existing glTF order. The immutable
source hash, selected triangles, hinge and fitted seat are in
`public/assets/uploaded-car-rear-door.json`. Runtime partitions the original
indices, shares the original material and retains every original triangle.
There is no second complete car download.

The ImageGen waiting and boarding studies are concepts. Production WebGPU
captures, contact review and test limitations belong in
`docs/plans/cinematic-quality/evidence/june-rain-revision`.

## Current one-sided passenger voice

The user selected **Gently lower A**. `author-qwen-bank.py` creates the complete
bank in staging from the original hosted synthetic voice, using pinned local
Qwen3-TTS Base weights. It never independently redesigns the voice per line.
The original unshifted reference is cloned; A's -1.5-semitone treatment is then
applied once, with unchanged tempo and preserved formants. `apology-0.mp3` is
the exact approved A recording, copied unchanged.

```sh
python tools/june/author-qwen-bank.py \
  --model-dir /tmp/june-qwen-base/model \
  --model-receipt /tmp/june-qwen-base/model-receipt.json \
  --output /tmp/june-approved-a-bank
```

The Base revision is `fd4b254389122332181a7c3db7f27e918eec64e3` (Apache-2.0).
Use the CPU environment versions below. The recipe pins the reference and
dialogue hashes; completed raw files are hash-checked on resume. Check the full
manifest, transcripts, actual packaged playback and budgets before promotion.
Only MP3s, attribution and receipts enter public; weights stay outside Git.
Update `JUNE_VOICE_VERSION` and the complete bank together. Runtime remains one
fetch/decode at a time, two cached clips and a 2 MiB PCM cache.

Current evidence: [approved A in the app](../../docs/plans/cinematic-quality/evidence/june-a-app/README.md).
The casting notes below retain the earlier sequence and rejected voices.

### Historical casting review: retain the original Qwen performance

The CPU-generated voice was rejected despite its lower estimated pitch. The
user prefers the earlier hosted Qwen take. The current review uses two clearly
labelled, formant-preserving edits of that original recording:

```sh
python3 tools/june/deepen-preferred-audition.py --output /tmp/june-preferred-review-new
```

It writes a gentle version, a lower version and an original/A/B comparison into
staging. These are processed audio, not fresh neural voices. See
[`june-preferred-deeper`](../../docs/plans/cinematic-quality/evidence/june-preferred-deeper/README.md)
for the actual recordings and checks. The runtime bank remains unchanged.

### Offline Qwen audition authoring

`author-qwen-audition.py` uses Qwen3-TTS VoiceDesign on CPU with local, verified
weights. It writes one raw float WAV and a generation receipt into staging,
never the public voice bank. It checks the model receipt before loading, disables
Hub access for inference, preserves the request/seed identity and refuses to
overwrite an earlier recording. There is no runtime speech-model dependency.

The authoring environment uses Python 3.12, `torch==2.8.0+cpu`,
`torchaudio==2.8.0+cpu`, and `qwen-tts==0.1.1`. Install CPU PyTorch from its
official CPU index first, then Qwen from PyPI in a separate virtual environment.
Weights belong outside the repository. The selected VoiceDesign snapshot is
`5ecdb67327fd37bb2e042aab12ff7391903235d3`; its model card and code are Apache-2.0.
The full dependency lock and weight hashes accompany the local audition evidence.

```sh
python tools/june/author-qwen-audition.py \
  --model-dir /tmp/june-qwen-local/model \
  --model-receipt /tmp/june-qwen-local/model-receipt.json \
  --request docs/plans/cinematic-quality/evidence/june-qwen-deeper/request.json \
  --output /tmp/june-qwen-new-take --seed 2819
```

Listen and check the generated take before adopting it. Package with the same
65 Hz high-pass, -22 LUFS / -3 dBTP and 24 kHz mono / 64 kbps settings as the
existing bank, without pitch shifting. A complete replacement still needs a
consistent generated-voice reference, full-bank review and runtime validation.

### Current Pocket bank

The user rejected this voice's acting. A real Qwen3-TTS VoiceDesign replacement
audition and production route are in
[`june-qwen-audition`](../../docs/plans/cinematic-quality/evidence/june-qwen-audition/README.md).
The Pocket bank below remains the runtime implementation until the new casting
and complete-bank checks pass; the audition is not deployed.

June no longer expects driver replies. `src/june-lines.js` contains 44 original
lines: six story beats with variants, plus fourteen linked two-part reflections.
`src/june-journey.js` selects and schedules whole recordings using actual rain,
snow, mist, night and motion state. It preserves the crossing story and bounded
recent-line memory. The bank is finite, not live generative conversation.

Speech is authored offline with the official Pocket TTS Rust binary 3.3.0 from
release v4.0.1, `english_2026-10` without-voice-cloning weights and the licensed
Alba MacKenna casual preset. Input hashes, source URLs and licences are in
`public/assets/second-bell/journey-voice/provenance.json`; output hashes/text are
in its `manifest.json`. Model weights and binaries stay outside Git/public.
Use local model/config/preset paths so batch authoring makes no API calls:

```sh
python3 tools/june/author-journey-voice.py BINARY LOCAL_CONFIG LOCAL_PRESET STAGING_DIRECTORY
node tests/june-voice.mjs
node tests/june-journey.mjs
node tests/june-voice-bank.mjs
python3 tools/june/package-review.py artifacts/june-journey-review
```

Only validated MP3s and attribution enter the public bank. One fetch/decode at
a time, two cached clips and a 2 MiB PCM cache; no full bank preload. Original
pitch/timing remain intact. The existing mouth bones follow an amplitude
envelope, not phoneme-accurate lip sync. Review the actual recordings before
claiming natural acting quality. The old API routes and typed-chat UI are retired.

## Historical motion and voice revision

The choreography and Kokoro workflow below were superseded by the black dissolve
and current Pocket TTS bank. They document earlier work, not current instructions.

The side-entry sit transition is sourced from Rocketbox, then root-motion warped
in Blender to the actual sedan. Source torso/hip timing remains; two-bone leg IK
fits contact targets and preserves original ankle orientation. A short duck clears
the measured roof. The 200-frame envelope test checks ground and interior roof
clearance. Native continuous motion review is still required after any rebake:

```sh
blender -b -t 1 --python tools/june/validate-fit.py -- /tmp/june-source/june-rigged.blend /tmp/fit.json
MOTION_OUTPUT=artifacts/june-motion node tools/june/capture-motion.cjs
```

Voice is generated **offline**, using `kokoro-onnx==0.6.1`, `soundfile==0.14.0`,
Kokoro 82M v1.0 and stock `bf_emma` (Apache-2.0 model), and FFmpeg. Download the
two files in `voice-sources.json` into a staging directory; their exact byte counts
and SHA-256 are checked before inference. Install Rhubarb Lip Sync 1.14.0 from its
official release into that directory; `voice/provenance.json` records the release
URL and SHA-256. Preserve its `rhubarb-receipt.json` there. From the repo root:

```sh
python tools/june/synthesize-voice.py /tmp/june-neural-voice /tmp/june-voice-candidate
node tests/june-voice.mjs
```

Review the audio before copying the six `.ogg` files, `mouth-cues.json` and
`provenance.json` to `public/assets/second-bell/voice`. No models, raw WAVs,
Rhubarb executable, Python dependencies or online synthesis ship to the browser.
The clips use a low adult register with individual pacing and pauses, without
pitch shifting. This is synthetic dialogue, not a human actor's performance.
Rhubarb cue groups drive five existing facial bones; bounded mouth movement is
restored on stop/pause/disposal. Open-ended conversation remains text-only.

## Occupant posture

`June_Sunglasses` is a 952-triangle, two-material accessory weighted to the
original Head bone, with no extra skeleton or texture. Its ImageGen reference is
labelled in the art-direction register. The seated hips, lap hands and boots
are fitted to the actual car. Preserve both thigh world matrices when reclining
Spine: this rig parents the thighs to Spine. Solve legs afterwards.

`node tests/occupant-posture.mjs` checks actual skinned soles against original car
floor triangles, knee bends, anatomical foot sides, lap wrists and driver fingers
against the original wheel through steering. `occupant-fit-fixture.js` renders
actual cutaway and cockpit views; the cutaway is diagnostic, not gameplay.
The driver still uses cached runtime IK, without hand-over-hand animation.
