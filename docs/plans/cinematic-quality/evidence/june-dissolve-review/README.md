# Current review evidence

These are actual WebGPU captures, not concept art. `before.png` is the prior 1440×810 final image; `after.png` is the same initial native cockpit, county and dusk/rain setup at 1920×1080 presentation, reconstructed from the same 1440×810 scene. No offline image enhancement. Both full-game traces used ordinary RAF and keyboard for three observed frames; they are short smoke checks, not complete driving journeys or hardware FPS measurements.

The before trace passed application checks with zero device/application errors. Its initial capture succeeded; a later post-drive capture hit the 120-second software GPU readback timeout. That failure is retained in `native-before.json`. The after trace intentionally captures only the matching initial view and then drives the same short trace. No errors or device loss. Cloud software rendering is too slow to qualify desktop performance.

Visual judgement: the reconstructed view has finer presentation grain and less coarse edges; it is a modest clarity change, not a photorealism transformation. The original world still has thin/stippled distant vegetation, sparse details around the turnout and flat-looking atmospheric silhouettes. The AAA visual acceptance gate has not passed.

The dissolve video uses the real game rig, original sedan, current controller and exact production curtain opacity, composited over GPU-readback frames in a neutral diagnostic studio. It is not a full-world gameplay movie. No voice is included: hosted TTS has not been activated/auditioned. The old physical boarding animation and offline voice review are superseded.

Natural voice and contextual dialogue service tests use mock providers. The browser mock audio is the historical pickup clip solely to exercise decoding, playback and cancellation; it is not a sample of Marin. Actual generated speech, acting quality and live dialogue latency remain unverified without the provider key.

Captured rendering code is the current candidate; final changes after the full-game capture only tighten encounter button guards and the combined audio decode cap. They do not change the captured render graph. Public deployment and merge remain unperformed.
