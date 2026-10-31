# World radio

Implemented 2026-10-31. The former three oscillator “stations” are replaced by native internet-radio playback. The existing worn cockpit and its radio display remain the physical controls. A compact receiver panel also works in third-person view.

## Controls and behaviour

- **M** or the music button: power. The centre of the cockpit radio display also switches power.
- **[ / ]**, the panel arrows, or the left/right edges of the cockpit radio: previous/next station.
- The display identifies the broadcaster and country, with a short mood label for the curated night-drive stations. **↗** opens that broadcaster’s website.
- The selected station is remembered locally; playback requires a new user gesture after a reload or hidden-tab suspension.
- Seeking fades the previous station over 180 ms. The incoming station fades in during the final 380 ms of the scan, once it is actually playing. “LIVE” requires a `playing` event and a completed scan.
- First-load buffering preserves the scan. A genuine interruption after playback adds a very quiet receiver bed. An unavailable stream gets 12 seconds initially / 10 seconds after an interruption, then advances. Three failed attempts stop automatically.

Each station has a stable, unevenly spaced position on a **virtual dial**. Directional dial distance and geographic distance between the broadcasters vary the transition, with a small random variation and a 4.5-second ceiling. This is an expressive world-radio interface, not a claim that terrestrial FM reaches between continents. No fictitious broadcast frequency is shown.

## Synthesis research

The main technical reference is Pieter-Tjerk de Boer’s measured explanation of [FM receiver noise](https://pa3fwm.nl/technotes/tn24-fm-noise.php). Its useful distinction is that unoccupied-channel noise, weak-carrier noise and threshold clicks have different spectra and timing. A strong carrier quiets the receiver. [FM de-emphasis documentation](https://www.mathworks.com/help/comm/ref/fmbroadcastdemodulatorbaseband.html) explains the first-order high-frequency noise attenuation.

`radio-synthesis.js` synthesizes noise, rather than playing a repeating recording:

1. A fresh PRNG seed produces 2–7 irregular weak-carrier pockets along each sweep.
2. Off-channel noise is muffled; a differentiated component brightens weak-carrier noise.
3. A 75 μs de-emphasis filter, additional bandwidth limit and 180 Hz high-pass shape the hiss.
4. Small irregular threshold clicks and flutter add unstable reception without a constant whistle.
5. Attack/gain smoothing, carrier quieting and a soft limiter prevent hard transitions. Locking fades to silence.

One mono AudioWorklet handles synthesis on the audio thread. There are no allocations in the sample loop; carrier storage is fixed. Once quiet, processing fills zeros and returns. The measured preview is approximately −39 dBFS RMS / −25 dBFS peak. Stream volume is 0.24; actual programme loudness is controlled by each broadcaster. Engine, weather and spatial world audio are unchanged.

## Directory and verified sources

[Radio Browser](https://www.radio-browser.info/) provides free public-domain station metadata without an API key. Its [API documentation](https://docs.radio-browser.info/) describes daily stream checks, server discovery and actual-play click reporting. The client discovers mirrors through `/json/servers`, requests the curated UUIDs, rejects failed/stale/HLS entries, and caches availability for 24 hours. The reviewed fallback catalogue works when the directory is unavailable. Explicit failed checks, including a cached all-stations-down result, never fall back to those failed streams. Cached reporting hosts are restricted to Radio Browser, and future-dated checks are rejected. Caches include the curated UUID list, so a new catalogue invalidates an old availability cache instead of silently disabling new stations. Stable broadcaster entry URLs are retained: resolved CDN redirects may contain expiring tokens.

22 checked stations in 13 countries. The first eight form a continuous night-drive selection; existing saved station UUIDs still restore the previous choice.

| Night-drive station | Country | Mood / source |
| --- | --- | --- |
| [SomaFM Drone Zone](https://somafm.com/dronezone/) | United States | Atmospheric ambient / drone |
| [NTS Slow Focus](https://www.nts.live/infinite-mixtapes/slow-focus) | United Kingdom | Beatless ambient, drone and ragas |
| [Deep Field Transmissions](https://radio.maschinengeist.org/) | Switzerland | Radio Maschinengeist ambient, dreampop and soundscapes |
| [Systrum Sistum SSR1](https://www.systrum.net/) | Australia | Ambient and experimental |
| [SomaFM Secret Agent](https://somafm.com/secretagent/) | United States | Cinematic downtempo and vintage lounge |
| [SomaFM Lush](https://somafm.com/lush/) | United States | Mellow female vocals / electronic textures |
| [Super45.fm](https://www.super45.fm/) | Chile | Shoegaze, trip-hop and independent music |
| [CAMP Radio](https://listen.camp/) | France | Field recordings, sound art and experimental shows |

The rest of the world dial remains available:

| Station | Country | Broadcaster |
| --- | --- | --- |
| SomaFM Groove Salad | United States | https://somafm.com/groovesalad/ |
| Radio Paradise Mellow | United States | https://radioparadise.com/ |
| Smooth Chill | United Kingdom | https://www.smoothradio.com/chill/ |
| BBC World Service | United Kingdom | https://www.bbc.co.uk/sounds/play/live/bbc_world_service |
| Radio Swiss Jazz | Switzerland | https://www.radioswissjazz.ch/en |
| Máquina Instrumental | Brazil | https://maquinainstrumental.minhawebradio.net/ |
| Metro 95.1 | Argentina | https://www.metropowerhits.com/ |
| Jacaranda FM | South Africa | https://www.jacarandafm.com/ |
| Súper Tokio | Japan | https://supertokio.com/ |
| FBi Radio | Australia | https://www.fbi.radio/ |
| 95bFM | New Zealand | https://95bfm.com/ |
| Radio 710 / IMER | Mexico | https://www.imer.mx/radio710/ |
| FIP Pop | France | https://www.radiofrance.fr/fip/radio-pop |
| DLF Kultur | Germany | https://www.deutschlandfunkkultur.de/ |

All 22 returned HTTPS audio and decoded successfully on the verification date, including a repeat check after the verified/free-stream follow-up. These are free public listening endpoints with no account or payment required. Verification covers broadcaster identity, HTTPS and playable audio; live programme content is not pre-screened or guaranteed ad-free. This is an availability check, not a permanent guarantee; regional restrictions and broadcaster outages can change. A mislabeled India entry and an unavailable Mozambique entry were excluded. Radio Swiss Jazz uses an independently checked HTTPS endpoint because its older entry redirected to HTTP.

Broadcasts play directly in native `HTMLAudioElement`s, with no `crossOrigin` attribute or Web Audio media-source node. This matters: the [Web Audio specification](https://www.w3.org/TR/webaudio/#MediaElementAudioSourceNode) requires silence when a non-CORS cross-origin source is routed into Web Audio. Jacaranda is such a source. Locally synthesized static mixes separately. No programme is proxied, recorded or saved by the game. Station metadata licensing does not license programme content; broadcaster links and credits remain visible.


## Mood curation (2026-10-31)

Searched Radio Browser tags `ambient`, `dark ambient`, `drone`, `dream pop`, `shoegaze`, `trip hop`, `soundtrack`, `experimental`, `jazz noir`, `david lynch` and `twin peaks`, then checked broadcaster descriptions and public streams. The last three exact tags returned no healthy matches. We therefore selected adjacent musical qualities rather than inventing a dedicated Lynch or Twin Peaks station. Broadcaster programmes remain independent; labels such as “Noir lounge” describe our curation, not official affiliation or guaranteed tracks. CAMP is intentionally unpredictable and can include louder experimental programming.

Candidate metadata and actual tags are preserved in `artifacts/radio-mood-discovery.json` and `artifacts/radio-mood-selection.json`. `tools/research-radio-moods.py` reruns the discovery offline from gameplay. Runtime still requests only the reviewed UUIDs, with no broad tag search, extra decoder dependency or preload of the whole dial. Mood tags cannot substitute arbitrary streams or overwrite reviewed identity through the directory.

Direct source checks: SomaFM provides external-player playlists; Maschinengeist publishes its direct HTTPS MP3 endpoint (its M3U also contains an HTTP entry, which is not used); SSR1 publishes its HTTPS M3U. NTS identifies Slow Focus as ambient/drone/ragas, Super45 describes its independent experimental curation, and CAMP lists its sound-art programming. Approximate country-centre coordinates are used for Maschinengeist and CAMP solely for expressive scan timing; they do not claim a transmitter location. No archived Twin Peaks programme is repackaged as a live station.

## Resource bounds and verification

- Exactly two reusable media elements, one receiver worklet and one 25 ms envelope timer while powered. Only one steady-state stream; overlap lasts 180 ms. Switching off removes both sources and clears the timer. Hiding the tab suspends playback.
- `node tests/world-radio.mjs`: rapid seeking (150 changes), bounded media count, old-event cancellation after power-off, autoplay rejection, buffer recovery, three-failure limit, geographic/dial timing, directory validation/cache/fallback, catalogue upgrade cache invalidation, saved-station restoration, deterministic DSP bounds and silence after lock. Creates the original `artifacts/radio-static-preview.wav`.
- `python3 tests/radio-decode.py`: fetches at most 64 KiB per broadcaster over verified HTTPS and decodes one second in memory. All 22 passed; no broadcast recording is stored. Report: `artifacts/radio-live-decode.json`.
- `node tests/world-radio-browser.cjs --fixture`: actual Chromium media playback and AudioWorklet, all 22 selections, both arrow buttons and power-off, using original local test audio on a separate local origin without CORS. Report explicitly labels fixture use.
- `node tests/radio-game.cjs`: production-bundle integration, cockpit and third-person captures, previous/next controls and keyboard shortcuts, using local test audio. Captures are gameplay, not generated concept images.
- `npm run build`: passes; existing large-main-bundle warning remains. The radio adds no package dependency, renderer pass or per-frame network work.

External Chromium playback remains unverified in this execution environment: its browser trust store does not trust the managed network proxy. Automatic approval review rejected adding that certificate to the persistent browser trust store. Certificate verification was not disabled. Live source/decoder verification and local browser integration are separate evidence and are not presented as an end-to-end live-browser test.
