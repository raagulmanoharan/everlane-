# June: deeper voice generated locally

**Listening outcome:** the user rejected this voice's delivery and preferred the
earlier hosted Qwen take. The [preferred-performance variations](../june-preferred-deeper/README.md)
retain that earlier recording. The pitch measurements below do not override
the user's listening judgment.

2026-12-08. Actual Qwen3-TTS recordings made on the authoring machine's CPU.
No synthesis API, provider credit, token or subscription was used. This is an
isolated voice audition; the runtime bank remains unchanged. No merge/deploy.

## Listen

- `june-deeper-listen.mp3`: selected deeper take with production playback treatment.
- `june-previous-then-deeper.mp3`: previous hosted Qwen take, 1.5-second silence,
  then the selected local take. Approximately 19 seconds; the text is identical.
- `june-deeper-candidate.mp3`: game-format candidate, 67,244 bytes / 8.376 s.
- `june-deeper-raw.wav`: untouched floating-point model output, 8.32 s / 24 kHz mono.

> I wrote someone an apology once. Took me days to get it right. Then I realised
> most of it was asking them to make me feel better.

## What changed

The anonymous hosted demo failed without revealing its cause. Those calls did
not use the user's provider account. Whether the demo exhausted a quota is
unverified. We downloaded the same official VoiceDesign model and ran it offline.

The first local take used the previous detailed prompt. Its transcript passed,
but estimated median voiced pitch was 235.9 Hz, slightly above the earlier hosted
take's 229.2 Hz. It was not selected. The second take uses the same seed with a
shorter direction emphasizing a very low female contralto, smoky chest resonance,
quiet intimacy and natural emphasis. Its estimated median is 160.2 Hz, about
6.2 semitones lower than the earlier hosted audition. Pitch variation remains.
This is a measurement of confident voiced frames, not a naturalness score.
Human listening determines whether the timbre and mysterious delivery suit June.

No pitch shifting, slowdown, added breaths or effects manufacture the lower
register. Both comparison clips receive the same authoring and playback filters.
This is a newly designed voice candidate, not verified identity continuity with
the previous hosted speaker.

## Reproducible authoring

- Model: `Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign`.
- Revision: `5ecdb67327fd37bb2e042aab12ff7391903235d3`, Apache-2.0 model/code.
- Package: `qwen-tts==0.1.1`; CPU PyTorch 2.8.0, FP32, SDPA, four threads.
- Seed 2819; 384-token maximum; other sampling uses the pinned checkpoint defaults.
- Selected take: 4.8 s model load, 78.6 s generation on this authoring machine.
  These numbers describe offline authoring, not browser performance.
- Exact prompt, dependencies, input and output hashes, library license and
  model card accompany the audio. LFS weight hashes match the pinned Hub tree.
- `tools/june/author-qwen-audition.py` verifies local input hashes, disables Hub
  access during inference and refuses to overwrite an existing take.
- The 4.52 GB downloaded weights and Python environment stay outside Git/public.
  They are not installed in the web app or loaded by players.

Use the model receipt here with the outside-repository model directory. The
authoring command in `tools/june/README.md` illustrates the invocation; use this
directory's `request.json` to reproduce the selected direction. Exact output
across hardware/library changes is not guaranteed despite the recorded seed.

## Checks and remaining gate

- Local Whisper base.en reproduces the complete text after case, punctuation and
  British/American spelling normalization. Transcript retained.
- Raw samples are finite, mono, 24 kHz; peak absolute amplitude 0.670, with no
  raw full-scale clipping. Decode checks pass for all delivered WAV/MP3 files.
- Candidate passes the existing 160 KB / 20 s per-clip budget.
- Script compiles; its real CPU generation succeeded twice. Model hashes and
  output receipts verified. No application code, controls, physics or runtime assets changed.
- CPU initialization warns that optional Flash Attention and the SoX executable
  are absent. This VoiceDesign generation path completed successfully without
  either; the warning is not a failed recording.

Review the chosen voice before regenerating the whole bank. To maintain June's
identity across lines, retain this generated reference for Qwen's Base workflow.
Then check every recording and the complete bank's memory, bytes and browser
playback. The live game has not received this new voice yet.
