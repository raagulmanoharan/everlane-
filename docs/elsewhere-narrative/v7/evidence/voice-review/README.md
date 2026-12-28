# Elsewhere · Dialogue auditions

**Spoilers for the game and the separate photograph draft.** The game remains at [eb96ffc](https://github.com/raagulmanoharan/everlane-/commit/eb96ffc073abb9c72591810d8aa81a4ac85a557d). The recordings in this folder are provisional listening copies.

| Recording | Length | Contents |
| --- | --- | --- |
| [The photograph](Elsewhere-Photograph.mp3) | 0:57 | Daniel, Elias and Arthur in three excerpts. All 20 spoken lines of the new ferry proposal, including its ending. |
| [The heater](Elsewhere-Heater.mp3) | 0:20 | Original takes followed by new readings. Both versions use the same pauses. |
| [Complete audition kit](Elsewhere-Voice-Package.zip) | 16:19 for the full V7 reel | 200 original files, 200 selected alternates, 20 ferry lines, all three reels, captions, metadata, transcripts and a comparison player. |

Choose **Download raw file** on GitHub. Extract the ZIP and open `Elsewhere/index.html` in Chrome. Keep the folders together. The MP3s also work directly. All the dialogue branches are included, so several versions of the same conversation occur in the long reel. The labels in the player include internal character identities.

## Listening and verification

I used the project’s [Pocket TTS pipeline](../../../../../tools/narrative/voice/V7.md) for speech synthesis and local Whisper base.en for recognition. Seven fictional synthetic source voices cover 12 cast parts. I kept the same voice references, changed delivery and selected new readings, including a clearer “What for?” and “headlamp done on Monday”. The new heater scene moves quickly enough to hear the joke. Daniel and Elias still sound regionally different, and the older Elias can sound young.

Each clip went through faster-whisper 1.2.1 with no script prompt. The English pass used beam 5, temperature 0, word estimates and no conditioning on earlier text. This differs from the historical beam 3 run. I normalised case, punctuation outside words, hyphenation and common numbers. The original and alternate sets each had 167 of 200 exact matches. The two sets differed on which lines were flagged. Eighteen of 20 ferry lines matched. I listened to the 68 flagged recordings across all three sets. See the [word differences and listening notes](transcripts.csv).

The machine added some words after speech ended and made errors on names and homophones. The game’s “carpet” came back as “cop it”. The ferry flags were “doin’” and “would have”. I did not hear a missing line. The shortened conjunction in the original Clara radio scene is worth checking with the engine running. These are agent observations. No human listening test or in-car approval of the new takes.

The delivered archive was extracted and checked. All 420 cue files matched the recorded digests, decoded durations and 24 kHz mono format. The highest sample was −2.47 dBFS. All three listening reels decoded successfully and each SRT interval matched its cue position. In Chromium, both the extracted player over a local server and the self-contained offline version loaded metadata for 423 files, played the three reels and a single line, and passed search, speaker, script and flag filter checks. There were no external requests. The SRT times refer to the edited reels.

## Credits

[Kyutai Pocket TTS](https://huggingface.co/kyutai/pocket-tts), English April 2026, [ONNX export by KevinAHM](https://huggingface.co/KevinAHM/pocket-tts-onnx/tree/58a6d00cf13d239b6748cb0769f35c580a8f606c) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original Qwen3-TTS VoiceDesign sources with new performance seeds, edits and mastering. Transcription used [OpenAI Whisper](https://github.com/openai/whisper) with [Systran’s English base export](https://huggingface.co/Systran/faster-whisper-base.en/tree/3d3d5dee26484f91867d81cb899cfcf72b96be6c). Synthesis and recognition ran locally.
