# Lantern reveal and foreground

The existing main approach at station 0.20 faces within 6° of the real tower; the earlier 0.38 camera was looking across the causeway rather than at the landmark. The comparison uses the same cockpit pose, weather, resolution and route in both builds at station 0.20. It is a fixed game capture, not a concept or scripted camera rotation.

The low-detail Wharf tower should retain a pale limewashed body and a small warm lantern as soon as it is visible from the road. Retain the same shell geometry, world transform, fog and range, and hide it when the existing detailed tower becomes resident. Set the optional look before the world prepares shells. No additional light sources, draws, texture requests or dense proxy models.

The nearby verge uses existing gravel, soil and road data for more separation between worn aggregate and damp wheel paths. The change fades with view distance and outside the pilot footprint. No atlas rebake, road collision edits, weather changes or additions to the asset set.

No hardware frame-time conclusions from the software WebGPU captures.
