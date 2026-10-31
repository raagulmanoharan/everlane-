import bpy,json,math
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.open_mainfile(filepath='/tmp/user-dirty-car/source-inspected.blend');obj=bpy.data.objects['car_noname1'];src=obj.data;cs=json.load(open('/tmp/user-dirty-car/components.json'));scale=.82
# Geometry is in Blender world metres; rotate180deg aroundZ before the glTF Y-up conversion.
def pt(v):return Vector((-v[0]*scale,-v[1]*scale,v[2]*scale))
world=[obj.matrix_world@v.co for v in src.vertices];normals=[obj.matrix_world.to_3x3()@n.vector for n in src.corner_normals];uv=src.uv_layers.active.data
mats={};base=Path('/tmp/user-dirty-car/optimized-textures')
def mat(prefix):
 m=bpy.data.materials.new('Uploaded_'+prefix);m.use_nodes=True;nt=m.node_tree;p=nt.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.7;p.inputs['Metallic'].default_value=.15
 def image(file,noncolor=False):
  n=nt.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(base/file),check_existing=True)
  if noncolor:n.image.colorspace_settings.name='Non-Color'
  return n
 if prefix=='glass':
  tex=image('glass-dirt.png');nt.links.new(tex.outputs['Color'],p.inputs['Base Color']);nt.links.new(tex.outputs['Alpha'],p.inputs['Alpha']);p.inputs['Roughness'].default_value=.08;p.inputs['Metallic'].default_value=0;m.surface_render_method='DITHERED';m.use_backface_culling=False
 else:
  tex=image(prefix+'-base.jpg');nt.links.new(tex.outputs['Color'],p.inputs['Base Color']);n=image(prefix+'-normal.png',True);normal=nt.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.72;nt.links.new(n.outputs['Color'],normal.inputs['Color']);nt.links.new(normal.outputs['Normal'],p.inputs['Normal']);orm=image(prefix+'-orm.png',True);separate=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(orm.outputs['Color'],separate.inputs['Color']);nt.links.new(separate.outputs['Green'],p.inputs['Roughness']);nt.links.new(separate.outputs['Blue'],p.inputs['Metallic']);m.use_backface_culling=False
 mats[prefix]=m;return m
for name in ['body','wheel','glass']:mat(name)
bycomp={i:c['id'] for c in cs for i in c['indices']};groups={}
for poly in src.polygons:
 ci=bycomp[poly.index];material=obj.material_slots[poly.material_index].name
 if material=='proxy':continue
 if material=='large_car_wheels_mat':
  center=cs[ci]['center'];side='L' if center[0]>0 else 'R';axle='F' if center[1]<0 else 'R';key='Wheel_'+axle+side;kind='wheel'
 elif ci==41:key='Authored_Selector';kind='body'
 elif ci in [9,11]:key='Authored_Steering';kind='body'
 elif ci in [80,81,82]:key='Wiper_A';kind='body'
 elif ci in [84,85,86]:key='Wiper_B';kind='body'
 elif material=='large_car_glass_mat':key='Weather_Glass';kind='glass'
 else:key='Vehicle_Body';kind='body'
 groups.setdefault((key,kind),[]).append(poly.index)
objects=[]
for (name,kind),ids in groups.items():
 verts=[];faces=[];uvs=[];ns=[]
 for pi in ids:
  p=src.polygons[pi];face=[]
  for li in p.loop_indices:
   vi=src.loops[li].vertex_index;face.append(len(verts));verts.append(pt(world[vi]));uvs.append(uv[li].uv.copy());n=normals[li];ns.append(Vector((-n[0],-n[1],n[2])).normalized())
  faces.append(face)
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();layer=mesh.uv_layers.new(name='UVMap')
 for i,x in enumerate(uvs):layer.data[i].uv=x
 for p in mesh.polygons:p.use_smooth=True
 mesh.normals_split_custom_set(ns);mesh.materials.append(mats[kind]);o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);objects.append(o)
bpy.data.objects.remove(obj,do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.export_scene.gltf(filepath='/tmp/user-dirty-car/dirty-car-uncompressed.glb',export_format='GLB',use_selection=True,export_yup=True,export_texcoords=True,export_normals=True,export_materials='EXPORT',export_image_format='AUTO')
# Rich source geometry data for precise runtime surface fitting; not shipped as runtime data.
comps=[]
for c in cs:
 ids=set(v for pi in c['indices'] for v in src.polygons[pi].vertices) if False else []
# src was removed with its object, but the mesh datablock remains until cleanup.
for c in cs:
 ids=set(v for pi in c['indices'] for v in src.polygons[pi].vertices)
 points=[[ -world[i].x*scale,world[i].z*scale,world[i].y*scale] for i in ids]
 d={k:v for k,v in c.items() if k!='indices'};d['points']=points;comps.append(d)
json.dump(comps,open('/tmp/user-dirty-car/normalized-components.json','w'))
print('EXPORTED',len(objects),'meshes; preserved authored interior, complete body, four wheel groups, steering and wipers')
