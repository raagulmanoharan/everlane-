# Elsewhere · The two crossings

**Story proposal and provisional synthetic performances.** The game and the V7 screenplay are unchanged. Start with the [short comparison](Compare.mp3). Then listen to [the photograph](Ferry-Mix.mp3) or [the new scene](Return-D.mp3). Read [the proposed hour](Story.md) after listening if you want to avoid spoilers.

The [complete listening kit](Crossing.zip) includes an offline player. On GitHub choose **Download raw file**, extract the ZIP and open index.html in the Crossing folder. Each MP3 has a matching SRT. The first group uses the earlier 20-line photograph draft. The second condenses four scenes from the new story. Within each group the words stay the same.

| Listen | Length | Captions | Direction |
| --- | --- | --- | --- |
| [A, B, C, D · “He would’ve.”](Compare.mp3) | 0:35 | [Text](Compare.srt) | The same four lines in sequence. A opens the reel. B starts at 0:09, C at 0:19 and D at 0:27. |
| [Director’s mix · The photograph](Ferry-Mix.mp3) | 0:52 | [Text](Ferry-Mix.srt) | A’s Elias and C’s Daniel. Listen for the quiet before the answer, the car pulling over and the two headlamp clicks. |
| [A · Hesitation](Ferry-A.mp3) | 0:49 | [Text](Ferry-A.srt) | A breath before Elias asks for the favour. The driver gives him a little room. |
| [B · An older voice](Ferry-B.mp3) | 0:52 | [Text](Ferry-B.srt) | More time to find the words. Listen to the end of “stay” and the wait before the answer. |
| [C · The hurry](Ferry-C.mp3) | 0:47 | [Text](Ferry-C.srt) | Daniel answers more quickly. The father seems intent on catching the boat. |
| [D · From the same island](Ferry-D.mp3) | 0:50 | [Text](Ferry-D.srt) | A younger Daniel shares the vocal source behind A’s Elias. Listen for the vowels in “down” and “way”. |
| [D · The return](Return-D.mp3) | 0:56 | [Text](Return-D.srt) | The pairing from D. Daniel mentions the floorboard on his intake recording. |
| [A · Take me home](Return-A.mp3) | 0:57 | [Text](Return-A.srt) | The intake recording, a photograph, the ferry turn and the sound of the car going under cover. |
| [B · A quieter crossing](Return-B.mp3) | 0:58 | [Text](Return-B.srt) | A different reading from Elias. Daniel’s voice is the same as in A. |

## Voices and listening notes

The first two independent agents heard early versions of A, B and C in opposite orders, without captions or a plot summary. Both chose A. One singled out the hesitation around 0:03 and the other liked the small pleasure in “Oh yes”. Both lost track of who was speaking around 0:10. I kept Arthur’s two lines the same across the auditions, put him on the harbour radio, changed the pitch movement at the end of B’s “stay” and gave the closing replies in C a little more time.

A fresh agent recognised the two-way radio and preferred A’s Elias with C’s Daniel. I tried that combination, added a distant ferry whistle and gave the tyres and handbrake space before the headlamp switch. A fourth listener identified the pull-over and two flashes at 0:28–0:35. The whistle was hard to hear. The earlier scene still leaves the radio speaker’s relationship to the men open. The photograph is clearer in the story treatment, where you can see the two lights in the image.

A separate agent heard the early return readings. They took the final reply as a son going along with his father’s question, but couldn’t place the photograph. I recorded the exchange about seeing Daniel off, now at 0:17–0:26, and separated “Aye” from the rest of the line in B. A fresh listener preferred A after the edit. They understood the missed send-off and the son’s offer of another drive. They inferred that the father no longer recognised him and singled out the last line at 0:52. Without the rest of the story, “back there” was unclear.

For D I built a younger synthetic reference for Daniel from the same fictional voice used for Elias, changed vocal tract resonance, range and pace, then recorded Daniel’s words as a separate performance. A fresh agent preferred D to the director’s mix. They heard the driver’s questions at 0:17–0:23 as growing concern and the father’s “Oh yes” at 0:43 as affectionate. They estimated the father at 55–65 and the driver at 25–32. I used this pairing in both scenes.

These are listening tests with agents, with no human or in-game approval. The older voice and the younger one don’t consistently suggest the same home. Estimates ranged from middle age into the seventies for Elias. Some listeners heard northern British or Irish colours in A, another heard an American influence. Daniel’s shorter questions can sound polished and evenly timed. I would use D as the starting pair and keep B as an age comparison. A session with speakers from the chosen island would be the next check before casting the whole game.

## Production

[Reusable synthetic references for the D pairing](cast/session.json) · [Daniel](cast/daniel.wav) · [Elias](cast/elias.wav). These are recording inputs, so you will hear the same words twice.

- Locally rendered [Qwen3-TTS 1.7B VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) and [Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) with [qwentts.cpp](https://github.com/ServeurpersoCom/qwentts.cpp), using fictional synthetic reference voices. A uses a new elder voice. B and C use a synthetic reference from the project. The other Daniel references blend British voices from [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M), which also voices Arthur. The model weights carry Apache 2.0 licenses. No paid voice calls.
- Individual dialogue edits, age and pitch work in Praat, short cabin reflections, stereo placement and a separate intake recording sound. The roof rain by Brikaro, headlamp switch by khenshom and handbrake by launemax are CC0. Original sources are listed in the project’s tools/field-audio/takes.json. Motor, road and horn textures were synthesised for this audition. No music.
- I ran local Whisper base.en on the finished mixes and listened to the lines. It expanded contractions, wrote “I” for “Aye”, picked up Elias’s initial hesitation and heard “It’s of it” for B’s “Bits of it”. The B consonant is soft. Whisper also repeated “him” at the end of Daniel’s question in the comparison, which I heard once. It transcribed the same “Take me home, Danny” recording as “Danny” in A and “Daddy” in D, then added “Okay” over the engine. I hear “Danny” and no extra speech. The captions use the intended words and measured edit positions. The three return readings condense the conversations and omit the surrounding exposition. These are edited audio scenes, separate from gameplay.
