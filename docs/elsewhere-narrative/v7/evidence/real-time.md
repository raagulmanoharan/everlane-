# Real-time observations

These are scripted Playwright inputs on Linux. Chromium used WebGL2 compatibility mode at 512 × 288 on shared CPUs. No clock shortcuts, bookmarks or debug input. Each drive ran in its own clean browser from the normal menu. The two runs overlapped in wall time. The recorder sampled persisted saves and independent DOM mutations, with gaps in both the screen capture and recorded sound.

| Measure | Parked | Keyboard |
|---|---|---|
| Build | d624455 with terrain fixes | 40b36c2 |
| Time from starting recording to first 60:00 save | 3,663.929 s | 3,663.266 s |
| Last observation | 3,786.319 s | 3,786.610 s |
| Saves parsed successfully | 1,130 | 1,128 |
| Area and remembered event | Garden, rain | West, rain |
| Observed captions | 137 / 138 | 140 / 141 |
| Missing on screen, heard on the recording | E1-05, “Probably.” | A4-06, “Why?” |
| Final words scheduled | 3,569 s | 3,569 s |
| Final camera | Cockpit | Third-person |
| Captured video images encoded | 4,518 | 5,614 |
| Observations | [Parked](parked-hour.json) | [Keyboard](moving-hour.json) |

Both routes heard the off-site cinema version and both radio encounters. Both returned to driving for another 122 seconds with throttle input. The keyboard run used a short stretch of road with braking, two camera changes and reverse. The saved road index went from 214 to 222 and back to 221. The parked route remained at 214. Both were mostly spent listening. Neither drive traversed the natural coastal or research-first routes in full.

The 895af0f caption fix postdates both launches. E1-05 and A4-06 were rechecked with 4.5 and 2.38 second forced stalls. Both appeared. Eight simulated hours with mixed stalls and four lift combinations for each initial affinity preserved all scheduled captions. Neither real-time hour has been repeated on the final software. Desktop WebGPU and three matched cold and warm MacBook passes remain unverified.

[Combined checkpoint observations](observations.json) · [Pickup and ending measurements](in-car.json) · [Parked run on private preview](https://e5f708b543708191ba2e6b6dec8cec68--3000--preview.chatgpt.site/production/clips/parked.mp4) · [Keyboard run on private preview](https://e5f708b543708191ba2e6b6dec8cec68--3000--preview.chatgpt.site/production/clips/moving.mp4)

## Launch and reload

The desktop run at 960 × 540 failed before the menu when Chromium reported WebGPU support but returned no adapter. The correction retries the original desktop V7 story URL once, using the existing safe mode only on a recognised adapter failure. A successful native start, explicit graphics selection, Free Roam, legacy and mobile entry stay on their existing paths. [Before](webgpu-before.jpg) · [Menu](menu-1.jpg) · [Resume](resume.jpg) · [Observed browser log](start-restore.txt).

Using the public-facing route through the local preview server, the desktop profile retried and reached the playing state in 109.402 seconds. New navigation to the same route showed Continue and reached playing in 63.330 seconds. The save advanced from 63.996 s to 70.579 s, still in third person on the same road. No page exceptions or HTTP errors were observed. The renderer logged a material deprecation and inline shader warnings. Wall times include taking screenshots before clicking the menu and are diagnostic only.
