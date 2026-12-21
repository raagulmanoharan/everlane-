# Elsewhere 2.0

A browser driving and photography game set in a deserted, gloomy county. Mere County is a fixed 76.8 × 80 km world with a connected road network, sweeping forks, regional loops, lakeside drives and grade-separated interchanges. Three city districts, three villages, forests, countryside, lakes and wet badlands give the routes distinct character. Connected dirt tracks and signed roadwork diversions add slower journeys. Nearby scenery streams around the car. Twelve unique Night Survey destinations give players places to discover, photograph and revisit.

[County road atlas, gameplay frames and driving tests](docs/art-direction/rainshadow/README.md) · [Scenic drives, screenshots and Blender files](docs/art-direction/headlands/README.md) · [Previous release](https://everwild-exploration.vercel.app) · [Crosstown Hill screenshots](docs/art-direction/crosstown/README.md) · [High Pass screenshots](docs/art-direction/high-pass/README.md) · [Storm break screenshots](docs/art-direction/storm-break/README.md) · [District review](https://everwild-exploration.vercel.app/review/county-districts.html) · [Road and scenery review](https://everwild-exploration.vercel.app/review/scenic-routes.html)

Driving stays on the [Mere County road network](docs/performance/ROAD-ONLY.md). Take any turn, including gravel roads, bridges and landmark approaches. There is room for a skid on the verge. If a crash sends the car beyond the shoulder, the game returns it to the last safe stretch facing along the road.

## Night patrol

[Open Elsewhere](https://everwild-exploration.vercel.app/) to start the film. It runs for 37 seconds and hands you the wheel at Lantern Wharf. **Esc**, **Space**, **Enter** or **Skip** go straight to the running sedan. Use **Enable sound** if the browser blocks audio. Reload to watch again, or [go directly to a drive](https://everwild-exploration.vercel.app/?opening=0). Existing route links retain their own starts.

**C** shows the cabin. With the car parked, press **L** to read the local entry in the maintenance book and **E** to turn the engine off or restart it. **Y** listens to the maintenance receiver. The book and microphone also work by clicking them in the cabin. These are optional. [See the production notes and frames](docs/art-direction/night-patrol/README.md).

## Scenic drives

Select **Scenic drives** on the main menu. **The Narrows** (`/?route=sound&view=chase`) takes the coastal fork for two tidal crossings. **Crescent Water** (`/?route=crescent&view=chase`) climbs the west saddle, follows a glacial lake and joins the regional network again on the other side. The [county map and elevation profiles](docs/art-direction/rainshadow/Elsewhere-Road-Atlas.pdf) show each choice.

**North Meridian** (`/?route=meridian&view=chase`) winds through [three hairpins, two dips and a bank of low cloud](docs/art-direction/churam/README.md). The observatory sits 145 m above the start of the 2.14 km drive. **Keeper’s Pier** follows an exposed inlet to a lighthouse. Both are connected to the same county, so you can keep driving when you reach the destination. Press **C** for the cabin and **Esc** for Settings → Show FPS.

## Run

Use Node.js 24 (or a version supported by Vite 7) and npm. Desktop play needs a browser with native WebGPU. Phones can also use WebGL 2 with floating-point colour buffers.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Both builds ship the one county selected by `src/county-release.js`.
Historical terrain stays in the checkout for comparisons and offline tools.
`npm run build` includes the published review galleries in `dist/`.
For a smaller game-focused distribution, `npm run build:game` writes
`dist-game/` with runtime files, credits, licenses, and the review material
linked from the in-game credits.
This saves distribution space. Normal gameplay fetches the same assets from either build.
Preview it locally with
`npm run preview -- --outDir dist-game`.

Drive forward with W/Up, reverse with S/Down, and steer with A/D or Left/Right. Space applies the handbrake. Holding reverse while moving forward slows the car before engaging reverse. C changes camera. Move the mouse to look around. R requests a soft-fade return to the road. T switches the world radio on or off. The passenger-seat instant camera opens photo mode, with a local gallery.

Press **Esc** or **M** for the whole county, then select a model, a road or an entry in **Places**. The line follows actual junctions from your current position. Browse places with **←** and **→**, then press **Enter** to set the route. The county stays in one view. During the drive the translucent trace at the top left follows the car with its heading up. **U** hides the HUD. Right-click or press Backspace to clear directions. Press Esc or M to drive again. A brief arrow appears near forks where you need to turn.

Open `/?route=crosstown` to drive the full kilometre of Old Crosstown Hill. Add `&weather=rain`, `&time=night`, `&view=cockpit` or `&direction=return` to change the drive. [View the gameplay gallery and test results](docs/art-direction/crosstown/README.md).

For the forest road, open `/?route=high-pass&view=chase` on this build.
Add `&direction=return` to face the opposite direction or press C to see the road from inside
the car. The [High Pass gallery](docs/art-direction/high-pass/README.md) includes
the road before and after the change, with a separate link to the concept.

For the storm-break view, open `/?route=storm-break&view=chase` on the game
server. Press C to switch between chase and cockpit. The default game keeps
the cockpit and rotating drive starts. The [visual review](docs/art-direction/STORM-BREAK.md)
includes gameplay captures and performance measurements.

Day and night progress over a 30-minute cycle, with gradual dawn and dusk. A faint blue night sky gently illuminates unlit scenery while local lamps and red research bays remain distinct. See the [night-sky lighting comparison](public/review/night-sky-fill.html) and [validation notes](docs/qa/NIGHT-SKY-FILL.md).

During loading or at the main menu, tap **Sound** to hear rain on the windscreen, the wipers and distant thunder. The title looks out of your sedan on Greywater Coast. Reduced motion loads a still of the coast. Starting the opening or a drive releases the film and its sound.

### Play directly on a phone

Open the game in your phone browser and turn it sideways. Choose **New Journey** for the opening or **Free Drive** for the entire map. Tap or drag on the left rail to set the throttle. Lift to keep that power or slide back to the small mark to coast. Hold **Brake** to slow down. Let go to resume the set power. Sweep the right arc to steer and lift to centre. Slide below idle to reverse. Reverse and the handbrake both clear set power. Drag the scenery to look around.

The bottom row has **Map**, **Handbrake** and **Settings**. Open Settings to switch views, take a photo, cycle the wipers, tune the radio or mute sound. Stop first to turn the engine or parking lights on or off. Driving away restores automatic lighting. On a keyboard, press **O** to switch the parking lights at a stop. Use **Game → Repair and reset car** for recovery. Saves stay on that device.

The phone profile uses the same roads and handling. It reduces vegetation detail with distance, caps scene pixels and mirror updates, and uses smaller prefiltered materials on the vehicle and scenery. The built phone game keeps pavement compressed and unpacks nearby road and collision data into a 4 MiB cache. The mobile build keeps a 7 × 7 tile window through launch and driving and decodes local building records from the same offline county. It trades dynamic shadows and desktop screen effects for lower memory and graphics load. A first visit still downloads the county, so use Wi-Fi for the first drive. Browsers without either supported graphics path show a copy-link screen.

If the game reports **Graphics connection lost** or **Drive interrupted**, tap **Try again**, then **Continue**. The game tries to save a safe lane position. A browser that closes the tab abruptly can only recover the last completed checkpoint. On iPhone, and when the game detects an interrupted drive in the same tab, it runs with a smaller scene, fewer pixels and one frame in flight. You can also append `?graphics=safe` to the game address (or `&graphics=safe` after an existing query). This option prefers WebGL 2 if supported, keeps your usual controls and uses your existing save.

### Use a phone as a remote

To control the desktop game from another device, choose **Phone** in the desktop toolbar and scan the QR code. The desktop pairing panel closes automatically. The phone is a landscape controller with **DRIVE**, **BRAKE** and **HORN**, and tilt steering enabled by default (allow motion if prompted). Disable tilt or adjust it in **Settings**; steering arrows appear when tilt is off. Interrupted connections retry automatically, and lost input brakes the car. Release held buttons before resuming after an interruption. Desktop driving keys take priority. Use HTTPS and preferably the same Wi-Fi. See [phone controller setup, hosting and checks](docs/PHONE-CONTROLLER.md).

The county spans 76.8 × 80 km including its western sea, with a 74 km coastal route, two city grids, Greyhaven, village streets and winding regional circuits. See the [map and actual game screenshots](public/review/coastal-county.html).

Every visit loads the same versioned county. `?seed=` no longer changes the geography; old destination links still resolve by landmark ID. Copy directions from the discovery notebook to share a persistent entrance. The map shows all twelve landmark models. Visiting them unlocks their notebook entries. Existing local photographs and discovered places are preserved.

Road geometry is authored offline with the open-source OpenDRIVE `scenariogeneration` library, then sampled into checked-in binary assets. Runtime terrain grading, visible pavement and vehicle collision query the same atlas. Procedural decoration remains a way to fill resident tiles reproducibly, not a way to create an endless map. See [the fixed-world architecture and bake workflow](docs/FIXED-WORLD.md).

Research sectors use red practical lights, warm road lamps and the natural cool night sky. Weathered concrete and machinery sit behind security fences, with covered open vehicle entries, guardrails and closed maintenance gates. The intended paved routes and exits stay drivable. See [campus lighting, wear and access](docs/art-direction/CAMPUS-LIGHTING-WEAR.md) and the [actual gameplay comparison](public/review/campus-lighting-wear.html).

Wet-road reflections follow the asphalt aggregate and irregular water film. Two covered research bays use broad red fill, while surrounding campus lighting stays local. See [road grit and red bays](docs/qa/ROAD-GRIT-RED-FILL.md) and the [matched gameplay comparison](public/review/road-grit-red-fill.html).

## Implementation

- Three.js 0.187 WebGPU/TSL with a phone WebGL 2 fallback, Jolt Physics 1.1.1 fixed-step vehicle dynamics and streamed terrain with a 121-chunk retention cap.
- Terrain-aware road networks, lake bridges, destination-connected flyovers, grounded shoulders and barriers.
- Native EZ Tree geometry, instanced botanical undergrowth, pooled grass and distant forest impostors.
- Procedural villages, residential blocks, service yards and licensed offline Building Tools landmark assets.
- Gloomy rain/mist/night lighting, existing-light headlamp scattering, restrained bloom, halation, grain and motion blur. Screen-space ambient occlusion is disabled.
- Recorded motor, shift, horn and road-surface audio over Web Audio, with separate collision Foley and synthesized wind, rain, thunder, neon and radio tuning; verified-at-curation-time public radio sources. The original recording bank remains the default; `?audio=matched-car` and `?audio=quiet-cabin` select candidates.
- Twelve fixed authored sites, a shared billboard atlas, bounded discovery notebook and versioned county links.

Source is in `src/`; runtime models, textures and review images are in `public/`. Asset provenance is recorded in [ASSET-CREDITS.md](ASSET-CREDITS.md) and adjacent license files. Runtime dependencies are pinned by `package-lock.json`. Generated builds, local evidence and caches are ignored by Git.

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and checks, and
[World architecture](docs/WORLD-ARCHITECTURE.md) for the current extension points
and streaming constraints. A license for the project's original source has not
yet been selected; third-party materials retain their own recorded terms.

## Checks

`npm test` runs the quick Node regression suite. `npm run test:world` runs
longer generation, driving and streaming checks. Both create `artifacts/` for
reports on a fresh checkout. Individual checks can also be run directly:

```sh
node tests/authored-sites.mjs
node tests/discovery-detours.mjs
node tests/authored-discovery-renderer.mjs
node tests/road-safety.mjs
node tests/lake-bridge-driving.mjs
node tests/scenery-streaming.mjs
node tests/cinematic-clock.mjs
node tests/postprocessing.mjs
node tests/local-lighting.mjs
node tests/light-dust.mjs
node tests/mood-weather.mjs
node tests/storm-budget.mjs
```

Browser capture scripts in `tests/` use Playwright and Chromium; their current paths target the managed development workspace and local preview port 5402. `?qa=1` enables their deterministic inspection controls. Historical WebGL captures and fresh software-WebGPU captures are separate evidence; neither establishes hardware frame rate.

Designated research halls, service arcades and campus streets are drivable; personnel rooms, stairs, machinery, pools and narrow piers remain outside vehicle routes. Stations are operated by third parties and can change availability. Local photos and finds stay in the browser profile unless exported/shared.
