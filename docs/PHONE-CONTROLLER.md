# Phone controller

## Implementation plan

1. Add a separate, lightweight `/controller.html` entry so the phone never loads the world, Three.js or vehicle WASM. The desktop opens a pairing dialog on demand, creates a random session and displays its URL as a locally generated QR code.
2. Use PeerJS (MIT) for WebRTC negotiation. Its public PeerServer is the default signalling service; an environment-configured PeerServer can replace it without changing the UI. Keep the game deployable as static files on Vercel.
3. Open an unordered RTC data channel with zero retransmits for 30 Hz input snapshots. Drop superseded input rather than queueing it. Use the PeerJS channel for session status and handshake. Do not promise zero latency or a particular Wi-Fi delay.
4. Add analogue steering to the existing Jolt input adapter without replacing its drivetrain, speed-dependent steering limit, Ackermann geometry or keyboard controls. Add calibration, a dead zone and adjustable tilt sensitivity. Touch steering is always available when motion permission or sensors are unavailable.
5. Gate driving behind an explicit phone action and a fresh neutral input. On input timeout, phone backgrounding, desktop pause/photo mode/recovery or disconnect, release throttle and brake. Require an explicit restart; old packets must not restart the vehicle. Local driving controls take priority.
6. Validate the protocol and actual Jolt input, then pair two browser contexts through a local PeerServer using real WebRTC. Cover sensor permission, rotation, multi-touch release, backgrounding, stale input, takeover, disconnect and repeat pairing. Review desktop and phone layouts; build both distributions.

The new UI uses text, existing application styles and a generated QR code; no game art or scene assets change.

## Playing

1. Open the desktop game over HTTPS and open the pause menu (**Esc**) and choose **Phone controller**.
2. Scan the QR code using your phone camera, or copy its link to the phone. Keep both devices on the same Wi-Fi. No app installation or account is needed.
3. Choose **Return to game** on desktop. On the phone, either use the touch steering pad or choose **Enable tilt steering** and grant motion permission. Hold the phone upright like a steering wheel; its first usable reading becomes the centre. **Center steering** recalibrates it. Sensitivity and reversed tilt direction are adjustable.
4. Tap **Start driving**. Hold DRIVE, BRAKE, REVERSE or HANDBRAKE; touch steering and a pedal work simultaneously. Releasing touch steering straightens the wheel. Portrait and both landscape orientations work; rotating the phone stops driving and recalibrates before a restart.
5. **Stop driving**, hiding/locking the phone or a lost signal releases the accelerator and applies the brake. Desktop pause, photography, recovery and the pairing panel also suspend phone driving. Restart explicitly with released pedals. Desktop driving keys take over immediately. **Disconnect phone** revokes the current connection; a new code rotates both session ID and secret.

The phone requests a screen wake lock while driving when supported. Touch steering remains available when motion permission is denied or the browser has no usable sensor. A phone held completely flat has no reliable steering-wheel angle and is prompted to lift upright.

## Hosting and transport

Both normal and `build:game` distributions include `controller.html`. Vercel can serve the feature as static files; no Vercel WebSocket function, database, API key or server-side session storage is required.

The default initial signalling service is PeerJS Cloud (`0.peerjs.com`), a third-party public service with availability outside this project's control. Google STUN assists direct connectivity. Signalling is only started when the pairing UI is opened. Once paired, session status and input use encrypted browser-to-browser WebRTC data channels. They are not sent through an application server. The controller page imports neither Three.js nor Jolt nor the game assets; PeerJS and QR generation are lazily loaded on desktop.

Optional build-time `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH` and `VITE_PEER_SECURE` settings select a self-hosted [PeerServer](https://github.com/peers/peerjs-server). See `.env.example`. Host it on a service that supports persistent WebSockets, with TLS for an HTTPS game. The test harness runs a local PeerServer automatically; it is a development dependency and is not included in the browser bundle.

Default ICE configuration uses STUN and permits direct connections, with no implicit third-party TURN relay. Guest Wi-Fi client isolation, some VPNs and restrictive NAT/firewalls can prevent pairing even when both devices have internet access. Try the same ordinary Wi-Fi or a hotspot. A deployment that needs relayed connectivity can supply an ICE server array through `VITE_REMOTE_ICE_SERVERS`; relayed connections may add delay. All `VITE_*` settings are public browser configuration. Long-lived private TURN credentials do not belong there; production authenticated TURN needs a separate short-lived credential issuer.

The QR URL contains a random UUID session ID and a separate random UUID capability in its fragment, which is not sent in the HTTP request. The phone page sets `Referrer-Policy` through its referrer meta tag. The host checks capability and protocol version, allows one controller and expires unused codes after ten minutes. Share this URL only with the intended controller. No sensor permission or networking starts on ordinary desktop game load.

PeerJS 1.5.5's `reliable:false` option only disables ordering; it does **not** disable retransmission. We therefore retain its reliable JSON channel for status and create a separate native channel with `{ordered:false,maxRetransmits:0}` for driving. The host routes this extra channel separately from PeerJS's single-channel handler. Inputs are complete 30 Hz snapshots plus immediate touch transitions, with a small buffered-byte ceiling. Sequence numbers discard out-of-order packets. A short-lived host-clock lease rejects delayed input without requiring synchronized device clocks. A 400 ms watchdog and rotating arming epoch prevent old throttle packets from reviving driving after interruption. The Jolt adapter retains the existing steering smoothing and speed limits; it receives proportional steering rather than synthesized left/right key presses.

The displayed measurement is **round-trip channel time**, not one-way input latency, sensor latency or motion-to-photon latency. A zero-latency promise would be incorrect.

## Checks and references

```sh
node tests/phone-controller.mjs
node tests/vehicle-controls.mjs
node tests/phone-controller-browser.cjs
npm run build
npm run build:game
node tests/game-build.mjs
```

The browser test uses Playwright/Chromium (override `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` when necessary). Its signalling server and ICE endpoints are local; it uses real WebRTC between two browser contexts, with synthetic orientation readings and touch input. `PHONE_TEST_GAME=1` additionally opens the actual 3D game, captures its pairing panel and checks its pause integration. Local screenshots and reports are written under `artifacts/phone-controller/`. These validate software behaviour; they do not measure a physical iPhone/Android sensor or home Wi-Fi. Public PeerJS Cloud availability, Safari/iOS permission behaviour and physical steering feel need a real-device check.

This cloud's managed Chromium policy disables non-proxied UDP. Validation respects that policy by using a local coturn TCP relay: set `PHONE_TEST_TURN_BIN` to a coturn executable and, if needed, `PHONE_TEST_TURN_LIBS` to its library directory. The harness starts it on loopback with a random credential, then terminates it. Coturn is a test-environment tool, not a runtime dependency. This validates the WebRTC protocol and configured relay support, not a direct LAN path. Ordinary developer machines can run the default test without these overrides.

Implementation and API references: [PeerJS API](https://peerjs.com/docs/), the installed PeerJS 1.5.5 negotiator/data-channel implementation, [RTCDataChannel](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel), [DeviceOrientationEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent) and [Screen Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API).

## Validation result — 2026-11-01

- All 26 checks in `npm test` pass, including the new input protocol/tilt/Jolt test and the existing vehicle, camera, recovery, rendering and world checks.
- Real WebRTC browser checks pass through local TURN over TCP with zero page errors: QR pairing, unordered/no-retransmit input, simultaneous steering/pedal touch, cancellation, all pedals, motion permission denial/grant, rotation, 400 ms loss watchdog, keyboard takeover, repeat pairing, disconnect and credential rejection while a controller is paired.
- The actual 3D game pause menu pairs and arms the controller; Escape pauses it and resuming does not automatically re-arm it. Rendering is frozen for the software-GPU capture; continuous hardware driving is not inferred from this screenshot. Analogue steering, throttle, reverse and braking are separately exercised through the actual Jolt vehicle.
- Phone screenshots reviewed at 844 × 390 and 390 × 844; the actual desktop game pairing dialog reviewed at 960 × 640. The phone makes no requests for Three.js, Jolt, world geometry or car assets.
- Normal and game-only builds pass. The game-only distribution check preserves 115 public files and includes `controller.html`. Existing Jolt externalization and large-game-chunk warnings remain.

The sealed browser check summary is retained in [phone-controller-results.json](qa/phone-controller-results.json). Public signalling availability and physical iPhone/Android tests remain outside this cloud validation.
