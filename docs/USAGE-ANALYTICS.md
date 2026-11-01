# Usage analytics

Dashboard: https://vercel.com/raagulmanoharans-projects/everwild-exploration/analytics

The game and phone controller use `@vercel/analytics` 2.0.1. The owner enabled Web Analytics in the dashboard during setup. Installing the package alone does not enable the service; a deployment after activation creates Vercel's collection routes.

Page views provide visits, approximate unique visitors, referrers, countries, browsers and device breakdowns. Desktop and mobile landing visits share `/`; phone-controller visits use `/controller.html`. Use the device filter to distinguish desktop play traffic from people opening a shared link on their phone. Historical visits before activation cannot be recovered.

The current plan does not include custom events: Vercel returned `402 payment_required` for that capability. Custom-event sending is disabled by default. If the owner later enables Pro or Enterprise, set `VITE_ANALYTICS_CUSTOM_EVENTS=true` and redeploy. The following hooks are then available once per feature per page visit, so they count visits using a feature, not every repeated action:

| Event | Meaning |
| --- | --- |
| `game_loaded` | The world finished preparation and the title became ready. |
| `game_started` | The visitor started or continued a drive. Pause/resume does not double count. |
| `phone_pairing_opened` | The desktop pairing dialog opened. |
| `phone_connected` | The desktop established a controller connection. Reconnects do not double count. |
| `photo_taken` | A captured photograph was successfully developed locally. |
| `place_discovered` | At least one new secret location was recorded. |
| `desktop_link_copied` | A mobile visitor successfully copied the game link. |

The SDK is deferred and analytics never runs in the render or controller-input loops. There are at most seven custom events per page visit. No photos, world seeds, coordinates, pairing codes, controller identities or custom visitor IDs are sent by this integration. The `beforeSend` hook removes URL queries and fragments. Local development, localhost previews, `?qa` runs and browser Do Not Track / Global Privacy Control are excluded. Blockers or collection errors do not stop gameplay. The application creates no analytics cookie or analytics local-storage entry; Vercel handles its own aggregate visitor measurement.

No plan or add-on is upgraded by this change. Vercel's [current pricing](https://vercel.com/docs/analytics/limits-and-pricing) lists 50,000 monthly events on Hobby and usage-based pricing on Pro. Custom-event reporting is unavailable on Hobby. Ad blockers and opt-outs mean counts are approximate.

Checks: `node tests/usage-analytics.mjs` (also in `npm test`), then `npm run build` and `node tests/usage-analytics-browser.cjs`. The browser check uses production files with a local collector fixture, verifies URL redaction, once-only feature events, disabled collection, blocked-script tolerance and mobile isolation. It does not claim that the Vercel dashboard is receiving events before activation.
