"""Run blender -b -t 2 --python tools/art/bake-bank.py -- SOURCE
SOURCE contains the CC0 Poly Haven rock_moss_set_01 and fern_02 1k glTF
directories, including fern_02/textures/fern_02_alpha_1k.png.
"""
import bpy
import json
import subprocess
import sys
from pathlib import Path

source = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
project = Path(__file__).resolve().parents[2]
assets = project / 'public/assets/upland'
assets.mkdir(exist_ok=True)


def decimate(obj, budget, plant):
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new('Roadside LOD', 'DECIMATE')
    modifier.ratio = budget / len(obj.data.polygons)
    modifier.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    mesh = obj.data
    mesh.calc_loop_triangles()
    # Ignore gallery translations. Keep split normals and UV seams at the
    # per-corner level. Export in Three's right-handed, Y-up coordinates.
    points = [obj.matrix_world @ v.co for v in mesh.vertices]
    lo = [min(v[k] for v in points) for k in range(3)]
    hi = [max(v[k] for v in points) for k in range(3)]
    mid = [(a+b)/2 for a,b in zip(lo, hi)]
    if plant:
        mid[2] = lo[2]
    scale = 2 / max(hi[k]-lo[k] for k in range(2))
    uv = mesh.uv_layers.active.data
    normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()
    indices, vertices = [], {}
    for tri in mesh.loop_triangles:
        for loop in tri.loops:
            pos = points[mesh.loops[loop].vertex_index]
            x,y,z = [(pos[i]-mid[i])*scale for i in range(3)]
            a,b,c = (normal_matrix @ mesh.corner_normals[loop].vector).normalized()
            u,v = uv[loop].uv
            vertex = tuple(round(n*10000) for n in (x,z,-y,a,c,-b,u,v))
            indices.append(vertices.setdefault(vertex,len(vertices)))
    print(obj.name, len(indices)//3, 'triangles')
    return {'vertices': [n for vert in vertices for n in vert], 'indices': indices}


bank = {}
for name, parts in [('rock_moss_set_01', [('rock04', 208), ('rock01', 172)]),
                    ('fern_02', [('a', 396)])]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = source/name
    bpy.ops.import_scene.gltf(filepath=str(folder/(name+'.gltf')))
    plant = name == 'fern_02'
    for part, budget in parts:
        obj = bpy.data.objects[name+'_'+part]
        bank['fern' if plant else part] = decimate(obj,budget,plant)

    def texture(channel, ext='jpg'):
        return str(folder/'textures'/(name+'_'+channel+'_1k.'+ext))

    maps = [texture('diff')]
    if plant:
        maps.extend([texture('alpha','png'), '-alpha','off','-compose','CopyOpacity','-composite'])
    size = '512' if plant else '768'
    out = 'fronds' if plant else 'moss'
    subprocess.run(['magick', *maps, '-resize',size,'-quality','88',str(assets/(out+'.webp'))],check=True)
    if not plant:
        subprocess.run(['magick',texture('nor_gl'),'-resize',size,'-quality','93',
                        str(assets/'moss-normal.webp')],check=True)

(project/'src/bank-scans.json').write_text(json.dumps(bank,separators=(',',':'))+'\n')
