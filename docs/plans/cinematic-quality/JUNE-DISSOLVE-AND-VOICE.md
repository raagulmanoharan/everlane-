# June dissolve, contextual speech and presentation clarity

Baseline: `00b352c`, branch `feat/atmosphere-and-visible-world`. Main fetched at `783a59e`; no upstream commits missing. This change is a review candidate, not a merge/deployment or an AAA quality claim.

## Boarding

The visible folding/walking/door-entry choreography is retired from runtime. Offer a lift → 0.65 s eased fade to black → 0.32 s covered pose change → 0.85 s reveal. The existing seated rig follows the car. Exit uses the same dissolve and places June beside the car at the permitted turnout. The existing story restriction on where the ride may end is preserved. Driving stays locked during the transition. Pause freezes its clock; cancellation restores a stable pose; Polaroid entry is blocked while the curtain is active. The controller changes position only after a frame at full opacity. No new model, environment art or ImageGen asset was created.

## Voice and conversation

Selected service: `gpt-4o-mini-tts`, voice `marin`, with quiet conversational delivery instructions and no pitch manipulation. [Official speech guide](https://developers.openai.com/api/docs/guides/text-to-speech), checked 2026-12-07, recommends Marin or Cedar for quality and supports instructions for intonation, tone and pacing. This is an implementation choice, not a completed listening audition. The rejected local Kokoro review remains historical evidence; it is no longer the default voice or an automatic failure fallback. No speech model runs in the browser.

The existing `/api/june-chat` endpoint now supports direct OpenAI or the existing Vercel AI Gateway chat path. It can generate both conversational replies and fresh wording for the six authoritative story beats. Context includes waiting/passenger status, day/dusk/night, rain/mist/snow, stopped/moving and eight recent messages. Story timing, discoveries, saves, car controls and bell events remain controlled by the game. There are no AI game tools. Dialogue history is kept in encounter memory, never localStorage.

The server returns bounded MP3 data with the generated text. The client reuses the driving audio bus, decodes one short clip and derives a small amplitude envelope for the existing jaw bones. This is amplitude-driven mouth motion, not phoneme-accurate live lip sync. Abort on interruption, pause, tab hiding, closing chat and page disposal prevents stale replies from speaking later. Provider failures retain subtitles, disclose unavailability and back off for 60 seconds. No repeated automatic retries or browser speech fallback.

Limits: 6 KB request, 400-character player message, eight history messages, 160 output tokens, 22 s server timeout, 12 requests/10 min/client, four concurrent requests per server instance, 384 KB compressed voice, 25 s/5 MiB decoded voice limit. Instance-local rate limiting is not a global billing cap; set a hard provider project budget before public activation. No provider account or paid subscription was created.

### Activation prerequisite

The workspace has no OpenAI/Gateway credentials; the connected Vercel project exposes no configured environment keys in the read available to this session. Actual voice generation and live conversation remain unverified. Add `OPENAI_API_KEY` securely to the server environment, with `JUNE_CHAT_ENABLED=1`, `JUNE_VOICE_ENABLED=1`, `JUNE_CHAT_MODEL=gpt-4.1-mini`. Do not use `VITE_` or commit the key. The existing gateway-only path remains valid for text. Local testing needs the Vercel API runtime (or an equivalent server mounting this handler); the plain Vite server does not serve `/api/june-chat`. Restart that server after changing environment variables. No deployment is implied by this configuration.

## Forward-view clarity

Verified code facts: the previous global 1080p-equivalent canvas cap also capped final presentation on larger/Retina displays. Weather-glass copies already use linear filtering at full scene resolution; changing them would not repair that cap. The earlier 640×360 review captures also cannot establish native desktop clarity.

The scene keeps its existing adaptive 1080p ceiling/900p floor policy. Final presentation has a separate 1440p ceiling, at most 2× DPR. When output is larger than scene resolution, the pinned Three.js r187 FSR1 node performs edge-adaptive reconstruction and restrained RCAS, after FXAA and before fine display-space grain. It has no temporal history/ghosting. Matching resolutions bypass FSR entirely. Photographs render real sensor pixels and bypass reconstruction.

The two additional SDR reconstruction targets are RGBA8, bounded to 28.125 MiB combined at 2560×1440. Scene, glass, AO, fog, reflection and bloom work retain their existing caps. There are two additional fullscreen passes when reconstructing; this is not a measured FPS improvement. Hardware performance and visual acceptance remain separate gates. FSR cannot invent missing texture detail or make the world AAA.

## Evidence and remaining gates

Tests and captures are recorded in the accompanying evidence directory. Native WebGPU software captures can establish rendered correctness, not hardware FPS. Neutral studio footage shows the production model/controller and the production curtain opacity; it is not a full-world journey. The previous physical-animation/robotic-voice reel is rejected/superseded.

Still required: configure the hosted service, audition actual generated June lines with the user, check live response latency, and measure the reconstruction cost on hardware before rollout. No merge or deployment in this task.

### Completed validation

- Encounter suite: 23/23, including dissolve timing, cancellation, existing story state, provider mocks, vehicle controls, photography and weather lifecycle.
- Post-processing, presentation pixel limits and adaptive render-budget checks passed. Local photo-library persistence, typed conversation browser tests and both recorded/online-mock encounter modes passed.
- Native WebGPU presentation fixture passed upscale, native photo, restored upscale and native bypass. The dissolve fixture passed 283 frames at 24 fps, with opaque frames confirmed before both relocations. Its 11.79-second video is silent.
- Matched native cockpit stills use the same 1440×810 scene. Output is 1440×810 before, 1920×1080 after. The baseline's initial still passed but its later capture timed out; the complete baseline report preserves that failure. Candidate initial capture and short application trace passed without device/application errors. Neither trace establishes a complete journey or hardware FPS.
- Production build and `git diff --check` passed. Existing bundle-size/Jolt warnings remain. These checks do not substitute for an actual voice audition or AAA visual approval.
