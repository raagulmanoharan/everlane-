# June's one-sided passenger conversation

## Current revision: approved A

On 8 December 2026 the user selected **Gently lower A** and requested small
yellow subtitles and a playable preview with the implemented cinematic work.
The replacement bank reuses the original fictional Qwen voice as a fixed
reference, then applies the approved -1.5-semitone, formant-preserving treatment.
The approved apology recording itself is retained byte-for-byte. No speech
model or API service runs in the browser; existing bounded clip loading stays.

See [the current implementation and verification record](evidence/june-a-app/README.md).
The earlier casting notes, Pocket measurements and verification below are
**historical**, not measurements of this replacement bank. A playable preview
does not close the wider cinematic program's hardware or long-session gates.

## Historical implementation and casting record

2026-12-07. Baseline `979e490`, branch `feat/atmosphere-and-visible-world`.
Fetched main remains `783a59e`; this branch contains it. Existing work preserved.
No merge/deployment. The existing `?encounter=second-bell` review gate is retained.

2026-12-08 update: the user rejected the Pocket voice's naturalness. A real
[Qwen3-TTS replacement audition](evidence/june-qwen-audition/README.md) is ready
for listening review. The implementation below remains in place; the new full
bank is not generated, accepted or deployed yet.

Later on 2026-12-08, hosted retries failed and the model was run locally on CPU.
The [deeper local audition](evidence/june-qwen-local/README.md) is generated,
checked and available for listening without a provider key or paid credits.
The complete runtime bank is still unchanged.

Latest listening feedback preferred the original hosted Qwen performance over
the CPU-generated candidate. The [original-performance comparison](evidence/june-preferred-deeper/README.md)
now offers two modest, formant-preserving pitch edits of that preferred source.
These are clearly labelled processed auditions, with the runtime bank unchanged.

## User direction

The driver is silent. June speaks naturally without questions the player must
answer. Original, subdued philosophical reflections take inspiration from the
unease and moral certainty of a psychological thriller, without movie quotations,
serial-killer exposition or imitating an actor. Her doubts and small personal
memories ground the writing. This supersedes the typed/open-ended AI-chat plan.

## Implementation

- `src/june-lines.js`: 44 original lines, including story variants and fourteen
  linked two-part reflections. Rain, mist, snow, night, motion and stopping select
  appropriate material; nobody claims to see a building the engine hasn't checked.
- `src/june-journey.js`: safe-driving time, 8 s context stability, 24–38 s gaps
  within a thought and 90–155 s between threads. Story beats take priority. June
  volunteers her father's account after the memory, without a driver question.
  Long drives exhaust the eligible bank into silence rather than immediate loops.
- No repeated ambient line in one ride. A separate, capped 32-ID localStorage
  history reduces repetition across visits. Existing discoveries, destination IDs
  and photographs are unchanged. These are selected recordings, not live AI text.
- Pause, photo/recovery disabling, leaving the ground, bell events, exit and
  disposal suppress stale speech. Ordinary steering/braking does not cut a line
  off. A broken linked thought is abandoned rather than resuming out of context.
- Typed chat, provider API routes, dev middleware, key settings and rejected
  Kokoro runtime clips are removed. Offer a lift / End the ride remain physical
  encounter actions. The existing soft-black boarding/exit transition remains.

## Voice and cost

Actual audio is generated locally with Pocket TTS, stock Alba MacKenna casual
preset. Binary 3.3.0 from official release v4.0.1; English October 2026 weights.
The official without-voice-cloning model/preset downloaded without a provider
key. Model weights and voice source are CC BY 4.0; inference code is MIT. Exact
sources, hashes and attribution ship alongside the MP3s. No paid service,
subscription, API key or public hosting account was created.

44 mono 24 kHz / 64 kbps MP3s: **1,978,000 bytes** and **245.952 seconds** of
speech; longest clip 7.128 s. No model, authoring binary or Python dependency
enters the game bundle. Dialogue assets are requested only when a cue is emitted;
there is no full-bank or game-start speech preload. Browser HTTP caching can
retain previously requested files.

One fetch/decode at a time, at most three waiting requests, two LRU cached clips,
2 MiB decoded cache. The active clip can outlive eviction. Decode limits are
160 KB compressed and 20 s mono per clip; combined PCM residency, including an
in-progress decode and bell, remains below 6 MiB at those limits. The actual bank
is much shorter. Speech shares the driving audio context and master gain.

No pitch or tempo modification. Only 65 Hz high-pass, loudness normalization to
-22 LUFS / -3 dBTP, then the production 9.5 kHz low-pass and playback gain.
Small mouth motion follows an amplitude envelope, not phoneme-perfect lip sync.
Human naturalness, casting and acting approval remain listening-review gates.

## Verification

- Encounter suite: 22/22 passed, including boarding, controls, photographs and
  weather lifecycle. Obsolete chat tests replaced by journey/audio-cache tests.
- A 60-minute deterministic director trace verifies contextual, paired, unique
  ambient lines, finite-bank exhaustion, pauses, hazards and bounded persistence.
- Voice-cache tests cover deduplication, one concurrent fetch, reuse/eviction,
  missing files, byte/duration limits, cancellation and silence envelopes.
- Real Chromium playback loads actual new MP3s, drives June's mouth bones, keeps
  speaking through steering, stops on suspend, uses one driving AudioContext and
  leaves no UI/scene children after disposal. No API endpoint requests occurred.
  This is a component lifecycle check, not a rendered full-world driving journey.
- Production build, local photo persistence and source whitespace checks pass.
  Existing bundle-size and Jolt build warnings remain. No rendering changes or
  hardware FPS claims in this revision.
- Local Whisper base.en checks all spoken lines against the written text.
  Machine transcription is an intelligibility check, not proof of natural acting;
  its report and actual recordings are in the evidence directory.

The 62-second review reel contains nine real packaged recordings with production
filter/gain and shortened 1.5 s gaps. It is not a gameplay capture. The full
44-line transcript is included. Earlier Marin activation notes and Kokoro reels
are historical, superseded evidence. The wider AAA scene-fidelity work remains
open and is not implied complete by this voice revision.

## Sources

- https://github.com/kyutai-labs/pocket-tts
- https://huggingface.co/kyutai/pocket-tts-without-voice-cloning
- https://huggingface.co/kyutai/tts-voices
- https://creativecommons.org/licenses/by/4.0/

The `game-dev` CLI is absent here. Asset checks used the repository's Node and
Chromium tests, FFmpeg/FFprobe, source/output hashes and local transcription.
No new visual asset was made; the ImageGen reference requirement is unaffected.
