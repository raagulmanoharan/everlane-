# Guidance at the fork

[Drive to Mere Lantern](https://everwild-exploration.vercel.app/?destination=keeper_pier&view=chase) · [Map controls](../) · [Earlier route test](../lighthouse/)

Select **Mere Lantern Lighthouse** under **Places** and resume driving. A soft sweep of light follows the chosen lane at a fork and then fades. Straight stretches and bends without a choice of roads stay clear. The paused map still shows the trip distance.

## Headland Approach

The right lane leads to Greywater Coastal Link. I continued straight to test the missed turn.

![Light curves into the right lane ahead of the car](headland.webp)

## After the missed turn

With the map closed, the game recalculated the route about 109 m beyond the missed junction. The next cue followed the new turn onto West Coast Road. The destination stayed the same.

![Guidance into the replacement right turn on West Coast Road](reroute.webp)

## The shallow fork at the lighthouse

On a separate approach from West Coast Road, the light leads left toward the wharf. The game checks which shoulder connects to the entrance, so even roads that start nearly parallel can trigger a cue.

![Light follows the left branch toward the lighthouse](wharf.webp)

## Through the windscreen

![A left turn from Mere County Road in the driver's view](driver.webp)

These are WebGPU frames from the [public build](https://github.com/raagulmanoharan/everlane-/commit/a5d5d0935fee2ccab0313d865db583f85eb731a4) at 1088 × 612. The browser test used the game's QA starting positions, automated steering and fixed physics steps. Software rendering paused between captures. The images preserve the in-game guidance without added graphics.
