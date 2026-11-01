# Phone controller

Opening the game link on a phone or tablet shows a desktop-game notice and a
copy-link button. This check runs before importing the game engine, its styles
or 3D assets. Shared world and destination links are preserved when copied.
QR links still open `controller.html` directly. Narrow desktop windows and
touchscreen Windows laptops continue to load the game.

The desktop pairing dialog has one heading, a QR code and the instruction to
keep both devices on the same Wi-Fi. Connection problems remain visible;
redundant waiting copy and the decorative brand label are removed.

Check the production entry boundary with `npm run build` followed by
`node tests/mobile-entry.cjs`. This covers mobile network requests, iPadOS
desktop identification, desktop eligibility, copying shared links and the
pairing dialog against a local signalling server.

## Playing

1. Open the desktop game over HTTPS, open the pause menu (**Esc**), choose **Phone controller** and scan its QR code. The pairing panel closes automatically when connected. No account or app is required.
2. Hold the phone landscape. Tilt steering is enabled by default; on iPhone, tap **Tap to drive** and allow motion when prompted. The first usable sensor reading centres the steering.
3. Hold **DRIVE** to accelerate, **BRAKE** to slow down, or **HORN** to sound the horn. Tilt and multiple buttons work together. There is no separate Start/Stop step.
4. Open **Settings** to disable tilt and use steering arrows, centre steering, adjust sensitivity or reverse the tilt direction. Settings also contains fullscreen, manual reconnect and round-trip timing. Preferences are saved on the phone.

The controller stays landscape even when the browser is locked to portrait. Motion permission denial or unavailable sensors automatically enable touch steering. Hold the phone like a steering wheel rather than flat. A stationary phone does not need to keep generating sensor events to stay connected. A screen wake lock is requested when supported.

Pairing and reconnection are automatic. A real input interruption brakes the car; if buttons were held, release them before driving again. Hiding the phone, desktop pause, photography, recovery and the pairing panel also suspend driving. Closing Settings or resuming the game returns to neutral control automatically. Desktop driving keys take priority until a fresh phone button press. **Disconnect phone** revokes the session; a new code creates a new session and secret.

The UI fills the available screen with static Cycles renders of a modeled vintage control panel, respecting device safe areas. There is no brand or connection header; connection details remain in Settings and status changes are announced to screen readers. An amber illuminated Horn and a labelled Settings pad sit along the top in both modes. With tilt on, Brake fills the lower left and Drive fills the lower right. With tilt off, steering arrows sit at opposite edges, with Brake above a wide central Drive pad that either thumb can reach. Settings stays available before motion permission and when driving is suspended. See [controller console](art-direction/CONTROLLER-CONSOLE.md) for the ImageGen/Blender workflow, model sources and image budget. Plain labelled controls remain available while artwork loads or if a download fails. No world or car scene assets change. The phone entry never loads the world, Three.js or vehicle WASM.

## Hosting and transport

Both normal and `build:game` distributions include `controller.html`. Vercel can serve the feature as static files; no Vercel WebSocket function, database, API key or server-side session storage is required.

The default initial signalling service is PeerJS Cloud (`0.peerjs.com`), a third-party public service with availability outside this project's control. Google STUN assists direct connectivity. Signalling is only started when the pairing UI is opened. Once paired, session status and input use encrypted browser-to-browser WebRTC data channels. They are not sent through an application server. The controller page imports neither Three.js nor Jolt nor the game assets; PeerJS and QR generation are lazily loaded on desktop.

Optional build-time `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH` and `VITE_PEER_SECURE` settings select a self-hosted [PeerServer](https://github.com/peers/peerjs-server). See `.env.example`. Host it on a service that supports persistent WebSockets, with TLS for an HTTPS game. The test harness runs a local PeerServer automatically; it is a development dependency and is not included in the browser bundle.

Default ICE configuration uses STUN and permits direct connections, with no implicit third-party TURN relay. Guest Wi-Fi client isolation, some VPNs and restrictive NAT/firewalls can prevent pairing even when both devices have internet access. Try the same ordinary Wi-Fi or a hotspot. A deployment that needs relayed connectivity can supply an ICE server array through `VITE_REMOTE_ICE_SERVERS`; relayed connections may add delay. All `VITE_*` settings are public browser configuration. Long-lived private TURN credentials do not belong there; production authenticated TURN needs a separate short-lived credential issuer.

The QR URL contains a random UUID session ID and a separate random UUID capability in its fragment, which is not sent in the HTTP request. The phone page sets `Referrer-Policy` through its referrer meta tag. The host checks capability and protocol version, allows one controller and expires unused codes after ten minutes. Share this URL only with the intended controller. No sensor permission or networking starts on ordinary desktop game load.

PeerJS 1.5.5's `reliable:false` option only disables ordering; it does **not** disable retransmission. A separate native channel with `{ordered:false,maxRetransmits:0}` therefore carries complete 30 Hz input snapshots and immediate touch transitions, with a small buffered-byte ceiling. Host status also uses this channel, preventing old reliable messages from holding up fresh control state. The reliable PeerJS channel provides a slower fallback; older controllers still receive their original status frequency.

A 900 ms input watchdog releases throttle and applies the brake. This is separate from the four-second status/host-clock lease window, so brief delays in return status do not unnecessarily drop control. Sequence numbers discard reordered input; rotating arming epochs require a fresh neutral snapshot after interruption, preventing held or delayed throttle from restarting the car. Device clocks do not need synchronization. The Jolt adapter retains steering smoothing and speed limits and receives proportional steering.

Channel failures trigger bounded automatic retries with the same QR session and phone identity. A stale connection can be replaced by that phone; a second controller cannot replace a healthy one. Short ICE interruptions are allowed time to recover. Signalling outages do not tear down healthy driving channels, and the desktop reconnects to the broker without changing its pairing code. A desktop reload or explicit disconnection still requires a new scan. Network isolation or unavailable signalling can prevent connection despite these recovery measures.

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

All 28 quick checks, both production builds and the game-only distribution check pass. Existing Jolt externalization and large-game-chunk warnings remain. The initial controller implementation also passed the actual game pairing and pause/resume flow with rendering frozen for a software-rendered capture. The Cycles console follow-up passes 16 browser scenarios with zero page errors through local TURN over TCP, including both decoded render layouts, alignment with the model coordinates, failed-image fallback, opposite-edge steering with simultaneous Drive, Settings access before permission and while paused, pad edge touches and existing connection behaviours. The merged desktop pause menu also passes automatic pairing and pause/resume in the actual game. These checks do not measure continuous driving performance.

Automated coverage includes the input protocol and actual Jolt controls, plus real WebRTC between browser contexts: automatic QR pairing, the three controls and multi-touch, stationary tilt, permission grant/denial, portrait layout, Settings, short input/status interruptions, longer-loss braking with held-button protection, signalling outages, channel reconnection using the same code, keyboard priority, background/foreground handling and disconnection. The browser suite can also verify pairing and pause/resume in the actual game with `PHONE_TEST_GAME=1`.

The latest browser check summary is retained in [phone-controller-results.json](qa/phone-controller-results.json). Screenshots are generated under `artifacts/phone-controller/`. Public signalling availability, physical iPhone/Android sensors and real Wi-Fi stability remain outside this cloud validation.
