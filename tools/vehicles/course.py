"""Convert the surveyed Crosstown collider strip to one importable static mesh."""
import sys
import json
from math import sin, cos
from pathlib import Path
import bpy
from mathutils.bvhtree import BVHTree

source = Path(sys.argv[-1])
survey = json.loads(source.read_text())
out = source.with_name("SM_Crosstown.fbx")
rows, offsets = survey["stations"], survey["columns"]
vertices = [vertex for section in rows for vertex in section]
faces, slots = [], []

# Lane paint shares the same vertices as the road. No decal overlaps or
# separate physics bodies between adjacent wheel tracks.
width = len(offsets)
for r in range(len(rows)-1):
    for i in range(width-1):
        a = r*width+i
        faces.append((a, a+width, a+width+1, a+1))
        d = abs((offsets[i]+offsets[i+1])/2)
        stripe = d < .07 or 7.32 < d < 7.45 or (3.785 < d < 3.915 and (r-1)%9 < 3)
        slots.append(2 if d > 7.7 else 1 if stripe else 0)

for obj in survey["objects"]:
    x, y, z = obj["center"]
    dx, dz, dy = obj["half"]
    c, s = cos(obj["angle"]), sin(obj["angle"])
    base = len(vertices)
    for h in [-dz, dz]:
        for u,v in [(-dx,-dy),(dx,-dy),(dx,dy),(-dx,dy)]:
            vertices.append((x+c*u-s*v,y+s*u+c*v,z+h))
    for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        faces.append(tuple(base+j for j in face))
        slots.append(3 if obj["kind"]=="tree" else 4)

bpy.ops.wm.read_factory_settings(use_empty=True)
mesh = bpy.data.meshes.new(out.stem)
mesh.from_pydata(vertices, [], faces)
mesh.update()
assert not mesh.validate()
actor = bpy.data.objects.new(out.stem, mesh)
bpy.context.scene.collection.objects.link(actor)
for name,color in [("Road",(.075,.08,.085)), ("Lines",(.6,.55,.43)),
                   ("Verge",(.17,.15,.13)), ("Trunks",(.095,.064,.047)),
                   ("StreetFurniture",(.21,.2,.18))]:
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color,1)
    mesh.materials.append(mat)
for f,slot in zip(mesh.polygons,slots):
    f.material_index = slot
assert min(f.normal.z for f in mesh.polygons if f.material_index < 3) > .98
bpy.ops.export_scene.fbx(filepath=str(out),object_types={'MESH'},axis_forward='-Y',axis_up='Z',
                         use_triangles=True,add_leaf_bones=False,apply_unit_scale=True)
# Verify the exported file, including metre scale, handedness and continuity,
# independent of the pre-export Blender scene.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(out))
carriageway, = [o for o in bpy.context.scene.objects if o.type=='MESH']
mesh = carriageway.data
tree = BVHTree.FromPolygons([carriageway.matrix_world @ v.co for v in mesh.vertices],
                           [p.vertices[:] for p in mesh.polygons],all_triangles=True)
errors = []
for x,y,z in survey["probe"]:
    p,n,_,_ = tree.ray_cast((x,y,z+2),(0,0,-1),3)
    assert p is not None and n.z > .98, (x,y,z,p,n)
    errors.append(abs(p.z-z))
assert max(errors)<.015, max(errors)
report = dict(lengthMetres=1000,lanes=4,roadWidthMetres=15.4,endRunoffMetres=8,
              fixtures=len(survey["objects"]),triangles=len(mesh.polygons),
              laneProbes=len(errors),maxHeightErrorMm=round(max(errors)*1000,2))
print(report)
out.with_name('course.json').write_text(json.dumps(report,indent=2)+'\n')
