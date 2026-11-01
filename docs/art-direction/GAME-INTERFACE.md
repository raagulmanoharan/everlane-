# Everwild interface

The redesign uses one restrained visual system for loading, the title screen,
pause and settings, driving chrome, the radio, camera, photographs, Night Survey,
errors and credits. Charcoal green, warm ivory, small amber accents, locally
hosted type and fine line icons replace the assorted circular glyph buttons and
unrelated panels.

The reference was generated before implementation:
[interface concept](references/game-interface-concept.png), ImageGen original
`exec-4ebf21aa-9b35-44b9-b25f-d0e0fbba0816.png`. It is a concept, not gameplay.
The title background is a real render of the seeded game, with its HUD hidden,
saved as `public/assets/ui/title-road.jpg`. No generated scenery image is used
as the game world or menu background.

The phone landing page uses a static 2560 × 1600 JPEG captured from the native
nightfall scene. Portrait and landscape crops keep the car visible, and a dark
gradient preserves readable text. Copy game link is the only button. It follows
the existing interface concept above; no generated scenery replaces the game.

`node tools/capture-mobile-still.cjs` captures the opening road with wet asphalt,
low mist and the HUD hidden. The camera transform is restricted to the offline
capture server. It saves the full-resolution image directly at JPEG quality 95;
there is no GIF palette, frame extraction or upscaling. Source commit, dimensions
and hash are recorded in `public/assets/ui/provenance.json`.

The image source is assigned only after mobile device detection. The old GIF,
video playback, animation handlers and duplicate poster are removed. No game
engine or WebGL starts on phones, and desktop/controller pages do not fetch the
mobile image. If the image fails to load, the text and copy button remain usable
against the dark background. `node tests/mobile-entry.cjs` checks mobile/tablet
layouts, the static high-resolution image, shared destination links, clipboard
fallback, desktop entry and controller routing, with browser screenshots under
`artifacts/mobile-entry/`.

`src/game-ui.js` owns title/pause navigation, settings and focus; `style.css`
contains the shared tokens and shell/HUD. Photography and the county notebook
own their scoped styles in `src/ui-photography.css` and `src/ui-journal.css`.
The camera retains its real optical aperture and hardware, with finer etched
brightlines, quieter internal reflections and a small focus mark. The camera shows only Back, Photos and the shutter; optical readouts and instructional overlays are omitted.

Normal startup shows preparation progress and then the title screen. Play
starts the drive. The HUD uses matching 36px boxed buttons with 17px icons:
radio, driving view and instant camera at the bottom left, with controls info,
hide HUD and a hamburger menu at the bottom right. Both sides share a 24px
bottom inset; touch layouts use 44px hit targets and lift them
above the driving controls. The radio button expands horizontally into one
shared box with the station, frequency and small tuning arrows. Power off
collapses it back to the icon; button and M both toggle it. There is no floating
radio panel. Expansion respects the interface reduced-motion setting.
Toolbar buttons are unfilled with faint borders and muted icons. Active states
do not add a fill or amber highlight; hover adds only restrained contrast.
The expanded radio is 184px wide and ellipsizes long station titles, retaining
the full title in its tooltip.
Escape or the persistent hamburger button opens pause. Controls,
settings and the field guide are explicit panels; Escape returns one level.
Return to title keeps the current drive in memory, and Continue returns to that
same session. It does not promise a saved vehicle position after reloading.
Phone controller is a visible action in both the title and pause menus. Pairing
from the title waits for Play before accepting driving input; cancelling keeps
the title open. Pairing from pause resumes after connection, while cancelling
an unpaired session leaves the game paused. The dialog retains its short QR
instructions and same-Wi-Fi guidance.
Menus freeze driving and weather, clear held inputs, suspend driving/radio audio
and reset frame timing on return. Hidden background controls are inert. Keyboard
focus stays inside menus. Settings never trigger driving shortcuts.

Sound levels, look sensitivity, minimal HUD and interface motion
preferences are bounded and saved locally, with a session-only fallback when
storage is unavailable. The hide button or U toggles the entire HUD, including
the menu and radio panel, without interrupting driving or radio playback.
U restores it, and Escape always opens pause. The setting uses the same saved
Hide HUD preference. Info or I toggles a compact copy of the menu controls;
Escape or clicking outside dismisses it. Camera entry
is available from the HUD or P; the finder keeps only Back, Photos and the shutter. The gallery provides back/close actions, empty states, download and confirmed deletion, retaining the existing native captures and
local photo library. Reduced-motion preferences are respected.

The title is a static image and menus stop the simulation. No world-render pass,
light, shadow map or extra live scene capture is added. The existing bounded
finder composite is reused. Hardware performance has not been benchmarked.

## Validation and captures

- `npm test`: includes settings, camera, recovery, asset and optics regressions.
- `node tests/world-radio.mjs`: station/tuning behavior and bounded media nodes.
- `npm run build`.
- Source preview on port 5404: `node tools/check-game-ui.cjs` checks the actual
  shell at 1280 × 800 and 960 × 600 without starting WebGL. These screenshots
  are isolated UI renders; they are not gameplay evidence.
- Same source preview: `node tools/check-camera-interface.cjs` checks the actual
  camera interface module's entry, clickable exit and gallery navigation.
- Production preview on port 5403: `node tools/check-game-interface.cjs` checks
  the full title/pause/camera flow and captures the real game. Use `GAME_URL`
  to select another preview. Only the explicit `CAPTURE_TITLE=1` option copies
  a fresh native title-scene render into the runtime assets; normal checks write
  only to `artifacts/`.

`artifacts/ui/native-review.json` records full-game checks and
`artifacts/ui-shell-review.json` records isolated layout/navigation checks.
The `artifacts/ui/*-game.png` captures show the real game and interface; the
`ui-shell-*` and archive fixture captures check layout separately. Photo
storage, download, deletion, focus and reload checks are recorded in
`artifacts/ui-photo-review.json`. Credits retain all prior attribution links.

Cormorant Garamond and Manrope use SIL OFL 1.1. Their notices, source hashes and
subset details are retained in `public/assets/ui/fonts/`. The two Latin WOFF2
subsets total approximately 85 KiB; the original TTF sources are not shipped.
