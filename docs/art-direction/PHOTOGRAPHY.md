# Seated instant photography

The initial ImageGen reference is `public/review/photography-reference.png`. The optical refinement follows the user-supplied amber viewfinder photograph and `public/review/finder-reference.png`. It is concept art, not a game capture. The implementation recreates its folding bellows, dark leather, chrome lens rings, red shutter and optical eyecup as Three.js geometry. It preserves the uploaded weathered sedan, the driver's actual eye position, windshield and exterior scenery.

## Interaction

- Look left and down toward the passenger seat and click the instant camera. `P` is the accessible shortcut, including from third person.
- Photo mode holds the car and weather at the current moment. Drag to compose through the windshield or side windows. The driver stays seated; this is not a free-flying camera.
- Click within the finder to focus on scenery, or press `F` to focus at the centre. Transparent windshield and rain surfaces do not intercept autofocus. The optical split-circle follows the focus point.
- Scroll for a 28–85 mm equivalent lens. The automatic instant camera uses f/5.6. A depth-aware, thin-lens circle of confusion controls near and far blur.
- Space or a double-click takes a photograph. The only camera menu is Gallery; it opens the collection of developed prints. Open a print to download it or delete it with a second confirmation click. Escape/P puts the camera down and restores the previous view, look direction, controls and field of view.

## Rendering and capture

The prop is built once and batched by material. It has textured leather, folding bellows, lens coatings, grip ridges, screws, an engraved scale, a red shutter, a strap and a seat contact shadow. It adds no reflection capture or shadow map. Its seat height comes from a raycast against the uploaded cushion.

A separate small hardware scene renders the three-dimensional eyecup once into a target capped at 512 pixels wide. A soft-focus composite makes the near rubber/chrome deliberately defocused, matching the photographed optical reference; the central landscape retains its chosen lens focus. It uses the existing baked sky reflection. The scenery still comes from the actual main camera at the driver's eye; no second scenery feed, remote position or flat landscape image is substituted. Rounded amber corner brightlines and a split-circle focus marker are shaded on the optical focusing screen, with soft halos and offset reflections. The circle follows the autofocus point. The viewfinder has one persistent Gallery button and a short, fading keyboard hint. Manual sliders, aperture menus and the shutter/exit menu buttons have been removed.

The photography pass reads the existing scene depth immediately after the scene pass. It uses a 24-tap disk blur with foreground rejection, restrained barrel distortion, edge colour separation and lens falloff. It is inserted only in photo mode and removed on exit. This is a screen-space lens approximation: it cannot recover objects hidden behind out-of-focus foreground geometry.

The eyepiece adds restrained blue/orange prism reflections and peripheral colour separation. These effects are limited to the finder.

A shutter renders a fresh 4:3 frame at 3840 × 2880 (11.1 MP), limited by the device's maximum texture/renderbuffer size. It is not a resized screenshot. No viewfinder, reticle or HUD is embedded in the saved image. The real car and window glass remain visible when composed into the frame. The optical framing calculation matches the finder crop. The drawing buffer, composer resolution, pixel ratio, aspect and FOV are restored afterward. Existing render targets are reused. After capture, a one-time canvas process gives the photograph gently compressed dye colours, lifted blacks, restrained grain and edge falloff. A warm, subtly textured paper border and date are baked into the downloadable JPEG. A native 3840 × 2880 image becomes a 4186 × 3514 print without cropping or downsampling the photograph. A brief ejection/developing animation accompanies capture; it honours reduced-motion preferences.

The extra high-resolution rendering cost occurs on the shutter. Source scenery/model detail remains the existing game asset detail; more output pixels do not manufacture new geometry. Preview and exports preserve atmospheric colour grading and bloom. No ambient occlusion is added.

## Local collection and performance

Full-resolution print blobs and thumbnail metadata live in two IndexedDB object stores in `everwild-instant-photos`. They are written/deleted in one atomic transaction. `localStorage` key `everwild.instant-photos.v1` caches the most recent 48 thumbnail records. The database remains authoritative if that cache is corrupt, inaccessible or full. This avoids the approximately 5 MB localStorage cap without reducing the photograph's resolution. No photos are uploaded or shared.

The collection survives page reloads and new procedural-world seeds on the same origin/browser. Browser site-data deletion removes it; private browsing is temporary. Download keeps a separate copy. Storage failures retain the current print in memory with a clear download/discard path; another capture cannot silently replace an unsaved, undownloaded print. Old photos are never automatically evicted.

The album is titled “Field Notes” and presents all photographs in one straight, horizontally scrolling row, using lazy-loaded thumbnails. Extra headings, date captions, counts, pagination, footer text and back links are removed. Escape returns from a selected print to the row, then closes the album; clicking empty album space does the same. Focus and the scroll position are restored when returning to the row. Download and confirmed deletion remain available on a selected print, and storage failure messages remain visible when needed. Only the selected full-resolution print is loaded. Its blob URL is revoked on close/change. The world render loop pauses while the gallery covers it. Colour processing and high-resolution rendering run only on shutter release. No library/dependency or extra normal-driving postprocessing pass was added.

## Verification

- `node tests/photography.mjs`: sensor/finder ray agreement, GPU size limits, repeated photo-mode transitions, unchanged driving passes and target reuse.
- `node tests/photo-library.cjs`: real browser IndexedDB persistence across reload, original bytes, a 6 MB print, full/corrupt localStorage, transaction rollback, deletion, unavailable storage, and baked film colour/borders.
- `node tools/capture-instant-gallery.cjs`: actual full-resolution game captures, one camera menu, keyboard/gallery input isolation, downloads, collection after reload, deletion after another reload, and cockpit/third-person restoration.
- Existing postprocessing and driving-camera regression tests.
- `public/review/photography.html`: inspected gameplay captures, downloadable instant print and separately labelled ImageGen concepts.

Browser captures run on Chromium/SwiftShader. They verify interaction and rendering, not physical desktop GPU frame rate. Source scenery detail remains the game's actual geometry and textures; more sensor pixels do not add detail to those assets.
