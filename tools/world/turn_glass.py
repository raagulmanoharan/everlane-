"""Blender 4.3. Run from the project root with blender -b -P tools/world/turn_glass.py"""
from pathlib import Path
from math import cos, pi, sin
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)

# A continuous curved piece of glass. Each station describes the spine and
# the two radii of its cross section in metres. Roll off both ends to domes.
profile = [
    (0, .690, .125, .196, .177),
    (.15, .641, .105, .228, .169),
    (.30, .442, .067, .263, .157),
    (.48, .067, .020, .300, .146),
    (.66, -.317, -.019, .268, .139),
    (.84, -.591, -.045, .202, .136),
    (.97, -.699, -.066, .169, .121),
    (1.070, -.726, -.080, .104, .074),
]
# The back wing curls in, the near wing extends down towards the driver.
rings = [(-y, *rest) for y, *rest in profile[:0:-1]] + [
    (y*.92, x + .46*y*y, z, width*.94, depth) for y, x, z, width, depth in profile
]
vertices, faces = [], []
n = 10
for j, (y, x, z, width, depth) in enumerate(rings):
    for i in range(n):
        t = 2*pi*i/n
        vertices.append((x + width*cos(t), y, z + depth*sin(t)))
        if j:
            a, b = (j-1)*n+i, (j-1)*n+(i+1)%n
            faces.append((a, a+n, b+n, b))
faces.append(tuple(range(n)))
faces.append(tuple(reversed(range(len(vertices)-n, len(vertices)))))

mesh = bpy.data.meshes.new('Sea glass')
mesh.from_pydata(vertices, [], faces)
mesh.update()
obj = bpy.data.objects.new('Turn', mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.shade_smooth()
polish = obj.modifiers.new('Polished ends', 'SUBSURF')
polish.levels = polish.render_levels = 1
out = Path('src/render/turn-glass.glb').resolve()
bpy.ops.export_scene.gltf(filepath=str(out), export_apply=True, export_materials='NONE',
                          export_texcoords=False, export_animations=False, export_yup=True)
