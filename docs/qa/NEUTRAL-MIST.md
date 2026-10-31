# Neutral valley mist and consistent wooded slopes

The previous atmosphere applied a strong local extinction veil to native trees, a different distant-landscape curve to terrain, and a distance-dependent blend to tree impostors. The same hillside could therefore contain darker terrain and nearly fog-coloured trees. The palette also leaned green, against the user's cool grey highway reference.

The fog chunk now integrates one exponential height-density field along the view ray for all three material paths. Its 80 m height scale retains dense low mist but lets upper slopes emerge; a much weaker background extinction gradually merges the far horizon. Broad world-space density variation has continuous falloff. There are no fog planes, altitude steps or distance switches. Day, dusk, storm, town and night colours now stay neutral to cool grey.

Streaming coverage is independent from atmospheric colour. Local props dissolve over 150–260 m into the already fogged persistent landscape. Terrain, native trees, distant tree impostors and backdrop water are marked persistent; tree LOD already owns their representation handover. This prevents asset concealment from whitening a forest. The existing finite tree reserve, terrain layers, lights, post stack and streaming budgets are unchanged. No dependencies, textures, render targets or passes were added.

Visual review used the evergreen seed with fixed overcast conditions (mist 0.8, precipitation 0.35, solar phase 0.4). The first iteration still washed out the high peaks, so the vertical density scale was reduced from 150 m to 80 m and distant background extinction reduced from 0.00012 to 0.00003. Final captures cover both valley directions, the highway, a second foothill location, and full night. The comparison is at `/review/mist.html`; it supersedes the colour treatment in the earlier flyover review. Natural pale bark and seasonal snow are preserved; the fix removes atmospheric whitening rather than recolouring every tree black.

Validation:

- Production build succeeds; the existing Vite large-chunk warning remains.
- Five actual gameplay captures complete without browser/shader errors. Forest instance counts stay within the 65,536 reserve.
- GPU readback checks verify cool/neutral fog, continuous extinction around the former 140/190/220/250 m thresholds, stable horizontal rays, darker elevated ridges, agreement between standard and custom shaders, and independent streamed coverage.
- The cinematic shader harness now imports the exact same Vite Three module as the application. Its former direct package import tested a second unpatched shader-chunk registry. All 19 programs compile and WebGL reports no errors with the corrected harness.
- Forest reserve, night transition/lighting and post-processing tests pass.

Screenshots use software WebGL2 and demonstrate appearance/correctness, not desktop hardware frame rate. The shared analytic fog adds no CPU terrain work or additional rendering passes; no hardware performance equivalence is claimed.
