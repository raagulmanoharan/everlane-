# Elsewhere · Night patrol

[Start the game](https://everwild-exploration.vercel.app/) · [Watch the opening](https://everwild-exploration.vercel.app/review/night-patrol/opening.mp4) · [Read the independent review notes](remaster.md)

Every normal launch begins with a field recording from summer 1978. The 37-second film hands over to the running sedan on the causeway at Lantern Wharf. Click **Skip** or press **Esc**, **Space** or **Enter** at any point. If sound is blocked, tap **Enable sound**. Opening a saved route keeps its own start.

![The last boat leaving the player at Lantern Wharf](ferry.webp)

## Inside the car

Press **C** for the cabin. The card hangs to the left of the driver's forward view. The maintenance receiver and the paper book are clickable. **Y** plays a marine bulletin, **E** operates the ignition when stopped, **L** opens the book while parked. The notes depend on where you stop. Pull away to put the book down.

| The driver’s pass | Ignition and maintenance radio |
| --- | --- |
| ![Card](badge.webp) | ![Radio and keys](ignition.webp) |

![The caretaker's logbook at the harbour](log.webp)

## What changed in the playable county

The existing road survey, Touring Jolt simulation, chase and cabin rigs, ignition, wipers, weather and recorded engine remain in use. The existing survey already had the observatory, cinema, baths, lighthouse pier and an urban high street. The changes follow those locations and the visible history of their buildings.

| On the coast | On Alder Avenue |
| --- | --- |
| ![Terminal](terminal.webp) | ![Post office](office.webp) |
| ![Keeper's cottage](house.webp) | ![Alder Primary](primary.webp) |
| ![Orchard Picture Field](orchard.webp) | ![Playground](swings.webp) |

The ferry moves along the inlet and fades beyond the pier. The house, terminal and ferry stream with the lighthouse campus. The old school, shops, post office, garage, community rooms, flats and street furniture occupy existing parcels. The existing county remains quiet in between.

At North Meridian, park facing the forecourt in rain. A single local shader approximates the service wing in standing water. These three photographs use the test control for repeatability. The anomaly leaves the real windows dark.

| Ordinary wet court | A reflection | After the ripple |
| --- | --- | --- |
| ![No light](summit.webp) | ![Light in the puddle](reflection.webp) | ![Light gone](ripple.webp) |

The seven locations have eight possible variations, including a brief projector glow, speaker noise, a splash after shutdown, an old weather fragment, a lit room, a brighter stripe of paint and a still patch of woodland. There is one chance per eligible visit and a 3–7 minute initial quiet period measured in actual driving. After an event, 9–20 minutes of driving must pass before the next, and 35–55 before that particular event can return. The tests generated 2,500 simulated drives of 56 minutes, deliberately meeting each condition. 1,262 had no events. This is a check on the probabilities, not a player study.

## Film and gameplay

![The same locked camera on either side of the seven-second cut](baths-cut.jpg)

[Blue Hour Baths in the real-time world](baths.webp) · [Original ImageGen study](concept.webp) · [Blender production instructions and credits](../../../tools/patrol/ARCHIVE.md)

The film uses an offline picture for the first 34 seconds. The game keeps the car on the causeway, holds Jolt while the film plays and renders the final three seconds in real time. The weather, engine and receiver run through the game sound buses. The dispatcher and driver have timed subtitles and radio texture. The [voice slots](../../../src/patrol-audio.js) are still empty.

The screening copy includes a 24 fps readback of the actual chase camera and a separate capture of game audio under controlled rain. It demonstrates the edit and the intended camera movement. It cannot measure device performance. The in-game film and the screening copy are separate downloads. The game never requests the screening copy. The older silent [pull-away capture](https://everwild-exploration.vercel.app/review/night-patrol/drive.mp4) predates this change.

For reproduction, see [the production notes](../../../tools/patrol/ARCHIVE.md).
