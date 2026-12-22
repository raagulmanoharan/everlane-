# Elsewhere · The West Reach drive

[Open the annotated PDF](West-Reach-Field-Report.pdf?raw=1) · [Review all 13 items](PROGRESS.md#second-field-review)

**The photographer’s entry is the clearest improvement.** His hands separate at the door, his boot comes into view and the case follows his grip. All three blind AI reviewers preferred the new entry. The least convincing moment is still the Stranger looking across the car.

![The Greywater bend from the chase camera in the game](evidence/wr2-bend.jpg)

*Greywater Coast, 5.2 km. The reply now waits until the bend is in view. Turning away cancels it.*

These are game captures from a landscape phone layout on a software renderer. Tap a frame to inspect it. The last section contains story spoilers.

## 1 · The photographer

**Before** · Watch his hands above the case.

![Earlier pose with the fingers overlapping at the door](evidence/wr-photographer-middle.jpg)

**Revised** · The wider angle shows the first step and supports the change of grip.

![Revised entry with the case, grip and boot visible](evidence/wr2-photographer-middle.jpg)

**Where to look next** · Follow the [case into the footwell](evidence/wr2-photographer-ground.jpg), then check the [release](evidence/wr2-photographer-release.jpg) and [belt](evidence/wr2-photographer-contact.jpg). The seat still obscures some of the contact. The rig tests passed at both detail levels.

## 2 · Finding the cinema

**Before** · From road height the screen could pass for a billboard.

![The old screen from the lane](evidence/wr-cinema-lane.jpg)

**Revised** · The frame and stepped seating suggest a place where people once sat. Three blind reviewers recognised the cinema. A sign alone cannot trigger the line. Up close, the seats still look blocky.

![Framed screen over raked seating in the same view](evidence/wr2-cinema-lane.jpg)

## 3 · North Meridian

**Before** · The door disappears into the concrete.

![Old facility entrance](evidence/wr-meridian.jpg)

**Revised** · A darker recess gives the door depth. The larger sign met the size check at 25, 50 and 75 km/h in both directions and camera views. We still need to see whether someone unfamiliar with the road can read it in time.

![Revised door and sign](evidence/wr2-meridian.jpg)

## 4 · Two problems still visible

**The Stranger** · The hand now relaxes as he listens. Reviewers barely saw a difference in the pose. His stare looks too fixed and the collar forms a hard corner below his jaw.

![The Stranger sitting in the passenger seat after the page turns](evidence/wr2-paper-cabin.jpg)

**The trees** · The distant crowns vary in height and width. Patches still merge into one shape. A crown also looks suspended above the [far coastal ridge](evidence/wr2-continued.jpg). [Dry bend](evidence/wr2-trees-dry-0--15.jpg) · [42 metres on](evidence/wr2-trees-rain-42--15.jpg)

![Distant crowns along the wet road](evidence/wr2-trees-rain-0--15.jpg)

## 5 · What survived the drive

- **Both pickups** happened automatically with no brake input from the player. The scripted route completed all 18 events and fetched all 122 recordings. The keyboard restart kept the same position and 52.36 km/h across opening and closing the map.
- **Neither pickup** was required. A separate route skipped the film, missed both passengers and reached continued driving.
- **Audio** recovered from simulated interruptions in WebKit and Chromium. The first line started once. No engine samples downloaded twice.
- **Regression checks** passed across the narrative and exploration suites. One of 32 phone checks timed out and passed separately at the same limit. One earlier screenshot run crashed on a shared host under memory pressure. The repeat reached continued play with 25 frames captured.
- **Performance** · The same software renderer loaded the earlier build in 64.5 s. Three runs of this revision took 94.5, 94.7 and 63.3 s. The slower starts remain unexplained. Median draws rose from 188 to 189, triangles stayed at 412,047 and peak graphics estimates stayed near 136 MB. No passengers downloaded at startup. These figures cannot predict iPhone FPS.

The route used accelerated simulation with selected frames. Actual iPhone Safari and Intel Mac Chrome speed, thermal stability, live speakers and continuous full-speed motion remain unverified. Eleven AI critics reviewed anonymous samples. A new score needs three independent human playthroughs and matched reviews of the full experience.

## 6 · The later scenes

<details>
<summary>Show the red house, the empty seat, final voices and second ignition</summary>

### Keep an eye on the gate

The plot waits until it has left the camera and cabin mirrors. These two frames use the same staged camera position. Three reviewers preferred the quieter background, so the two closest buildings kept their earlier windows.

![The gate and vacant lot](evidence/wr2-empty.jpg)

![Red house at the same gate](evidence/wr2-cottage.jpg)

### Look in the mirror

![The Stranger looking across the car, with his reflection](evidence/wr2-stranger-last.jpg)

![The same seat and mirror are empty](evidence/wr2-stranger-vacant.jpg)

### Listen to the last call

Four lines changed. The researcher recorded both calls and the closing line as one take. The five voices still use the same model. The earlier Stranger readings won two blind comparisons, so they stayed.

**“June, can you hear me?”**

[Earlier recording](https://raw.githubusercontent.com/raagulmanoharan/everlane-/e0a3300741e6ec3637468a35ed339a5bb3ab689a/public/audio/story-v6/loss07.mp3) · [Revised recording](https://raw.githubusercontent.com/raagulmanoharan/everlane-/12a80aa1a53acf4392f5294d0626673100a84225/public/audio/story-v6/loss07.mp3)

**“We’ve lost her.”**

[Earlier recording](https://raw.githubusercontent.com/raagulmanoharan/everlane-/e0a3300741e6ec3637468a35ed339a5bb3ab689a/public/audio/story-v6/loss08.mp3) · [Revised recording](https://raw.githubusercontent.com/raagulmanoharan/everlane-/12a80aa1a53acf4392f5294d0626673100a84225/public/audio/story-v6/loss08.mp3)

### Turning the key

The existing cabin light moved closer to the hand. The prompt is larger on a phone. An early press cannot skip the silence.

![Previous second ignition](evidence/wr-second-key.jpg)

![New second ignition](evidence/wr2-second-key.jpg)

[Window return](evidence/wr2-return.jpg) · [Continued driving](evidence/wr2-continued.jpg)

</details>

[Full test record](QA_REPORT.md#west-reach-second-review) · [Next checks](IMPLEMENTATION_PLAN.md#second-west-reach-review)
