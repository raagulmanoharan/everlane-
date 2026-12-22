# West Reach dialogue

## Current Story Mode V6

Use [the story script](../../../src/narrative/v6-lines.js), [offline recipe](v6.py) and [master sheet](v6-cast.json) together. Every spoken line uses the same pinned Kyutai Pocket TTS English April 2026 FP32 network with four flow steps and ONNX Runtime 1.32.0. Five pre-existing fictional reference recordings define the five voices. The earlier VoiceDesign sessions described below supplied those references. The V6 build uses Pocket for all dialogue and performs no inference in the browser.

| Script role | Reference in [session.json](session.json) | Cues |
| --- | --- | ---: |
| Woman and June | Mere | 51 |
| Man | Researcher | 36 |
| Driver | Driver | 8 |
| Photographer | West | 13 |
| Stranger | Stranger | 14 |

Use the pinned [runtime and weights](../../../public/assets/homecoming/voice.json) and the Python dependencies below. The old West Reach manifest documents the original three-step audition. The new recipe verifies the same underlying files and selects four steps for the whole cast. Run from the repository root.

```sh
python3 tools/narrative/voice/v6.py /path/to/pocket-tts-onnx --cache /tmp/elsewhere-takes
node tests/narrative-sound.mjs
OUT=artifacts/v6/listening FULL_RIDES=1 node tools/narrative/v6-listen.mjs
```

A build replaces the complete bank after validation. Commit the 122 MP3s, manifest and updated script revision together. Compare matched, neutral recordings before accepting another change. Include both complete conversations. See [current evidence and limits](../../../docs/story/QA_REPORT.md#west-reach-cast).

## Archived opening and first ride

The browser needs only the mono MP3s in `public/audio/narrative/`. Run the commands below from the repository root. The weights, source recordings, review scenery and generated video never enter the game build.

## Cast and licensing

All four voices are fictional. Three new dry reference performances are stored as FLAC here. The photographer uses the original West Reach reference in `tools/homecoming`. No person's voice recording was supplied or imitated.

- [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign), Apache 2.0. The three new voices used the same qwentts.cpp executable and weights pinned in the [West Reach notes](../../../public/assets/homecoming/voice.json). Language English, maximum 320 new frames. The exact instructions, source text, seeds and file hashes are in [session.json](session.json). These are casting directions. Accent and age vary in the actual performances.
- [Kyutai Pocket TTS](https://huggingface.co/kyutai/pocket-tts), [ONNX export by KevinAHM](https://huggingface.co/KevinAHM/pocket-tts-onnx/tree/58a6d00cf13d239b6748cb0769f35c580a8f606c), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The 13 opening cues and nine photographer cues were generated offline from the original references with the English April 2026 model. The pinned runtime, tokenizer and weight hashes are shared with West Reach. Attribution is also in the game credits.
- The opening follows [OPENING_LINES](../../../src/narrative/lines.js). The researcher quietly marks the recording with “Memory test. Trial two.” The woman hesitates on her first word, brightens when she corrects the car’s colour and takes a breath before her final answer. Both sides of the V3 destination exchange now have audio. The opening keeps its 32-second duration.
- The extra words in the generation prompts establish conversational context and are cut before mastering. The voices contain no reference-video samples.

## Recreate the takes

Use Python 3.12, ONNX Runtime 1.32.0 CPU, NumPy 2.3.5, SciPy 1.17, sentencepiece, soundfile, huggingface_hub, safetensors and the pinned ONNX checkout with its English model under `onnx/english_2026-04`. FFmpeg 7.1 with libmp3lame is required for mastering. Pillow, libass and libx264 are needed for local videos. No model is downloaded by the scripts.

```sh
python tools/narrative/voice/generate.py /path/to/pocket-tts-onnx
python tools/narrative/voice/master.py
node tools/narrative/voice/register.mjs --write
npm run test:narrative
node tools/narrative/voice/browser.cjs
```

Generation accepts optional take names such as `slate0` or `photo`. Mastering accepts optional cue IDs. The full pass refreshes [checksums.json](checksums.json). Review changes to the resulting audio before accepting new hashes. Floating point and encoder versions can affect reproducibility.

Each entry in [cuts.json](cuts.json) gives the source take, lead-in seconds, level trim in dB and one or more source intervals in seconds. Mastering trims extra context and long silences, rolls off rumble, levels active speech, adds short early reflections, rounds peaks and pads to the exact cue duration. MP3s use 24 kHz mono at 80 kb/s with gapless metadata. B03 is filtered through the closed window. Pitch and playback speed stay unchanged.

## Adding reviewed dialogue

1. Keep the cue ID, text, speaker and scheduled length in [lines.js](../../../src/narrative/lines.js). Record the session and usage rights with the take. Listen in context before approving a replacement.
2. Put the approved mono file at `public/audio/narrative/<cue ID>.mp3`. A full mastering pass updates the SHA-256 entries for its own session. For a separate session add the reviewed file’s SHA-256 to [checksums.json](checksums.json), preserving previous entries.
3. Run `node tools/narrative/voice/register.mjs --write`. It checks known IDs, recording metadata, the exact file inventory, the 768,000 byte per-take limit and the hashes. It writes only approved IDs to [takes.js](../../../src/narrative/takes.js). Commit that generated list with the new audio, provenance and hashes. Without `--write` it checks for drift.
4. Run the narrative tests, then the Chromium audio check above. The latter decodes every registered take, checks duration, playback, channel balance and passenger mouth motion. Additional takes play separately from the opening and first ride in this diagnostic. Check the real triggers and timing on the road as well.

Runtime preparation retains the current phrase and at most one known successor. A change of view can change the last R08 reply, so that line is chosen at delivery. Caption-only cues never fetch the placeholder path. The game uses no speech generation service.

## Review prints

```sh
python tools/narrative/voice/review.py Opening Photographer
node tools/narrative/voice/print-opening.cjs
python tools/narrative/voice/film.py schedule | INTERACTIVE=1 CLEAN=1 WIDTH=960 RUN=soundtake node tools/narrative/capture.cjs
python tools/narrative/voice/film.py Opening
node tools/narrative/voice/envelopes.mjs
AA=0 WIDTH=896 FPS=16 node tools/narrative/review-ride.cjs --movie
python tools/narrative/voice/film.py Photographer
```

The opening capture needs Chromium with WebGPU. Set `CHROMIUM` if it is installed outside `/usr/bin`. Outputs default to `artifacts/voiced`. On a RAM disk use `RIDE_OUT` for the silent movie and `--ride` on the last command. To review both in the actual game use the [rehearsal links and controls](../../../docs/elsewhere-narrative/progress/README.md#play-it-locally).

The opening requests a fresh game frame for each of the 768 samples at 24 fps. Allow time for 32 seconds of offline WebGPU capture, especially on a software renderer. The encoder checks each plate against the game clock, beat and active recording before restoring the opening fade, title and small yellow captions without a Skip button. Missing plates fail the export. The closing answer occupies two caption cards and one continuous recording.

The ride is a separate real-time 3D rehearsal rendered offline. It uses the game rig, car, door, camera prop, seat, belt and speech levels. The coast and mirrors are simplified. The rehearsal supplies a driver glance and fixed driving times. These commands never move the camera or control the vehicle in play. The opening uses a 32-second stereo capture from the real opening controller and Touring Web Audio master, including the wiper crank, ignition, effects and weather. A test adapter supplies the stationary sedan with wet conditions. The capture has one gain change for review and a 200 ms fade at the end. The ride uses an offline mix of the engine recordings, weather synthesizer and contact sounds. Both use the actual dialogue files. In play, the car, weather, timing and sound levels respond to player input.
