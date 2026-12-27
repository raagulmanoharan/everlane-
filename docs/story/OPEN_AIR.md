# Elsewhere · The view from the road

[Phone-friendly PDF](West-Reach-Desktop.pdf?raw=1) · [Desktop checks](QA_REPORT.md#desktop-approach) · [Open work](PROGRESS.md#desktop-story-review) · [Route](ROUTE.md)

[![View as the player approaches the open-air theatre at 52 km/h](evidence/wr3-cinema01.jpg)](evidence/wr3-cinema01.jpg)

**24:29 · Greyhaven at 52 km/h.** The first line starts as the outdoor screen comes into view on the right. The second follows as you pass the gate. By the third, the theatre is behind you. The [repeat drive](evidence/wr3-pass.jpg) reached the same cue at 24:28.

**Desktop check** · [58 min 23 s of active game time](evidence/wr3native.json). Both lifts, the return to the coast, credits and driving afterwards. The desktop browser displayed all 122 lines in order and fetched all 122 recordings. Keyboard input and an accelerated lane-following test driver exercised the actual game. The images show selected moments from the drive. [How it was tested](QA_REPORT.md#desktop-approach).

## The open-air theatre

“We used to watch the last ten minutes of whatever was playing.”

The old screen sat between two mill buildings. From a passing car it was hard to tell where one wall ended and the screen began.

![The previous Greyhaven screen beside a factory](evidence/wr3-before.jpg)

**Before** · Desktop WebGPU, 1600 × 900. Camera on the approach looking right. The image was captured in the game with the QA camera.

The new screen stands on its own about 301 metres farther uphill. From the road you can see under the projection panel and between the seats. Six rows of wooden benches share a central aisle. The sign for *The Long Afternoon* sits apart from the screen. The [design study](../art-direction/west-reach/open-air-study.webp) shows the intention.

![The new Greyhaven field from a road-height camera](evidence/wr3-field.jpg)

**After** · Desktop WebGPU, 1600 × 900. This is the same camera study on the new approach. The locations differ. Both are real game frames. Tap either image to enlarge it.

[![The gate, sign, benches and supports from the roadside](evidence/wr3-gate.jpg)](evidence/wr3-gate.jpg)

**At the gate** · The sign and fence use the same materials as the older road fittings. The seating rises away from the lane. The small closed gate is part of the roadside barrier.

**Blind identification.** The reviewer saw the new image first with no description. They called it “a roadside outdoor movie theater, probably a drive-in” and gave 9/10 confidence that it was a cinema. They read the sign but briefly mistook the screen for a billboard. The previous image looked like an exposed auditorium to them. This tests recognition from a still. It says nothing about whether a moving player will look right in time.

The cinema conversation is optional. The driver has to see the front of the screen during the 23–27 minute window. Passing the old site, looking away, passing too early or coming back in the opposite direction should leave only the sound of the drive.

## At the wheel

![The almost-white sedan above the coast](evidence/wr3-car.jpg)

**00:16** · The opening camera on the desktop build. The reviewers received the prologue without the premise.

![The passenger window during the early memory](evidence/wr3-window.jpg)

**04:59** · First window on the second desktop drive. The initial capture returned a stale chase frame. We excluded it, waited for the actual display to catch up and checked the new screenshot against the raw WebGPU surface. The two readers received this replacement before they saw the reveal.

![Greywater at the reply to the prediction](evidence/wr3-bend.jpg)

**07:30** · The player is doing 47 km/h as the road bends out of sight. The line is tied to a visible curve.

![The photographer entering, with the camera on his hands](evidence/wr3-photographer-middle.jpg)

**12:46** · The cut favours the hand and case. The photographer’s face leaves the top of the frame.

![The photographer beside the player](evidence/wr3-photographer-cabin.jpg)

**13:11** · Passenger-side glance during the ride. Both reviewers understood the photographer’s account of his wife. Neither could immediately assign the driver’s first answer.

![The car seen from outside at the photographer’s departure](evidence/wr3-photographer-last.jpg)

**15:34** · Both readers thought the car looked empty from outside. Check what is visible through the glass during the moving shot before judging the exit.

![Greyhaven street on the first line about the house](evidence/wr3-house01.jpg)

**22:44** · The empty site. Both reviewers wondered where the trees were. The line about the trees actually comes six seconds later, around 88 m farther on. This frame alone cannot settle whether they are visible at the right time.

![A figure waiting on the verge](evidence/wr3-stranger-hail.jpg)

**32:43** · The second approach cuts to the shoulder as the car slows. This is the first view where the silent reader could clearly place the driver.

![The passenger glancing over at the page sound](evidence/wr3-paper-cabin.jpg)

**35:53** · The passenger turns while the [previous cabin view](evidence/wr3-stranger-cabin.jpg) stays familiar. The listener recognised the sound from the opening. The [empty seat at 36:33](evidence/wr3-stranger-vacant.jpg) left the two readers with different impressions of how the man left.

![The unmoving car during the exchange about the driver stopping](evidence/wr3-stop01.jpg)

**42:07** · The test driver braked voluntarily. Speed reached zero. A still cannot show the deceleration or tell the viewer whose choice it was.

![The facility as the dialogue begins](evidence/wr3-meridian02.jpg)

**45:47** · The sign is on the left. Neither reviewer could name this place from the approach frame. Check how long a moving driver can actually read the lettering.

## Does the story hold together?

**The emotional arc is there. The first playthrough still needs work.** The voices, images and controls need to tell the same story even when the driver ignores an invitation. The player should be free to spend time alone without feeling that the story has stopped.

**My call** · Keep the ending. First separate the voices in the room from the voices in the car. Check the line of trees and the research entrance from a moving car. Then sit through the quiet route that misses both rides. I would hold off on new dialogue until someone has played it at normal speed.

The earlier reviews compared short clips, stills and lines. Those tests helped with hands, voices and materials. They could not tell us what a first-time player understood after an hour. The accounts below come from independent AI reviewers who received no synopsis. None is a human playtest.

<details>
<summary>Read the findings, including the ending</summary>

### Two first readings in stages

Two reviewers received the same desktop frames and timed lines in order. One also heard the dialogue and sound mix. They gave an account after each section before seeing later material.

- **Opening.** Both identified a passenger trying to recall a journey. Neither was sure whose perspective they had taken. One suspected an accident. The sound reviewer found the interviewer’s questions too evenly paced.
- **First ride.** They separately questioned whether the photographer was the man from the opening. Neither could reliably place “I think so.” The sound reviewer found the engine tone repetitive in the shortened offline mix. Its fixed engine inputs cannot establish how the live motor sounds.
- **House and cinema.** Both understood a shared ritual. One saw a billboard until the line explained the screen. The other recognised it immediately. Both wondered why they only caught the endings. By the radio memory they were curious about the two people’s relationship.
- **The second passenger.** Before seeing the ending, both concluded that the player might be someone the woman was remembering. The page sound helped the listener separate the driver from the interviewer. The other reader found the passenger’s hands stiff. Neither could establish the details of his departure from the stills.
- **The unfamiliar road and the stop.** Both thought the driver could make choices independently. Both read the lack of a destination as the point of the trips. They wanted to know whether the driver could reach the woman. Neither could identify North Meridian.
- **The last answer.** Both identified June and her brother and recognised that he answered independently. They each interpreted the second ignition and empty seat as the brother continuing to remember her. Neither was certain whether June died or contact ended. The subtitle reader could not place “Leave it running” and “I can’t remember who.” The listener wanted less explanation in the Stranger’s speech and more variation in the car sound.

> “I think June’s memory of her brother became capable of remembering her.”
>
> — Reviewer with the sound mix

> “The empty seat and partly lowered window echo 04:59 beautifully. Now he’s the one left with a trace of her.”
>
> — Reviewer using captions and pictures

### One complete listen

The reviewer heard all 122 lines in order, including the room sounds, both passengers and the final ignition. The [offline game mix](evidence/wr2-rides.json) runs 12 min 18 s. The mix shortens long driving gaps while preserving the passenger pauses and blackout. It cannot establish how quiet stretches feel at the wheel.

The listener first suspected an accident. They heard five voices but initially thought the interviewer was driving. They also wondered if the photographer was the man the woman remembered. The second passenger’s warning separated the interview from the car.

The listener described the driver as a memory of June’s brother that could hear, choose and speak for itself. They connected the last window with the first sea memory. They could not place the research building by ear. June went from recognising her brother to losing him faster than they expected. They wanted to hear her try to reach him.

### The last call

![The driver answers while the car keeps moving](evidence/wr3-reveal14.jpg)

**51:19** · The driver speaks. The road keeps moving. The question is whether a player knows whose voice answered.

![The final recollection on the darkening coast](evidence/wr3-loss05.jpg)

**56:16** · There are about three minutes between “Leave it running” and June’s next recollection. The shortened sound mix collapses that break. Check the emotional timing at real speed before changing the lines.

![Waiting for the player to turn the ignition](evidence/wr3-key.jpg)

**56:57** · After the blackout the player has to turn the key. The earlier attempt to press E during the silence did nothing.

![The return to the passenger window near the sea](evidence/wr3-return.jpg)

**57:14** · Compare with [the first window](evidence/wr3-window.jpg). The same passenger-side view returns without dialogue. [Driving continues after the credits](evidence/wr3-continued.jpg).

### When both invitations are missed

A different reviewer read the timed captions and actions from an [earlier recorded path](evidence/wr2solo.json) with the opening skipped and both rides missed. This tested what the text carries alone. The reader saw several later lines before recording their first impression. It is a weaker test of the opening.

There was a **17 min 31 s dialogue gap** from the end of the sea exchange to the red house. The road still had engine and weather sound. The reader did not see why this trip mattered until the woman explained the afternoons at about 47 minutes. They understood the relationship by the end, though the last voice change was hard to follow in unlabelled subtitles. They described keeping the car moving as a way of keeping someone company.

</details>

## What still needs a first drive

- Check whether a driver spots the outdoor screen from a moving car without knowing where to look.
- Let new players describe the voices and the two different spaces they hear. Check the quiet path as well as the two rides.
- Listen through the recognition, loss, second ignition and return at real speed. Keep the script and silence intact while testing those transitions.

[How to run the first drive without giving away the story](IMPLEMENTATION_PLAN.md#first-drive-protocol)
