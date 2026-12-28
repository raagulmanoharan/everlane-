# Elsewhere · The signal

[Watch the 30-second teaser](Mere-County.mp4) · [Watch the 52-second cut](Extended.mp4) · [Download the editable Blender film](Elsewhere-Cycles.blend)

> “I thought you said I’d have the island to myself.”
>
> “You do.”

The radio mast comes out of the dark during the exchange. Cut to black on the key. The first sight of the sedan is a moving wheel and the dipped beam. At the station, look for the departure time of the bus to Blue Hour, then look at the timetable outside the lido.

The two films use camera moves captured in the game at dc95cda with a separate colour grade and a new stereo mix. The score and two English performances were generated with Sound for this teaser. The ignition, road, engine, weather and cabin sounds come from the game. The dialogue and score are confined to the film.

## Work in Blender

Download the raw file and open it in Blender 4.3.2. Its textures, font and eight lossless audio stems are packed. No add-ons are required. The Blender Text Editor contains a start guide, frame list and credits.

1. Start on **02 · Cold start** and press F12. Choose any numbered scene to change the lens, keyframes, car rig, location meshes, weather or light. The Vehicle empty controls the sedan. The original rig is also available as the EW CAR collection.
2. Choose **C** for the 30-second 3D cut or **D** for 52 seconds. Shift + F8 opens the Video Sequencer. Both cuts share the numbered cameras. Channels 1–4 contain the score, road and weather, driver and radio respectively.
3. Set a writable destination in Output Properties. Render a frame first. Render Animation uses 1920 × 810 at 24 fps with H.264 picture and AAC stereo. For a resumable job, render an image sequence and combine it with the audio strips afterward.

The larger studio ZIP supplied separately also has two timelines, **A** and **B**, built from the graded game shots. Its Media folder stays next to Elsewhere.blend. Use those cuts for fast playback, editorial changes or an exact look at the game photography. The 30-second and extended captions are [available](Mere-County.vtt) [separately](Extended.vtt).

## Captured in the game

![In-engine photography from the 52-second edit, with film grade](game-contact.jpg)

## Blender renders

| Cold start | West Reach |
| --- | --- |
| ![Blender render showing the front wheel, headlamp and grille](cycles-grille.png) | ![Blender render of the sedan on the coast road](cycles-coast.png) |
| **Stillwater** | **Lantern Wharf** |
| ![Blender render of the flooded houses](cycles-reservoir.png) | ![Blender render of the light tower](cycles-light.png) |

These are individual Cycles frames from the 3D edit, rendered at 51% with 18 samples and motion blur. The project contains 15 local sets and 22 camera scenes including two alternate shots, plus one editable title. They use the actual streamed locations, local origins in metres and animation keys derived from the game trajectories. The clouds, water, foliage, wet surfaces, haze and rain are rebuilt for Cycles. The road can end beyond the photographed area. There is no live physics, steering simulation or driver mesh in Blender. The dashboard faces retain their original pose. A complete production-sample Cycles sequence and Metal performance remain unverified.

## Verification

[Cut list, technical properties and file hashes](conform.json) · [Game renderer and packaged drive](../README.md)

The camera source is 1280 × 540, with the grille at 1440 × 608. The finishing pass scales to 1920 × 810. The repository viewing copies are 1280 × 540. Each edition was checked for decoded frame count, duration, audio and stream errors. In the 30-second cut the reply finishes at 3.635 s, the key turns at 3.908 s, and video frame 120 reveals the car. The corresponding 52-second beats are 3.915 s, 4.167 s and frame 127.

The complete short game edit also rendered through the Blender sequencer in a reduced-size playback check. Reopening the single-file project verified the two edit lengths, strip coverage, packed images and sound. Both 48 kHz PCM mixes matched the masters sample for sample over the film durations. Contact checks raised the sedan onto the lane surface. A Cycles test exposed leftover wheel geometry on West Reach. Removing the four static copies cleared the repeat render. The screening page switched between both films, played captions and served each download in automated Chromium at desktop and phone widths.
