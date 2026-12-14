# Everwild · Storm break in Mere County

![Chase camera behind the sedan as sunlight breaks through the clouds over the wet highway](chase.png)

[Chase camera](chase.png) · [Cockpit](cockpit.png) · [After dark](after-night.webp) · [County map](map.webp)

## From the driver's seat

![Cockpit view of the highway with sunlight reflected in the bonnet and the road](cockpit.png)

Both 1280 × 720 frames came directly from the game's WebGPU renderer. To drive this stretch, open `/?route=storm-break&view=chase` on the game server. Press **C** to switch cameras.

## Before and after

The car is parked in the same spot in all four frames. The chase camera moved lower and slightly left. The fixed cockpit view makes it easier to compare the light on the road, the hillside and the car.

| Original · 8fcc135 | Storm break · development build |
| --- | --- |
| ![Original chase camera](before-third-person.webp) | ![Revised chase camera](after-third-person.webp) |
| ![Original cockpit](before-cockpit.webp) | ![Revised cockpit](after-cockpit.webp) |

For a draggable comparison, open [comparison.html](comparison.html) in a browser from a local copy of the repository.

## After dark

![Headlights illuminating the lane markings at night](after-night.webp)

## Planning a drive to Greywater Coast Road

Open **Places → County map** in the pause menu. Click a road to plot a route, or move the map with the arrow keys and press **Enter** to select its centre.

![In-game county map showing the route to Greywater Coast Road](map.webp)

[Performance measurements and test notes](../STORM-BREAK.md) · [ImageGen concept art used for lighting reference](../references/mere-storm-break-concept.webp)
