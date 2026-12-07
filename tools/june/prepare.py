# Historical static June v1 authoring only. Current rigged build: prepare-rigged.py.
"""Derive a static waiting pose from the already admitted MIT driver package.

No source downloads, synthetic anatomy, live skeleton, animation mixer or new
texture set. Run: blender -b -t 1 --python tools/june/prepare.py -- OUTPUT_DIR
"""
import bpy, bmesh, json, hashlib, sys, shutil, struct
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parents[2]
source=root/'public/assets/anonymous-driver'
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
manifest=json.loads((source/'manifest.json').read_text())
for name,record in manifest['files'].items():
    data=(source/name).read_bytes()
    assert len(data)==record['bytes'] and hashlib.sha256(data).hexdigest()==record['sha256']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source/'model.glb'))
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
def pos(name):return arm.matrix_world@arm.pose.bones[name].head
def aim(name,child,direction):
    bone=arm.pose.bones[name];matrix=arm.matrix_world@bone.matrix;p=matrix.translation.copy()
    delta=(pos(child)-p).rotation_difference(Vector(direction))
    matrix=delta.to_matrix().to_4x4()@matrix;matrix.translation=p
    bone.matrix=arm.matrix_world.inverted()@matrix;bpy.context.view_layer.update()
for side,sign in [('L',-1),('R',1)]:
    aim(f'Bip01 {side} Thigh',f'Bip01 {side} Calf',(sign*.045,.035,-1))
    aim(f'Bip01 {side} Calf',f'Bip01 {side} Foot',(sign*.025,-.065,-1))
    aim(f'Bip01 {side} Foot',f'Bip01 {side} Toe0',(sign*.08,1,-.04))
    aim(f'Bip01 {side} UpperArm',f'Bip01 {side} Forearm',(sign*.19,.015,-1))
    aim(f'Bip01 {side} Forearm',f'Bip01 {side} Hand',(-sign*.08,.16,-1))
# Bake once. Static cloth retains the source's authored folds and normal map.
meshes=[o for o in bpy.data.objects if o.type=='MESH']
for obj in meshes:
    bpy.context.view_layer.objects.active=obj
    for modifier in list(obj.modifiers):bpy.ops.object.modifier_apply(modifier=modifier.name)
    matrix=obj.matrix_world.copy();obj.parent=None;obj.matrix_world=matrix
bpy.data.objects.remove(arm,do_unlink=True)
for obj in meshes:
    obj.location.x-=.4
    obj.name=obj.name.replace('Driver_','June_')
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.context.view_layer.update()
for obj in meshes:
    # The source face removal left collapsed/unused vertices. They must not
    # set the foot origin: glTF removes them, which otherwise floats the figure.
    bm=bmesh.new();bm.from_mesh(obj.data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_area()<1e-10],context='FACES')
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    bm.to_mesh(obj.data);bm.free()
minimum=min(v.co.z for o in meshes for v in o.data.vertices)
for obj in meshes:
    for v in obj.data.vertices:v.co.z-=minimum
triangles=sum(len(o.data.loop_triangles) for o in meshes)
for obj in meshes:obj.data.calc_loop_triangles()
triangles=sum(len(o.data.loop_triangles) for o in meshes)
assert triangles<=8000
bpy.ops.export_scene.gltf(filepath=str(out/'model.glb'),export_format='GLB',export_animations=False,export_skins=False,export_cameras=False,export_lights=False)
# Normalize the *exported* visible vertices. The glTF exporter evaluates the
# dependency graph and can omit collapsed source geometry; its final bounds,
# rather than the edit mesh's stale/evaluated bounds, define the ground origin.
path=out/'model.glb';blob=path.read_bytes();n=struct.unpack_from('<I',blob,12)[0]
doc=json.loads(blob[20:20+n]);binary=bytearray(blob[28+n:])
assert all('matrix' not in o and 'translation' not in o and 'rotation' not in o and 'scale' not in o for o in doc['nodes'] if 'mesh' in o)
accessors={p['attributes']['POSITION'] for m in doc['meshes'] for p in m['primitives']}
floor=min(doc['accessors'][i]['min'][1] for i in accessors)
for i in accessors:
    a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];assert a['componentType']==5126 and a['type']=='VEC3'
    start=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',12)
    for j in range(a['count']):
        at=start+j*stride+4;struct.pack_into('<f',binary,at,struct.unpack_from('<f',binary,at)[0]-floor)
    a['min'][1]-=floor;a['max'][1]-=floor
encoded=json.dumps(doc,separators=(',',':')).encode();encoded+=b' '*((-len(encoded))%4)
path.write_bytes(struct.pack('<III',0x46546c67,2,28+len(encoded)+len(binary))+struct.pack('<II',len(encoded),0x4e4f534a)+encoded+struct.pack('<II',len(binary),0x004e4942)+binary)
triangles=sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives'])
shutil.copyfile(source/'LICENSE.txt',out/'LICENSE.txt')
provenance={'sourcePackage':'anonymous-driver','sourceVersion':manifest['version'],'sourceModelSha256':manifest['files']['model.glb']['sha256'],'license':'MIT','modification':'Standing waiting pose baked from existing covered Rocketbox mesh; no live rig or new texture downloads. Character is a stylised reuse, not the generated concept itself.','concept':'docs/plans/cinematic-quality/evidence/atmosphere-pass/june-concept.png','triangles':triangles}
(out/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
roster={p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in out.iterdir() if p.is_file() and p.name!='manifest.json'}
assert roster['model.glb']['bytes']<2*1024*1024
(out/'manifest.json').write_text(json.dumps({'schema':'everwild.asset-package/v1','name':'june','version':'1.0.0','license':'MIT','files':roster},indent=2)+'\n')
print('JUNE_PACKAGE',json.dumps(provenance))
