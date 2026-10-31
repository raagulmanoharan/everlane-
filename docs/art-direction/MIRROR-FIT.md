# Fitted sedan mirrors

The user's screenshots showed the generic rectangular reflection inserts sitting inside larger, asymmetric housings. This repair uses the existing uploaded car geometry as its reference; it introduces no new visual asset.

`src/mirror-apertures.js` records the silver-face perimeter vertices measured from Vehicle_Body in uploaded-car.glb, expressed in each metadata surface basis. `fittedMirrorSurface` triangulates those contours, preserves their depth and shifts the UV bounds and virtual-camera aperture to the measured extents. The extra generic black backing and inset rectangle are removed. Housing and glass retain the same aiming transform.

Local captures `artifacts/rearMirror-fitted.png`, `leftMirror-fitted.png`, and `rightMirror-fitted.png` show the actual car model in an isolated lighting scene, not generated concepts. Mirror tests verify reflected camera corners and that every aperture vertex matches its measured source rim.
