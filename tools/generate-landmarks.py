"""Offline Building Tools asset build. Blender 4.3+; no Blender work at game runtime.
blender -b -t 2 --python tools/generate-landmarks.py
Pinned MIT add-on is downloaded to /tmp if absent. Four authored compositions,
native floor/window/door/roof builders, shared material roles and simplified LODs.
"""
import bpy,bmesh,sys,importlib,importlib.util,json,time,pathlib,gzip,hashlib,math
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'public/assets/landmarks';OUT.mkdir(parents=True,exist_ok=True)
SHA='0216534645b15b3f8aac0bd1d7e6674e2972b9b3'
UPSTREAM=pathlib.Path('/tmp/building-tools-eval')/('building_tools-'+SHA)
if not UPSTREAM.exists():
 import urllib.request,zipfile,io
 archive=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen('https://codeload.github.com/ranjian0/building_tools/zip/'+SHA).read()))
 for entry in archive.infolist():
  if pathlib.PurePosixPath(entry.filename).is_absolute() or '..' in pathlib.PurePosixPath(entry.filename).parts:raise ValueError('Unsafe archive')
 archive.extractall(UPSTREAM.parent)
spec=importlib.util.spec_from_file_location('building_tools',UPSTREAM/'__init__.py',submodule_search_locations=[str(UPSTREAM)])
addon=importlib.util.module_from_spec(spec);sys.modules['building_tools']=addon;spec.loader.exec_module(addon);addon.register()
from building_tools.btools.utils import local_xyz,calc_face_dimensions,get_selected_face_dimensions
ROLES=['brick','stone','concrete','roof','trim','glass','wood','warm']
materials={n:bpy.data.materials.new(n) for n in ROLES}
for m in materials.values():m.diffuse_color=(.5,.5,.5,1)
objects=[];solids=[];counts={}

def op(kind,values):
 module=importlib.import_module('building_tools.btools.building.'+kind+'.'+kind+'_ops')
 cls=getattr(module,kind.title()+'Property');bpy.types.Scene.landmark_props=bpy.props.PointerProperty(type=cls)
 if 'landmark_props' in bpy.context.scene:del bpy.context.scene['landmark_props']
 prop=bpy.context.scene.landmark_props
 def assign(obj,data):
  for key,value in data.items():
   if isinstance(value,dict):assign(getattr(obj,key),value)
   else:setattr(obj,key,value)
 if 'array' in values:assign(prop.array,values['array'])
 if hasattr(prop,'init'):prop.init(get_selected_face_dimensions(bpy.context))
 assign(prop,values);result=module.build(bpy.context,prop);del bpy.types.Scene.landmark_props
 if result!={'FINISHED'} and not isinstance(result,bpy.types.Object):raise RuntimeError((kind,result))
 counts[kind]=counts.get(kind,0)+1

def selected(predicate):
 bm=bmesh.from_edit_mesh(bpy.context.object.data)
 for v in bm.verts:v.select=False
 for e in bm.edges:e.select=False
 for f in bm.faces:f.select=bool(predicate(f))
 bmesh.update_edit_mesh(bpy.context.object.data)
 return [f for f in bm.faces if f.select]

def matgroup(f):
 bm=bmesh.from_edit_mesh(bpy.context.object.data);i=f[bm.faces.layers.int.get('.bt_material_group_index')]
 return next((g.name for g in bpy.context.object.bt_materials if g.index==i),'walls')

def finalize(obj,wall):
 bm=bmesh.from_edit_mesh(obj.data);layer=bm.faces.layers.int.get('.bt_material_group_index');groups={g.index:g.name for g in obj.bt_materials}
 for name in ROLES:obj.data.materials.append(materials[name])
 uv=bm.loops.layers.uv.verify()
 for f in bm.faces:
  group=groups.get(f[layer],'walls');role='roof' if group.startswith('roof') else 'glass' if group in ['window','window_panes'] else 'wood' if group.startswith('door') else wall if group=='walls' else 'trim'
  f.material_index=ROLES.index(role)
  for loop in f.loops:
   v=loop.vert.co;n=f.normal;loop[uv].uv=((v.y if abs(n.x)>.65 else v.x)/3,(v.y if abs(n.z)>.65 else v.z)/3)
 bmesh.update_edit_mesh(obj.data);bpy.ops.object.mode_set(mode='OBJECT')

def mass(name,w,d,h,x=0,z=0,floors=1,wall='brick',roof='FLAT',rise=.3,bays=0,window=(1.4,1.8),arch=False,door=False,circular=0,balconies=False):
 op('floorplan',{'type':'CIRCULAR','radius':w/2,'segments':8} if circular else {'type':'RECTANGULAR','width':w,'length':d})
 obj=bpy.context.object;obj.name=name;objects.append(obj);bpy.ops.object.mode_set(mode='EDIT')
 op('floor',{'floor_count':floors,'floor_height':h/floors-.18,'add_slab':True,'slab_thickness':.18,'slab_outset':.14})
 if door:
  selected(lambda f:matgroup(f)=='walls' and f.normal.y>.9 and f.calc_center_median().z<h/floors)
  op('door',{'size_offset':{'size':(2.4,min(3.3,h/floors-.55))},'frame_thickness':.16,'frame_depth':.16,'double_door':True,'add_arch':arch,'arch':{'height':.9,'resolution':6},'fill_type':'NONE'})
 if balconies:
  faces=selected(lambda f:matgroup(f)=='walls' and f.normal.y>.9 and f.calc_center_median().z>h/floors)
  if faces:op('balcony',{'size_offset':{'size':(w-1.0,.18),'offset':(0,-h/floors*.40)},'depth':1.25,'has_railing':False})
 if bays:
  # Capture original wall panels once; new recess faces never become new windows.
  bm=bmesh.from_edit_mesh(obj.data) # Keep the edit-BMesh wrapper alive while retaining face references.
  faces=[(f.calc_center_bounds().copy(),f.normal.copy()) for f in selected(lambda f:matgroup(f)=='walls' and abs(f.normal.z)<.01 and calc_face_dimensions(f)[1]>window[1]+.4 and calc_face_dimensions(f)[0]>window[0]+.8)]
  for centre,normal in faces:
   bm=bmesh.from_edit_mesh(obj.data)
   matches=[f for f in bm.faces if matgroup(f)=='walls' and (f.calc_center_bounds()-centre).length<.015 and f.normal.dot(normal)>.99]
   if len(matches)!=1:raise RuntimeError(('Wall panel lost',name,tuple(centre),len(matches)))
   face=matches[0]
   span,fh=calc_face_dimensions(face);n=max(1,min(bays,int(span/(window[0]+1.2))))
   selected(lambda f:f==face)
   op('window',{'type':'CIRCULAR' if circular else 'RECTANGULAR','resolution':12,'size_offset':{'size':window,'offset':(0,.08)},'array':{'count':n},'frame_thickness':.10,'frame_depth':.14,'window_depth':.06,'add_arch':arch,'arch':{'height':.75,'resolution':6},'fill_type':'GLASS_PANES','glass_fill':{'pane_count_x':1 if arch else 2,'pane_count_y':1,'pane_margin':.035}})
 selected(lambda f:matgroup(f)=='roof' and f.normal.z>.9)
 op('roof',{'type':roof,'height':rise,'outset':.28,'thickness':.18,'add_border':True,'border':.14})
 finalize(obj,wall);obj.location=(x,-z,0)
 obj['distance_core']=[w,d,h];obj['core_material']=wall;obj['core_circular']=bool(circular)
 solids.append({'center':[x,h/2,z],'halfExtents':[w/2,h/2,d/2]})
 return obj

def box(name,x,y,z,w,h,d,role='trim'):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y));o=bpy.context.object;o.name=name;o.scale=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(materials[role]);objects.append(o);return o

def composition(kind):
 if kind=='mall':
  mass('west-retail-wing',14,23,8.2,-13,0,2,bays=3,window=(2.5,2.4));mass('east-retail-wing',14,23,8.2,13,0,2,bays=3,window=(2.5,2.4))
  mass('recessed-atrium',12,18,10,0,2,2,wall='concrete',bays=2,window=(3.2,3.3),door=True)
  for x in [-6.5,6.5]:box('entry-fin',x,5.4,-8.6,.6,10.8,1.2,'concrete')
  box('copper-entrance-canopy',0,5.9,-10.5,14,.42,5,'roof')
  for x in [-3.5,0,3.5]:box('canopy-light',x,5.64,-11.3,2.2,.05,.13,'warm')
  for x in [-15,-9,9,15]:box('parapet-pier',x,8.7,-11.4,.65,1.6,.8,'concrete')
  for x in [-11,11]:box('rooftop-plant',x,8.9,4,3.4,1.3,2.5,'trim')
 elif kind=='church':
  # Gable runs down the longer horizontal dimension, so rotate the nave to point toward the road.
  o=mass('long-stone-nave',26,12,7.8,0,0,1,wall='stone',roof='GABLE',rise=5.4,bays=5,window=(1.4,3.5),arch=True);o.rotation_euler.z=math.pi/2
  solids[-1]={'center':[0,3.9,0],'halfExtents':[6,3.9,13]}
  mass('south-aisle',5,23,4.7,7,1,wall='stone',roof='HIP',rise=1.8,bays=4,window=(1.0,2.3),arch=True)
  mass('bell-tower',5.5,5.5,16.5,-7,-7,3,wall='stone',roof='HIP',rise=7.5,bays=1,window=(1.0,2.7),arch=True)
  mass('entrance-porch',4.3,3.9,4.5,0,-14,wall='stone',roof='GABLE',rise=2.2,door=True,arch=True)
  for z in [-10,-4,2,8]:
   for x in [-6.15,9.6]:box('stone-buttress',x,2.9,z,.65,5.8,.8,'stone')
  box('tower-cross-upright',-7,25.1,-7,.10,2.0,.1);box('tower-cross-arm',-7,25.4,-7,1.0,.10,.1)
  box('porch-lantern',0,3.55,-16.02,.32,.48,.28,'warm')
 elif kind=='apartments':
  mass('west-residential-wing',8,17,18.6,-7,0,6,wall='concrete',bays=2,window=(1.55,1.9),balconies=True)
  mass('east-residential-wing',8,17,15.5,7,1,5,wall='concrete',bays=2,window=(1.55,1.9),balconies=True)
  mass('projecting-stair-tower',5.8,18,21.6,0,-1,6,wall='brick',bays=1,window=(1.2,2.6),door=True)
  mass('entrance-lobby',8,4.5,3.6,0,-11.1,1,wall='brick',bays=1,window=(1.2,1.8),door=True)
  box('entrance-canopy',0,3.9,-13.6,9.3,.26,3.2,'roof')
  for y in [4.9,8.5,12.1,15.7,19.3]:box('stairwell-light',1.4,y,-10.04,.12,1.8,.06,'warm')
  # Simple steel rails replace the add-on's overlapping rail infill on stacked selections.
  for x,z,n in [(-7,0,6),(7,1,5)]:
   for row in range(1,n):
    y=row*3.1+.35;front=z-9.75
    box('balcony-handrail',x,y+.9,front,7,.055,.055,'roof')
    for i in range(9):box('balcony-post',x-3.5+i*.875,y+.45,front,.045,.9,.045,'roof')
 elif kind=='records':
  mass('octagonal-records-hall',21,21,9.8,-3,1,2,wall='concrete',bays=1,window=(1.8,1.8),circular=8,roof='HIP',rise=3.7)
  mass('archive-tower',6.8,10.0,19.2,10,3,6,wall='stone',bays=1,window=(1.1,1.8))
  mass('entry-vestibule',9,5,4.6,-3,-8,wall='concrete',bays=1,window=(1.7,2.1),door=True)
  for x in [-8,2]:box('canopy-fin',x,2.9,-11,.55,5.8,.7,'concrete')
  box('monumental-canopy',-3,5.9,-10.5,13,.50,5.4,'roof');box('vestibule-glow',-3,5.6,-11.3,7,.06,.14,'warm')
  for y in [4.6,7.8,11,14.2,17.4]:box('archive-slit',7,y,-2.03,.10,1.9,.08,'warm')

def export(kind,lod):
 if lod:
  # Preserve native wall/window silhouettes. Remove small frames and balcony
  # rail infill, then close the frame recesses with an inset coarse envelope.
  for source in list(objects):
   if source.name.startswith(('balcony-post','balcony-handrail')):
    objects.remove(source);bpy.data.objects.remove(source,do_unlink=True);continue
   if 'distance_core' not in source:continue
   bm=bmesh.new();bm.from_mesh(source.data)
   bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in [ROLES.index('trim'),ROLES.index('wood')]],context='FACES')
   bm.to_mesh(source.data);bm.free()
  for source in list(objects):
   if 'distance_core' not in source:continue
   w,d,h=source['distance_core']
   if source['core_circular']:
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=w/2-.7,depth=h-.2)
   else:
    bpy.ops.mesh.primitive_cube_add(size=1);bpy.context.object.scale=(w-1.4,d-1.4,h-.2)
   core=bpy.context.object;core.name='distance-wall-envelope';core.location=source.location.copy();core.location.z+=h/2
   core.rotation_euler=source.rotation_euler.copy();bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
   core.data.materials.append(materials[source['core_material']]);core.data.uv_layers.new()
   for poly in core.data.polygons:
    for li in poly.loop_indices:
     v=core.data.vertices[core.data.loops[li].vertex_index].co;n=poly.normal;core.data.uv_layers.active.data[li].uv=((v.y if abs(n.x)>.65 else v.x)/3,(v.y if abs(n.z)>.65 else v.z)/3)
   objects.append(core)
 for o in objects:
  bpy.context.view_layer.objects.active=o
  o.data.calc_loop_triangles()
  if lod and len(o.data.loop_triangles)>200:
   dec=o.modifiers.new('offline-distance-reduction','DECIMATE');dec.decimate_type='DISSOLVE';dec.angle_limit=math.radians(5);dec.delimit={'MATERIAL','NORMAL'}
   bpy.ops.object.modifier_apply(modifier=dec.name)
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 file=OUT/(kind+('-far' if lod else '')+'.glb')
 bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,export_animations=False,export_materials='EXPORT',export_yup=True)
 tris=0
 for o in objects:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
 data=file.read_bytes()
 return {'file':file.name,'triangles':tris,'bytes':len(data),'gzipBytes':len(gzip.compress(data)),'sha256':hashlib.sha256(data).hexdigest()}

manifest={'generator':'ranjian0/building_tools','commit':SHA,'license':'MIT','blender':bpy.app.version_string,'models':{}}
for kind in ['mall','church','apartments','records']:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False);objects=[];solids=[];counts={};start=time.perf_counter();composition(kind)
 # Add metre-scaled planar UVs on support details (native masses already have these).
 for o in objects:
  if not o.data.uv_layers:o.data.uv_layers.new()
  for poly in o.data.polygons:
   for li in poly.loop_indices:
    v=o.data.vertices[o.data.loops[li].vertex_index].co;n=poly.normal;o.data.uv_layers.active.data[li].uv=((v.y if abs(n.x)>.65 else v.x)/3,(v.y if abs(n.z)>.65 else v.z)/3)
 record={'near':export(kind,False),'far':export(kind,True),'solids':solids,'nativeOperations':dict(counts),'generationSeconds':time.perf_counter()-start}
 manifest['models'][kind]=record;print('LANDMARK',kind,json.dumps(record),flush=True)
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2));(ROOT/'src/landmark-catalog.js').write_text('// Generated by tools/generate-landmarks.py; pinned upstream provenance.\nexport default '+json.dumps(manifest,indent=2)+';\n');(OUT/'LICENSE.txt').write_text((UPSTREAM/'LICENSE').read_text())
