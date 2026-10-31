import bpy,json
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='/tmp/user-dirty-car/source/car_noname1.fbx',use_image_search=True)
out={'objects':[],'materials':[]}
for o in bpy.data.objects:
 if o.type=='MESH':
  pts=[o.matrix_world@Vector(p) for p in o.bound_box];mn=[min(v[i] for v in pts) for i in range(3)];mx=[max(v[i] for v in pts) for i in range(3)]
  out['objects'].append({'name':o.name,'parent':o.parent.name if o.parent else None,'location':list(o.location),'rotation':list(o.rotation_euler),'scale':list(o.scale),'vertices':len(o.data.vertices),'polygons':len(o.data.polygons),'min':mn,'max':mx,'materials':[m.name if m else None for m in o.data.materials]})
for m in bpy.data.materials:
 nodes=[]
 if m.use_nodes:
  for n in m.node_tree.nodes:
   if n.type=='TEX_IMAGE':nodes.append({'type':n.type,'name':n.name,'image':n.image.filepath if n.image else None})
 out['materials'].append({'name':m.name,'nodes':nodes,'color':list(m.diffuse_color)})
open('/tmp/user-dirty-car/inspection.json','w').write(json.dumps(out,indent=2))
bpy.ops.wm.save_as_mainfile(filepath='/tmp/user-dirty-car/source-inspected.blend')
print(json.dumps(out,indent=2))
