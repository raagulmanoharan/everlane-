# Site modelling tools

All modules run inside Blender with this directory on the path. One zero-argument Python function per place, named like its id with hyphens replaced by underscores. Author in metres in the game's coordinate frame (X, Y up, Z). For county sites, retain the original plan origin, including any internal shifts of the hero. Rotation in radians about Y, positive rotates local X towards −Z. Colours as 0xRRGGBB sRGB, with optional physical overrides after the positional arguments as keywords `metal=0.0, rough=0.8`. Defaults for painted metal use metal=.24, rough=.56. Exposed uncoated zinc or steel metal=.62 rough=.47.

```python
from kit import box, rod, cyl, ring, beam, panel, path, group
box(x,y,z, w,h,d, color, yaw=0, bevel=0) # centre, solid, optional first-order chamfer (use on hero edges only)
beam((x,y,z),(x,y,z), width, depth, color) # rectangular, local depth along the second transverse axis
rod(a,b,r,color,n=8) # a,b are centres of the two ends, always tuples of 3 numbers
cyl(x,y,z,r,h,color,n=12,top=None) # vertical, centre, top radius optional
ring(x,y,z,r,tube,color,n=18,axis='y',sides=5) # axis normal to ring, 'x', 'y' or 'z'
path([(x,y,z),...],r,color,n=6) # straight segments
panel([(x,y,z),...],color) # one planar face, use outward winding, or thickness=0.04 for solid with back and sides
with group(x,y,z,yaw=0): # transforms all nested geometry in local coordinates
    box(0,1,0,2,2,2,0xa5a399)
```

Separate Blender meshes are retained per named site. Source modules remain editable. A single draw per streamed site. The export bakes per-vertex occlusion and retains grain, roughness and metal response in the game shader. Target under 8,000 triangles per place. Use variation with a fixed seed only. No package installation needed.
