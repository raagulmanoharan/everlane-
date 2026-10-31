# Atmospheric film treatment

`src/postprocessing.js` uses Three.js's `UnrealBloomPass`, `SSAOPass`, `OutputPass` and FXAA with two small original shader passes. The atmosphere remains part of the 3D scene; the film treatment does not paint fog over the windshield or cockpit.

The order is **scene → desktop ambient occlusion → HDR highlight bloom → linear colour grade → ACES tone mapping/sRGB conversion → FXAA → display-space grain and vignette**. Tone mapping happens once. Applying bloom before it preserves the distinction between ordinary surfaces and genuinely bright sources. Applying grain after antialiasing prevents the fine noise from being smeared into larger patches.

Bloom uses a luminance threshold of 1.04 and a 0.16 soft threshold. Ordinary sky/cloud colours remain below the threshold. Emissive lights and the small sun disc can produce soft halos. The bloom strength and blur radius increase gently with mist. It is not a glow around every object, and it does not blur the source image.

The grade reduces saturation slightly, gives shadows a subtle cool bias, and permits warmer highlights when the weather opens. Exposure is kept between 0.945 and 0.99 of the scene exposure so that the cabin and road remain readable. A restrained vignette and sub-three-level monochrome grain complete the treatment. Grain is one physical pixel wide, changes at 24 Hz, and fades out near black and bright white.

Weather fields `mood`, `mist`, and `warmth` drive the treatment. The effect parameters additionally blend over 2.5 seconds, avoiding a sudden change if a scene setting or climate target changes. Scene fog, clouds, illumination and wetness have their own slower atmospheric evolution.

On coarse-pointer mobile devices, bloom's first bright/blur buffer is capped at 450 pixels wide. Subsequent bloom levels are smaller. Desktop allows 640 pixels. Unused SSAO normal and depth targets are not allocated on phones; desktop retains the existing AO. These are resource budgets, not measured physical-device frame rates.

Run `node tests/postprocessing.mjs` for bounded target values, HDR/display-space pass ordering, climate smoothing, resize behaviour, mobile allocation limits and disposal. Actual GLSL compilation, visual halo strength and mobile readability must also be verified in the application's browser captures. `setEnabled(false)` disables only the optional treatment for a controlled before/after capture; output conversion and antialiasing remain active.
