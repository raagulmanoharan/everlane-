# June: deeper, more mysterious delivery

**Resolved through local inference:** the [local Qwen audition](../june-qwen-local/README.md)
now includes a successfully generated lower-register take and comparison audio.
The service failures below remain historical receipts, not the current blocker.

2026-12-08. User liked the Qwen modulation and asked for a deeper, more
mysterious voice. Keep the previous audition intact. No new audio was produced.

`request.json` contains the same apology line and revised VoiceDesign direction:
low chest resonance, a deep warm female contralto, a lightly husky edge, quiet
and composed delivery, natural inflections and a low final cadence. No pitch
shifting, whispering, flat monotone or exaggerated menace.

The official free Qwen demo accepted two jobs (one initial attempt and one
retry). Both ended with `event: error` and `data: null`. The service reported
RUNNING/READY, with detailed errors disabled. The cause is unverified; do not
claim a quota, missing key or model defect. Event receipts are preserved. No
paid service was invoked. The earlier audition and game remain unchanged.

Next action: resubmit this saved request when the official service is available,
or use the same model on configured authoring infrastructure. Then check the
actual recording, compare the same sentence against the preceding Qwen take,
and publish the audio audition. Do not mark this take complete without audio.

## User-requested retry

A third attempt, explicitly requested by the user, failed with the same hidden
error and returned no audio. The official repository also links the ModelScope
demo; its published metadata requires login, so no unauthenticated generation
was attempted there. Hugging Face documents a free signed-in GPU quota higher
than the anonymous quota. Authenticated access is a supported next attempt, but
quota exhaustion is not established as the cause and success is not guaranteed.
Credentials must be configured in environment settings, never pasted in chat.
