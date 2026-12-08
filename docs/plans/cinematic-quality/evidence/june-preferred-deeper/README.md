# June: retain the preferred original performance

2026-12-08. The user preferred the earlier hosted Qwen take and found the new
local VoiceDesign take too high and enthusiastic. That listening feedback
supersedes the previous pitch-based casting direction. A lower estimated
fundamental frequency did not produce the desired perceived voice or delivery.

These are **processed variations of the preferred original recording**, not new
neural generations. No runtime voice change, merge or deployment is included.

## Listening comparison

- `original-a-b.mp3`: approximately 31 seconds. Preferred original, 1.5-second
  gap, A, another 1.5-second gap, then B.
- `a-gentle-listen.mp3`: A, a restrained 1.5-semitone downward adjustment.
- `b-lower-listen.mp3`: B, a 2.5-semitone downward adjustment.

The original is the hosted Qwen recording in `../june-qwen-audition`, not the
subsequently rejected CPU-generated voice. Its source hash is checked against
the original receipt. Neither the source file nor its review entry is replaced.

Both candidates preserve the existing pace and pause timing. Rubber Band's
formant-preserving, high-quality pitch mode aims to retain the speaker's vocal
resonance while lowering pitch. This processing can introduce artifacts; human
listening still determines whether either candidate sounds natural enough.
No new breath sounds, slowed delivery, synthetic new speaker, scripted smile
or added dramatic effects are introduced. No higher-pitched new generation is
substituted for the preferred performance.

The same 65 Hz high-pass, -22 LUFS / -3 dBTP authoring treatment and 24 kHz mono
64 kbps MP3 format apply. Listening clips use the current 9.5 kHz low-pass and
0.78 playback gain. Raw processed WAVs stay in staging; their hashes and exact
FFmpeg filters are retained in `processing-receipt.json`.

## Checks

Both decoded raw candidates retain the original 9.336875-second duration within
2 ms. Each packaged candidate is 75,500 bytes / 9.408 seconds, within the current
160 KB / 20 s clip limits. All delivered MP3s decode. Local Whisper base.en
transcribes all words correctly after punctuation/case and realised/realized
normalization. These checks establish timing and intelligibility, not emotional
delivery or naturalness. No average-pitch metric ranks the candidates.

`tools/june/deepen-preferred-audition.py` reproduces the comparison with the
installed FFmpeg/Rubber Band authoring tool. It verifies the input hash, rejects
an occupied output directory and rejects output under the public runtime bank.
It was executed successfully to produce these exact recordings.

Choose the preferred direction by listening. A consistent full-bank voice still
requires generating the remaining dialogue from a fixed reference, reviewing
each line and validating the complete bank. These samples have not been
promoted into the game. No provider requests, API keys or paid credits were used.
