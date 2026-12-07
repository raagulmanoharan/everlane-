# June animation, voice and dialogue review

Current implementation from `3587ecf`. No game changes, merge or deployment.

[Full animation cycle with pickup voice](full-cycle.mp4): 50.375 seconds,
1,209 actual WebGPU frames at 24 fps, normal simulation speed. This is the
production model, clips, character controller and original car in a diagnostic
studio, not a journey in the full world. The camera changes for the seated
close-up. Exit still reverses the entry clip; that limitation is visible.
No generated frames, motion interpolation or retiming. Optional English subtitle
track contains the pickup line. Render and media decode completed without errors;
this is not hardware FPS evidence or an auditory quality verdict.

| Time | Action |
| --- | --- |
| 0:00 | Waiting |
| 0:03 | Signalling for a lift |
| 0:06 | Noticing the stopped car |
| 0:08 | Folding the umbrella |
| 0:11 | Walking to the car |
| 0:16 | Opening the door and entering |
| 0:24 | Seated close-up; pickup voice begins at 24.79 s |
| 0:32 | Exiting, using the current reversed entry clip |
| 0:41 | Walking back |
| 0:45 | Reopening the umbrella |

[All six spoken lines](all-dialogue.mp3): 38.9 seconds, separated by 1.5 seconds.
These are the existing game recordings, with the runtime low-pass/gain, converted
to MP3 for review. No speech was regenerated. Open-ended AI conversation remains
unconfigured and text-only; these are the six authored spoken lines.

**Pickup** — [0.00 s in the reel / individual clip](pickup.mp3)

> Thanks. I’m in no rush, if you’re going the long way.

**Settling into the seat** — [5.07 s in the reel / individual clip](seat.mp3)

> Sorry about the seat. I thought the bus still ran on Sundays.

**Homesickness** — [10.63 s in the reel / individual clip](thought.mp3)

> You can stop going somewhere and still know every turn. I think that’s a kind of homesickness.

**The bell** — [17.67 s in the reel / individual clip](memory.mp3)

> There was a bell up at the crossing. Just when I thought it was done, I’d hear it again, down by the water.

**Her father** — [25.36 s in the reel / individual clip](father.mp3)

> He used to work at the crossing. For years I took the long way round. Then one day I couldn’t remember why.

**Parting** — [33.44 s in the reel / individual clip](parting.mp3)

> Here’s fine. It was nice not having to fill the silence.

Reproduce from the repo root:

```sh
MOTION_REVIEW=1 MOTION_OUTPUT=artifacts/june-cycle-review node tools/june/capture-motion.cjs
python tools/june/package-review.py artifacts/june-cycle-review
```

The capture runs the current local character behaviour, then the actual pickup
and exit controllers. Story timing is isolated for review. Ordinary story lines
remain spaced through the ride; the 39-second audio reel is an audition, not their
in-game pacing. No animation, dialogue wording or runtime audio files are edited.
