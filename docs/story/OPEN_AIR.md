# Elsewhere · The view from the road

[Desktop checks](QA_REPORT.md#desktop-approach) · [Open work](PROGRESS.md#desktop-story-review) · [Route](ROUTE.md)

## The open-air theatre

“We used to watch the last ten minutes of whatever was playing.”

The old screen sat between two mill buildings. From a passing car it was hard to tell where one wall ended and the screen began.

![The previous Greyhaven screen beside a factory](evidence/wr3-before.jpg)

**Before** · Desktop WebGPU, 1600 × 900. Camera on the approach looking right. The image was captured in the game with the QA camera.

The new screen stands on its own about 301 metres farther uphill. From the road you can see under the projection panel and between the seats. Six rows of wooden benches share a central aisle. The sign for *The Long Afternoon* sits apart from the screen. The [design study](../art-direction/west-reach/open-air-study.webp) shows the intention.

The cinema conversation is optional. The driver has to see the front of the screen during the 23–27 minute window. Passing the old site, looking away, passing too early or coming back in the opposite direction should leave only the sound of the drive.

## Does the story hold together?

**The emotional arc is there. The first playthrough still needs work.** The voices, images and controls need to tell the same story even when the driver ignores an invitation. The player should be free to spend time alone without feeling that the story has stopped.

The earlier reviews compared short clips, stills and lines. Those tests helped with hands, voices and materials. They could not tell us what a first-time player understood after an hour. The accounts below come from independent AI reviewers who received no synopsis. None is a human playtest.

<details>
<summary>Read the findings, including the ending</summary>

### One complete listen

The reviewer heard all 122 lines in order, including the room sounds, both passengers and the final ignition. The [offline game mix](evidence/wr2-rides.json) runs 12 min 18 s. The mix shortens long driving gaps while preserving the passenger pauses and blackout. It cannot establish how quiet stretches feel at the wheel.

The listener first suspected an accident. They heard five voices but initially thought the interviewer was driving. They also wondered if the photographer was the man the woman remembered. The second passenger’s warning separated the interview from the car.

The listener described the driver as a memory of June’s brother that could hear, choose and speak for itself. They connected the last window with the first sea memory. They could not place the research building by ear. June went from recognising her brother to losing him faster than they expected. They wanted to hear her try to reach him.

### When both invitations are missed

A different reviewer read the timed captions and actions from an [earlier recorded path](evidence/wr2solo.json) with the opening skipped and both rides missed. This tested what the text carries alone. The reader saw several later lines before recording their first impression. It is a weaker test of the opening.

There was a **17 min 31 s dialogue gap** from the end of the sea exchange to the red house. The road still had engine and weather sound. The reader did not see why this trip mattered until the woman explained the afternoons at about 47 minutes. They understood the relationship by the end, though the last voice change was hard to follow in unlabelled subtitles. They described keeping the car moving as a way of keeping someone company.

</details>

## What still needs a first drive

- Check whether a driver spots the outdoor screen from a moving car without knowing where to look.
- Let new players describe the voices and the two different spaces they hear. Check the quiet path as well as the two rides.
- Listen through the recognition, loss, second ignition and return at real speed. Keep the script and silence intact while testing those transitions.

[How to run the first drive without giving away the story](IMPLEMENTATION_PLAN.md#first-drive-protocol)
