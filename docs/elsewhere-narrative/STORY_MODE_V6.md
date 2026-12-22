# Elsewhere · Story Mode V6

**Implementation brief and final dialogue | 60 minutes | Atmospheric driving, psychological mystery and existential horror**

This is the current narrative plan. It supersedes the earlier scripts, including the appointment, swimming baths, missing child, troubled household, missed turns, multiple timelines and destination tasks. Keep compatible work. The [storyboards and timing studies](README.md) are visual references. Use the lines and triggers below when the studies differ.

**Start on the latest game branch.** Inspect local edits and project instructions before changing anything. This documentation branch contains an older game snapshot. Read this folder without switching the game checkout to it. Audit first, then implement and test the first 20 minutes before expanding the story.

[Story and route](#story-and-route) · [Timed script](#timed-script) · [Environmental clues](#environmental-clues) · [Production](#production) · [Implementation and QA](#implementation-and-qa)

## Story and route

### What the player knows

A man is driving around an isolated island. He cannot remember arriving or where he was going. He overhears an older woman describing places just before he reaches them. Following her recollections is his best chance of finding out where he was headed. Two strangers seem equally lost. Then the woman begins describing **him**. He has no recollection of her.

### What the team knows

June is taking part in an experiment reconstructing human memories. The driver is her memory of her older brother, who died nearly forty years ago. They used to spend ordinary afternoons driving together. There was no destination. During the experiment he begins making decisions and forming memories independently. June dies, the island disappears, and he survives. When the world returns, the last thing he remembers is her.

Keep this explanation behind the scenes. Let the dialogue, the player's actions and the passenger window carry it.

### Direction

Begin with a beautiful, peaceful drive. Let small inconsistencies make familiar sounds uncomfortable. Keep the island deserted except for the two scripted hitchhikers. Preserve the naturalistic look, long silences and ordinary pleasure of driving.

No jump scares, gore, creatures, chases, digital glitches, hallucination filters or dramatic music cues. No walking, inventory, collectibles, objectives, dialogue choices, branching endings or forced camera movement during normal driving. Use brief in-engine cuts at safe stops. Keep chapter titles, event IDs and timers invisible.

### Two modes, one game

| Story Mode | Free Roam |
| --- | --- |
| One curated journey, two optional rides, authored weather and a conclusion | Existing unrestricted island, weather and driving controls |
| Show nearby geography first, reveal roads as travelled, hide unrelated destination suggestions | Preserve the full existing map, destinations and route planner |
| Continue driving after the credits | No mandatory story events, deterioration or ending |

Share the renderer, vehicle, roads, physics and world. Keep saves independent, retain existing Free Roam progress and avoid loading Story Mode characters in Free Roam.

### Route and pacing

Survey the real road graph. Prefer this order where the geography supports it.

Coast → coastal viewpoint → river and countryside → small settlement → forest → mountain road → suspension bridge → North Meridian vicinity → coastal descent → original coastal approach.

Aim for 45–50 minutes of relaxed driving. Measure the complete run, including stops and cinematics, against a 55–65 minute target. Dialogue heard while driving already counts toward driving time. Do not pad the journey with waits or slower vehicle tuning.

Use existing signs, believable diversions, roadworks or closed access roads sparingly. Prefer short alternate roads that reconnect. Allow stopping and turning around. No invisible walls, automatic steering, mandatory destination visits, route pins, completion percentages or padlocks. Keep map and physical restrictions specific to Story Mode.

### Event rules

- Use one ordered, data-driven sequence. Each event stores an ID, earliest time, preferred location, eligibility, dialogue, assets, completion and fallback. Persist active time, phase, travelled segments, completed events, passenger state, world variations and ending state at safe boundaries.
- Times below are active Story Mode time. Include listening and normal stops. Pause for menus, loading, hidden tabs and extended inactivity. Choose a natural opportunity in each window. Never interrupt a line or overlap conversations. Aim for 60–120 seconds of quiet between substantial scenes. Shorter beats written within a scene take precedence.
- Stage the opening and final coastal approaches on a validated, repeatable bend. Essential beats are the opening, first window, destination conversation, revelation, loss, restart and final window. Reserve time for them. Move route-independent essentials to a quiet stretch if needed. Optional missed encounters and location clues expire without blocking progress. Never play a location or behaviour claim that contradicts the drive.
- For each rider, offer a safe roadside stop. If ignored, continue without the passenger or dependent effects. Board only when safely stationary for about two seconds. Never grab the camera or pause physics to board a moving car. End the ride at a voluntary safe stop or during an unseen transition. Check direct views, mirrors and external cameras. If watched, keep the rider until a credible transition is possible.
- Treat speaker names as production labels. Support subtitles without exposing identities early. Each quote is exact. Italic directions are silent.

## Timed script

### 00:00–00:45 · Opening

Reuse the in-engine opening, audio unlock, skip, camera handoff and ignition. Replace conflicting legacy Story Mode introductions. Never stack openings or start the engine twice. Skipping the film must still leave the first drive and window playable.

**Shot 1.** Black. Room tone, a chair shifting, then a distinctive paper page turning. Save this exact sound for the Stranger. The voices feel close but in another room.

> **Man** “Take your time.”<br>
> **Woman** “I don't know where to start.”<br>
> **Man** “What's the first thing you remember?”<br>
> **Woman** “The rain.”

**Shot 2.** Rain becomes audible. Close droplets crossing the windscreen.

**Shot 3.** The existing off-white sedan on an empty coastal road.

> **Man** “What else?”<br>
> **Woman** “There was a car.”<br>
> **Man** “What colour?”<br>
> **Woman** “White.”<br>
> *Pause.*<br>
> **Woman** “Well, almost white.”

**Shot 4.** Close passenger window and interior.

> **Man** “Were you driving?”<br>
> **Woman** “No.”<br>
> *Pause.*<br>
> **Woman** “He was.”

**Shot 5.** Empty road disappearing into mist.

> **Man** “Where were you going?”<br>
> *Long pause.*<br>
> **Woman** “I can't remember.”<br>
> **Woman** “I think I'd recognise it if I saw it.”

**Shot 6.** Silence. ELSEWHERE. Return to the existing driving camera. Player turns the key.

### 00:45–10:00 · The coast

Give the player at least two uninterrupted minutes with rain, wipers, engine, wind and tyres.

**01 · The window · 03:00–05:00.** Approach the chosen bend while the ocean is still obscured.

> **Woman** “Somewhere around here.”<br>
> **Man** “What happens here?”<br>
> **Woman** “I used to wind the window down.”<br>
> *Pause.*<br>
> **Woman** “You could hear the sea before you could see it.”

The front passenger window struggles briefly, then lowers. Bring the ocean into the cabin before the coastline appears. Save the approach, sound and timing for the ending. Keep this warm and ordinary.

**02 · Familiarity · 07:00–09:00.** Only play on a verified approach with a bend about to appear.

> **Woman** “There should be a bend just up ahead.”<br>
> *Wait for the bend to emerge.*<br>
> **Man** “Like that?”<br>
> **Woman** “Yes.”<br>
> *Small pause.*<br>
> **Woman** “Exactly like that.”

### 10:00–20:00 · The photographer

At a suitable coastal viewpoint or lay-by, a man with an old camera stands clear of the lane. He raises his hand. Use the [photographer boards](README.md#b--a-lift-along-the-coast) for composition. Apply the shared stop and skip rules.

**Boarding, 5–8 seconds.** Exterior through wet glass, camera hanging from his shoulder, cut to dashboard. Door opens and closes. Seatbelt clicks. Return control. No elaborate entry animation.

> **Photographer** “Going that way?”<br>
> **Photographer** “Lovely.”<br>
> *After 20 seconds of driving.*<br>
> **Photographer** “Beautiful light today.”<br>
> *Pause.*<br>
> **Photographer** “I used to photograph absolutely everything.”<br>
> **Photographer** “My wife hated it.”<br>
> *Small laugh.*<br>
> **Photographer** “She'd say, put that thing down. You're missing the whole thing.”<br>
> *25–35 seconds of silence.*<br>
> **Photographer** “Funny thing is, when I think of her now...”<br>
> **Photographer** “I can only remember the photographs.”<br>
> *Pause.*<br>
> **Photographer** “I can't remember what she looked like between them.”<br>
> **Photographer** “Does that make sense?”<br>
> **Driver** “I think so.”<br>
> *Quiet driving. A camera shutter clicks.*<br>
> **Photographer** “Sorry.”<br>
> **Photographer** “Couldn't resist.”<br>
> *After about 45 seconds.*<br>
> **Photographer** “Anywhere around here will do.”

At the next voluntary safe stop, cut from the parked car exterior to the empty passenger seat and back to driving. No door sound. If the player drives on, follow the unseen exit rule.

**03 · The second photograph.** At least two minutes after his actual departure, once alone and with no dialogue, play the identical shutter sample once from the passenger seat. No camera movement, music or driver reaction. Cancel if he never boarded or if the next rider has boarded. Persist the one-shot state across reloads.

### 20:00–30:00 · Imperfect memories

**04 · The red house.** First approach to a suitable empty roadside plot with trees. Use an existing structure with a safe visibility variant where possible.

> **Woman** “There used to be a little red house here.”<br>
> **Man** “Where?”<br>
> **Woman** “Just past those trees.”<br>
> *Pause.*<br>
> **Woman** “Or perhaps I'm thinking of somewhere else.”

If the route gives a second view, restore the muted red house fully out of sight, clear of the vehicle and navigation. No forced return or visible pop. Use dialogue alone if the transformation is unsuitable. Skip if the description itself would be false.

**05 · The cinema · 23:00–27:00.** Pass a cinema or suitable adapted storefront.

> **Woman** “We used to watch the last ten minutes of whatever was playing.”<br>
> **Man** “Why only the last ten minutes?”<br>
> **Woman** “Because you could see the screen from the road.”

*A quiet laugh.* Leave this pleasant memory alone for a while.

**06 · The driver · 27:00–30:00.** A quiet stretch of driving.

> **Woman** “He never liked having the radio on.”<br>
> **Man** “Why?”<br>
> **Woman** “He said he liked listening to the car.”<br>
> *Pause.*<br>
> **Woman** “I always thought that was strange.”

Leave the player's audio settings alone. Let them listen to the engine.

### 30:00–40:00 · The stranger

Second and final rider. On an isolated forest road, mountain road or bridge approach, an ordinary man stands alone as the rain eases and the light fades. No threatening pose. Reuse the boarding cut and encounter rules.

> *After 30 seconds of driving.*<br>
> **Stranger** “How long have you been driving?”<br>
> **Driver** “I don't know.”<br>
> **Stranger** “Where did you start?”<br>
> **Driver** “I can't remember.”<br>
> **Stranger** “Yeah.”<br>
> *Long pause.*<br>
> **Stranger** “Took me a while to notice that, too.”<br>
> *About 40 seconds of silence.*<br>
> **Stranger** “Do you ever wonder what happens to you when nobody's thinking about you?”<br>
> **Driver** “What do you mean?”<br>
> **Stranger** “Somewhere, someone remembers you as a child.”<br>
> **Stranger** “Somewhere else, someone remembers you as an old friend.”<br>
> *Pause.*<br>
> **Stranger** “There must be hundreds of versions of you walking around inside other people's heads.”<br>
> **Driver** “I suppose.”<br>
> **Stranger** “What happens to all those people when the last person remembers them for the last time?”<br>
> *Another 30 seconds.*<br>
> **Stranger** “Can you hear him?”<br>
> **Driver** “Who?”<br>
> **Stranger** “Wait.”<br>
> *Silence. Play the exact paper-turning sound from the opening.*<br>
> **Stranger** “There.”<br>
> **Stranger** “The man who keeps asking her questions.”<br>
> *Long pause.*<br>
> **Stranger** “I wouldn't let him know you can hear him.”

End the ride unseen or with a short cut at a safe stop. No further conversation, music or explanation. The familiar page turn is the scare.

### 40:00–50:00 · Observation

**07 · The unfamiliar road.** Enter a previously unvisited stretch in this phase. Leave at least 60 seconds after the exchange.

> **Man** “Do you remember this road?”<br>
> **Woman** “No.”<br>
> **Man** “Are you sure?”<br>
> **Woman** “We never came this way.”<br>
> *Pause.*<br>
> **Man** “Then why are we here?”

**08 · The stop.** Only after the player voluntarily stops for several seconds. Skip if the player never stops. Recheck actual movement before each behavioural line.

> **Woman** “He's stopped.”<br>
> **Man** “Did you ask him to?”<br>
> **Woman** “No.”<br>
> *Only if the player starts moving again shortly afterwards.*<br>
> **Woman** “There he goes.”

**09 · North Meridian · 44:00–47:00.** The facility becomes visible or the car passes its approach. No entrance, stop or interior required.

> **Woman** “Oh.”<br>
> **Man** “What is it?”<br>
> **Woman** “I remember this place.”<br>
> **Man** “Is this where you were going?”<br>
> **Woman** “No.”<br>
> **Woman** “We never actually went inside.”

**10 · The destination · 47:00–50:00.** Essential. Reserve a quiet stretch even if prior visits or rides were skipped. Leave at least a minute of uninterrupted driving afterwards.

> **Man** “Do you remember where you were going?”<br>
> *Long pause.*<br>
> **Woman** “Nowhere.”<br>
> *She laughs softly.*<br>
> **Man** “Nowhere?”<br>
> **Woman** “We'd just get in the car.”<br>
> **Woman** “Sometimes we'd drive for hours.”<br>
> **Man** “Did you do that often?”<br>
> **Woman** “Whenever he had the afternoon off.”<br>
> *Pause.*<br>
> **Woman** “I can't remember a single thing we talked about.”<br>
> *Long pause.*<br>
> **Woman** “I remember being very happy.”

### 50:00–55:00 · The reveal

Essential. The room becomes clearer. Air conditioning, a faint recording device, chair movement, the familiar page turn. Keep the island in view and the car under player control. This is the first use of June's name.

> **Man** “June?”<br>
> **Man** “We're going to end the reconstruction shortly.”<br>
> **Man** “There's something I'd like to check first.”<br>
> *Pause.*<br>
> **Man** “Whose memory is this?”<br>
> **June** “Mine.”<br>
> **Man** “Where are you sitting?”<br>
> **June** “In the passenger seat.”<br>
> **Man** “And who's driving?”<br>
> *Long pause.*<br>
> **June** “My brother.”<br>
> **Man** “When did you last see him?”<br>
> **June** “Oh...”<br>
> **June** “He's been gone nearly forty years.”<br>
> *About 20 seconds of driving. Room tone continues.*<br>
> **Man** “June, can you hear me?”<br>
> **Driver** “Yes.”<br>
> *The room falls abruptly silent. Keep the car sounds. Five seconds.*<br>
> **Man** “June?”<br>
> **June** “That wasn't me.”<br>
> *Long pause.*<br>
> **Man** “Can you hear us?”<br>
> **Driver** “Is she alright?”<br>
> *June takes a breath.*<br>
> **June** “Oh.”<br>
> *A small trembling laugh.*<br>
> **June** “That's his voice.”<br>
> **Man** “June, did you remember him saying that?”<br>
> **June** “No.”<br>
> *A chair moves. The researcher speaks quietly away from the microphone.*<br>
> **Man** “Leave it running.”

Silence. No sting, camera movement, text or scientific explanation. Let the player realise the driver has spoken independently to the people conducting the experiment.

### 55:00–57:00 · The last memory

Essential. Gradually thicken distant fog, soften ambience and colour, fade selected map details and reduce distant lighting. Keep roads visible and collision and controls intact. No glitches.

> **June** “I remember the rain.”<br>
> *Pause.*<br>
> **June** “I remember the sea.”<br>
> **Man** “Take your time.”<br>
> **June** “There was someone with me.”<br>
> *Long silence.*<br>
> **June** “I can't remember who.”<br>
> *The room grows unsettled.*<br>
> **Man** “June?”<br>
> *Pause.*<br>
> **Man** “June, can you hear me?”<br>
> *A chair moves abruptly. Distant movement. The researcher speaks quietly.*<br>
> **Man** “We've lost her.”

The room goes silent. Continue driving for another few seconds. Fade environmental sounds, then the engine. Fade fully to black. Suspend the vehicle safely once obscured. Hold absolute silence for about eight seconds. No menu, credits or game-over message.

### 57:00–60:00 · Elsewhere

Essential. A familiar metallic key sound. The dashboard becomes faintly visible. Restore the existing ignition interaction and use the usual hint if needed. Let the player restart the engine.

Only during the preceding full blackout, if necessary, restore the car to a validated stationary position on the original coastal approach. Reuse existing assets. On ignition gradually restore the island. Show the roads the player personally discovered on the map and reuse encountered environmental variations where practical. No research voices, room tone or page turns return.

At the original bend the empty passenger seat is visible in the usual views. The passenger window struggles, then slowly lowers. Use the **identical** sound and sequence. The ocean is audible before the sea appears. Nobody asked for the window to open. The driver remembers.

After about 30 seconds of quiet driving, show ELSEWHERE. Minimal credits over uninterrupted gameplay. Continue indefinitely. No child, further speech, text explanation or additional supernatural effect.

## Environmental clues

Place these among ordinary local adverts. Use natural scale, restrained period typography, imperfect placement, faded paint and weathering. Keep most surroundings mundane. No prompts, highlighting, journal, inspection mode, collection tracking or extra lore. The plan must work for a player who misses every clue.

| Clue | Placement and exact copy | Treatment |
| --- | --- | --- |
| 1. Tourism billboard | Early coast. **VISIT MERE COUNTY** / A place you'll always remember. | Faded photograph of this island. |
| 2. Camera advert | Coastal viewpoint or first settlement. **FENWICK 35** / Keep the moment. | Analogue camera matching the photographer's fictional brand. |
| 3. Cinema marquee | Town. **THE LONG AFTERNOON** / Last showing 8:30 | Fictional film. A closed or weathered cinema works. |
| 4. Roadside photograph | Bus shelter or village noticeboard. No caption. | Capture the nearby coastal road in the actual game with an almost-white sedan in the distance. |
| 5. Recruitment poster | Late settlement or shelter. **NORTH MERIDIAN** / Participants wanted / A study of autobiographical memory | Modest poster. Set the study description in small print visible when slowing down. |
| 6. Facility sign | Approach to existing facility or adapted building. **NORTH MERIDIAN** / Research Facility / Authorised access only | No further explanation. |
| 7. Red house | At the trees in event 04. | One ordinary building with the optional visibility change. |
| 8. Returning billboard | Original coastal road near the ending. | Reuse clue 1, optionally more weathered. Same message. |

## Production

### Atmosphere and sound

| Time | Direction |
| --- | --- |
| 00–15 | Soft overcast light, light rain and occasional sun. |
| 15–30 | Rain subsides. Muted countryside. Bring out wind and distant water. Keep the deserted-world audio direction. |
| 30–40 | Longer shadows, cooler forest roads and reduced activity. |
| 40–50 | Dusk, valley mist and distant lights appearing. |
| 50–57 | Increasing stillness and reduced distant visibility. |
| 57–60 | Soft early light recalling the opening. |

Use existing weather and time controls. Blend changes smoothly. Keep music extremely sparse. Research audio grows clearer as the story progresses. Place the hitchhikers beside the player using spatial audio where supported. Reuse the same four sounds throughout the story. The shutter, page, window mechanism and ignition must be recognisable on their return.

### Assets and Blender

Audit existing assets before commissioning work. Reuse the car, geography, buildings and billboard surfaces. Use texture atlases and simple geometry. No new interiors. Inventory the two riders, vintage camera, house variation, road photograph, billboard, signage, adverts, recruitment poster and required audio. Verify reuse rights.

Follow the project's reference-first visual workflow. Review the [five boards and original studies](README.md) against the actual game. Generate visual references before making new assets. Distinguish concept work from runtime captures. Keep storyboard media and documentation outside the playable bundle.

Prepare riders in Blender or adapt licensed models. Start with the photographer. Validate him inside the car before producing the Stranger. Prioritise believable proportions, silhouette, clothing, hands, seated posture and scale. Share a skeleton where useful. Use controlled angles, restrained poses, optimised GLBs, compressed textures and appropriate LODs. No elaborate walking, facial capture, lip sync or persistent NPC simulation.

## Implementation and QA

### Integration

Inspect actual current equivalents of these paths. They may have changed.

- Opening and handoff — `src/main.js`, `src/patrol-opening.js`, `src/patrol-script.js`.
- Encounters and sound — `src/second-bell-browser.js`, `src/second-bell-story.js`, `src/rear-passenger-door.js`, `src/june-voice-bank.js`, `src/cockpit.js`, `src/drive-audio.js`.
- Discovery and map — `src/discovery-journal.js`, `src/county-map.js`, `src/county-route-planner.js`.

Reuse compatible camera, input suspension, audio, ignition, passenger, dialogue, discovery and save hooks. Check seat and door placement before adapting an existing encounter. Prevent old narration or experimental encounters from running over V6. Keep narrative logic outside physics and rendering hot paths. Lazy-load assets. Avoid testing every event every frame.

### Sequence of work

| Phase | Deliverable and verification |
| --- | --- |
| 0. Audit | Inspect actual branch, local changes, instructions, build and reusable systems. Identify conflicts and gaps. Measure route duration and performance baseline. |
| 1. Foundation | Separate modes, select the route, implement the ordered controller, progressive map, saves and developer controls. Verify isolation. |
| 2. First 20 minutes | Opening, ignition, first window, photographer, delayed shutter and first clues. Play and capture the full segment, including an ignored pickup. |
| 3. Middle 20 minutes | Red house, cinema, engine conversation, Stranger, page turn and weather progression. Verify conditional lines and unseen exits. |
| 4. Final 20 minutes | Observation, North Meridian, destination, reveal, death, blackout, player ignition, window return and credits. Verify continued driving. |
| 5. Polish | Voice performances, sound mix, visuals, timings, performance, regression checks and full-length playthroughs. |

Begin with the audit and proceed through implementation. Verify each phase in the running game before expanding scope. Do not stop at documentation.

### Ownership and tracking

The integration lead owns shared files, contracts, review and the running build. When using multiple agents, split independent work by ownership. A handles sequence, lines, triggers and saves. B handles geography, map and clues. C handles characters and encounter cinematics. D handles opening, ending, sound and atmosphere. E independently tests routes, performance and regressions. Avoid concurrent edits to shared integration files. Keep to the two riders, one route and one ending.

In the implementation checkout maintain `docs/story/IMPLEMENTATION_PLAN.md`, `SCRIPT.md`, `PROGRESS.md`, `ASSET_REGISTER.md` and `QA_REPORT.md` under that directory. Link back to this V6 source. Track each scene's status, assets, trigger, fallback, visual and audio evidence. List open issues honestly.

Add developer-only controls for scene jumps, accelerated narrative time, individual triggers, state inspection, ending tests and Story Mode reset. Confirm timing with real full-length runs as well.

### Regression and acceptance criteria

- Protect suspension, steering, braking, tyre grip, collision, camera, engine, wipers, ignition, streaming, terrain, water, sound, navigation and Free Roam. Do not retune the car for the story.
- Compare equivalent routes and settings before and after changes. Record frame times, stutter, startup, memory and transferred assets. Test Chrome on the target MacBook Pro when available. Report hardware or tests unavailable. Investigate meaningful regressions before advancing.
- Test normal, fast and slow drives, both pickups accepted, either or both skipped, missed clues, turning around, voluntary stops, save and resume, mode switching, blackout, restart, credits and continued driving. Confirm one-shot sounds and no progression deadlocks.
- The opening feels relaxing. The photographer feels ordinary. His second shutter makes players glance sideways. The red house invites doubt. The page turn becomes unsettling. The driver's reply surprises the player. The ordinary afternoons matter. The second ignition feels impossible. The final window communicates the reversal without a word. Ask playtesters what they understood before explaining the premise.
