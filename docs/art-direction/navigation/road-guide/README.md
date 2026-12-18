# Guardrails and guidance on the lighthouse drive

[Drive to Mere Lantern](https://everwild-exploration.vercel.app/?destination=keeper_pier&view=chase) · [Map controls](../) · [Compare the same views before the railing fix](https://github.com/raagulmanoharan/everlane-/tree/b73d7f13cf6cf8e554e92680386bea227413631b/docs/art-direction/navigation/road-guide)

Select **Mere Lantern Lighthouse** under **Places** and resume driving. A soft sweep of light follows the chosen lane at a fork and then fades. Straight stretches and bends without a choice of roads stay clear. The paused map still shows the trip distance.

## Headland Approach

The rails follow the outside curves. The light leads right toward Greywater Coastal Link. The test car continued straight to check the reroute.

![Light curves into the right lane ahead of the car](headland.webp)

## After the missed turn

With the map closed, the game recalculated the route about 110 m beyond the missed junction. The left rail stays straight while the right rail curves onto West Coast Road with the light.

![Guidance into the replacement right turn on West Coast Road](reroute.webp)

## The shallow fork at the lighthouse

On a separate approach from West Coast Road, the left rail ends just before the entrance and resumes on the seaward edge of the wharf road. The opposite shoulder stays guarded.

![Light follows the left branch toward the lighthouse](wharf.webp)

## Through the windscreen

![A left turn from Mere County Road in the driver's view](driver.webp)

These are WebGPU frames from the [public build](https://github.com/raagulmanoharan/everlane-/commit/fd8036522c8b325e3f2d1d2db69f743fe6e9cbc7) at 1088 × 612. The browser test used the game's QA starting positions, automated steering and fixed physics steps. Software rendering paused between captures. The images preserve the in-game guidance without added graphics.
