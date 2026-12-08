# June: Qwen voice audition

2026-12-08. Actual generated audio, not a gameplay capture. The production
voice bank remains Pocket TTS pending listening review. No merge or deployment.

Listen to `june-before-after.mp3`: current Pocket/Alba first, a 1.5-second gap,
then the Qwen candidate. `june-qwen-listen.mp3` contains only the candidate with
the production playback filter/gain. Both performances speak exactly this text:

> I wrote someone an apology once. Took me days to get it right. Then I realised
> most of it was asking them to make me feel better.

## Selection

Use **Qwen3-TTS-12Hz-1.7B-VoiceDesign** for the next casting pass. Its official
model card and code license are Apache-2.0. Natural-language voice direction
allows a fictional low female register and restrained conversational pacing.
This is a capability-based selection, not a claim that its acting is already
accepted or objectively better than every alternative.

The official [Qwen demo](https://huggingface.co/spaces/Qwen/Qwen3-TTS) generated
this sample successfully using its public `generate_voice_design` API. No key,
account creation or paid provider call was needed. The public demo is a limited
audition service, not a guaranteed free production API. Free model licensing
does not make hosted GPU computation free.

`request.json` preserves the full original text and direction. The description
requests a low, warm contralto, natural British English, quiet reflection and
subtle unease. No actor's voice recording or impersonation prompt was used.
The response/event, exact output hashes, model card and code license are retained.
The demo source revision is known; its loaded model-weight revision and random
seed were not exposed. The output cannot be claimed bit-for-bit reproducible.

## Verification and limits

- Source: 9.337 s, mono 24 kHz WAV. One raw PCM sample reaches full scale;
  raw source is preserved. The candidate uses the existing -22 LUFS / -3 dBTP
  authoring treatment; no pitch shift or time stretching.
- Packaged candidate: 75,500 bytes, 9.408 s, under the existing 160 KB / 20 s
  clip limits. A complete new voice bank has not been generated or budgeted.
- Local Whisper base.en transcribed every word, with `realized` in place of
  the written `realised`. That checks intelligibility, not naturalness, accent,
  emotional delivery, absence of artifacts or voice consistency across lines.
- FFmpeg decodes the WAV and both MP3 review files. These are offline audio
  checks; no new full-world driving, frame-time or gameplay claim is made.

## Production route

1. Review the actual audition for natural pauses, restraint, timbre and artifacts.
   Refine casting before replacing all recordings.
2. Preserve the chosen fictional voice as a reference. Use Qwen's official
   **1.7B-Base voice-clone workflow** to reuse that generated identity for the
   remaining lines; independent VoiceDesign calls may change the speaker.
3. Author on a separate GPU machine or a verified hosted endpoint. Pin model,
   inference package and reference hashes. A paid host requires a configured
   secret and an agreed spend limit; no provider/key is currently required by
   the game and no paid route has been selected.
4. Generate into staging, transcribe and listen to every line, verify duration,
   bytes, consistency and mix. Promote only reviewed MP3s, manifest and source
   attribution. Update the voice-bank cache version atomically with the bank.
5. Re-run encounter/cache/browser checks. Keep the current bounded, one-at-a-time
   clip loading. No Qwen weights, Python inference or service key goes to players.

Alternative review: Chatterbox's current repository labels it retired research;
Fish Speech uses a community/research license rather than this Apache route.
The connected hosted `Qwen Audio 3.0 TTS Flash` listing is not verified as the
same open-weight VoiceDesign model. No paid generation was attempted.

Sources:

- https://github.com/QwenLM/Qwen3-TTS
- https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign
- https://huggingface.co/spaces/Qwen/Qwen3-TTS
- https://github.com/resemble-ai/chatterbox
- https://github.com/fishaudio/fish-speech
