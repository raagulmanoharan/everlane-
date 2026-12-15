"""Fit the MIT Rocketbox Male_Adult_07 mesh to the uploaded sedan.

Run with Blender --background --python prepare.py -- SOURCE_DIR OUTPUT_DIR.
The downloaded source is never modified.
"""
import bpy, bmesh, json, math, sys, struct
from pathlib import Path
from mathutils import Vector, Matrix
from bpy_extras.mesh_utils import mesh_linked_uv_islands

args=sys.argv[sys.argv.index('--')+1:]
source,output=map(Path,args)
output.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(source/'Export/Male_Adult_07.fbx'),use_anim=False)
arm=bpy.data.objects['Bip01']
body=next(o for o in bpy.data.objects if o.type=='MESH')
for obj in list(bpy.data.objects):
    if obj.type=='EMPTY':bpy.data.objects.remove(obj,do_unlink=True)

def surface(name,albedo,roughness,detail=None,cutout=False):
    m=bpy.data.materials.new(name);m.use_nodes=True
    nodes=m.node_tree.nodes;links=m.node_tree.links;p=nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=roughness
    color=nodes.new('ShaderNodeTexImage');color.image=bpy.data.images.load(str(output/albedo),check_existing=True)
    links.new(color.outputs['Color'],p.inputs['Base Color'])
    if cutout:
        m.blend_method='CLIP';m.alpha_threshold=.43
        links.new(color.outputs['Alpha'],p.inputs['Alpha'])
    if detail:
        normal=nodes.new('ShaderNodeTexImage');normal.image=bpy.data.images.load(str(output/detail),check_existing=True)
        normal.image.colorspace_settings.name='Non-Color'
        bump=nodes.new('ShaderNodeNormalMap');bump.inputs['Strength'].default_value=.62
        links.new(normal.outputs['Color'],bump.inputs['Color']);links.new(bump.outputs['Normal'],p.inputs['Normal'])
    return m

# Keep the original clothing, face, hairline and finger weights.
body.data.materials[0]=surface('Charcoal jacket','body-color.jpg',.84,'body-normal.jpg')
body.data.materials[1]=surface('Face and eyes','head-color.jpg',.54,'head-normal.jpg')
body.data.materials[2]=surface('Cropped hair','hair.png',.78,cutout=True)
body.data.materials.append(surface('Worn leather gloves','gloves.jpg',.48,'body-normal.jpg'))
hand_groups={g.index for g in body.vertex_groups if 'Hand' in g.name or 'Finger' in g.name}
# The wrist also drives the jacket cuff. Select entire hand UV islands so
# the seam stays at the cuff during pronation, including the thumb patch.
glove_faces=0
for island in mesh_linked_uv_islands(body.data):
    faces=[body.data.polygons[i] for i in island if body.data.polygons[i].material_index==0]
    vertices={i for face in faces for i in face.vertices}
    if vertices and all(sum(g.weight for g in body.data.vertices[i].groups if g.group in hand_groups)>.70 for i in vertices):
        for face in faces: face.material_index=3
        glove_faces+=len(faces)
assert glove_faces==1590,glove_faces

# Source faces -Y. Rotate it to the sedan's forward +Y (glTF -Z), and place
# the pelvis on the right-hand driver's seat, below the 1.46 m roof.
pelvis=arm.matrix_world@arm.pose.bones['Bip01 Pelvis'].head
seat=Vector((.40,0,.52))
transform=Matrix.Translation(seat)@Matrix.Rotation(math.pi,4,'Z')@Matrix.Scale(.94,4)@Matrix.Translation(-pelvis)
arm.matrix_world=transform@arm.matrix_world
bpy.context.view_layer.update()

def world_pos(name):return arm.matrix_world@arm.pose.bones[name].head
def rotate_world(name,delta):
    bone=arm.pose.bones[name];m=arm.matrix_world@bone.matrix;position=m.translation.copy()
    m=delta.to_matrix().to_4x4()@m;m.translation=position
    bone.matrix=arm.matrix_world.inverted()@m;bpy.context.view_layer.update()

# A restrained forward lean keeps the hands naturally within steering reach.
from mathutils import Quaternion
rotate_world('Bip01 Spine',Quaternion(Vector((1,0,0)),-.10))

def aim(name,child,target):
    start=world_pos(name);direction=world_pos(child)-start
    rotate_world(name,direction.rotation_difference(Vector(target)-start))

def solve_chain(upper,lower,end,target,pole):
    s,e,w=map(world_pos,[upper,lower,end]);target=Vector(target);pole=Vector(pole)
    a,b=(e-s).length,(w-e).length;direction=target-s
    distance=min(direction.length,(a+b)*.999);direction.normalize()
    along=(a*a-b*b+distance*distance)/(2*distance)
    bend=pole-s; bend-=direction*bend.dot(direction);bend.normalize()
    elbow=s+direction*along+bend*math.sqrt(max(0,a*a-along*along))
    aim(upper,lower,elbow);aim(lower,end,target)

for side,sign in [('L',-1),('R',1)]:
    prefix='Bip01 '+side+' '
    solve_chain(prefix+'Thigh',prefix+'Calf',prefix+'Foot',(.40+sign*.11,.53,.13),(.40+sign*.13,.48,.48))
    # The palms sit behind the real rim; fingers curl around its tube.
    solve_chain(prefix+'UpperArm',prefix+'Forearm',prefix+'Hand',(.40337+sign*.16,.485,.8358),(.40+sign*.32,.14,.78))
    hand=arm.pose.bones[prefix+'Hand']
    wrist=world_pos(prefix+'Hand')
    middle=world_pos(prefix+'Finger2')
    rotate_world(prefix+'Hand',(middle-wrist).rotation_difference(Vector((0,.075,-.025))))
    across=(world_pos(prefix+'Finger4')-world_pos(prefix+'Finger1')).normalized()
    for finger in range(1,5):
        for suffix,angle in [('',.48),('1',.65),('2',.52)]:
            name=prefix+'Finger'+str(finger)+suffix
            if name in arm.pose.bones:rotate_world(name,Quaternion(across,angle if side=='L' else -angle))

# Bake this fitted pose into a new bind pose; retain skinning for steering IK.
bpy.context.view_layer.objects.active=body
for modifier in list(body.modifiers):
    if modifier.type=='ARMATURE':bpy.ops.object.modifier_apply(modifier=modifier.name)
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='POSE');bpy.ops.pose.armature_apply(selected=False);bpy.ops.object.mode_set(mode='OBJECT')
modifier=body.modifiers.new('Driver skeleton','ARMATURE');modifier.object=arm
bpy.context.view_layer.update()

# Keep the head and hair on one camera layer so the seat has no inside-out face.
head_faces=[p.index for p in body.data.polygons if p.material_index in (1,2)]
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);bpy.context.view_layer.objects.active=body
bpy.context.tool_settings.mesh_select_mode=(False,False,True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='DESELECT')
bm=bmesh.from_edit_mesh(body.data);bm.faces.ensure_lookup_table()
for i in head_faces:bm.faces[i].select_set(True)
bmesh.update_edit_mesh(body.data)
bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
face=next(o for o in bpy.context.selected_objects if o!=body);face.name='Driver_Head';body.name='Driver_Body'
assert len(body.data.polygons)>2000 and len(face.data.polygons)>20,'Head/body partition failed'

# Keep the complete facial hierarchy. Removing controls would orphan weights.
for obj in [body,face]:
    for poly in obj.data.polygons:poly.use_smooth=True
    obj.data.update()
bpy.context.view_layer.update()
objects=[arm,body,face]
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:obj.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.export_scene.gltf(filepath=str(output/'model.glb'),export_format='GLB',use_selection=True,export_animations=False,export_image_format='AUTO',export_yup=True,export_skins=True,export_all_influences=False)
# Blender 4.3 writes alpha-linked hair as BLEND. A cutout is stable from
# both sides of the glass and requires no transparent sorting with the cabin.
path=output/'model.glb'
data=path.read_bytes()
n=struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:20+n])
hair=next(m for m in doc['materials'] if m['name']=='Cropped hair')
hair.update(alphaMode='MASK',alphaCutoff=.43,doubleSided=True)
chunk=json.dumps(doc,separators=(',',':')).encode()
chunk+=b' '*(-len(chunk)%4)
path.write_bytes(data[:8]+struct.pack('<II',len(data)-n+len(chunk),len(chunk))+data[16:20]+chunk+data[20+n:])
bpy.ops.wm.save_as_mainfile(filepath=str(output/'driver.blend'))
report={'source':'Microsoft Rocketbox Male_Adult_07','license':'MIT','seat':[.4,.52,0], 'covered':False,'sourceFaceRemoved':False,'meshes':[], 'wristTargets':[]}
for obj in [body,face]:
    report['meshes'].append({'name':obj.name,'vertices':len(obj.data.vertices),'triangles':sum(len(p.vertices)-2 for p in obj.data.polygons)})
for side in ['L','R']:
    p=world_pos('Bip01 '+side+' Hand');report['wristTargets'].append([p.x,p.z,-p.y])
report['bones']=len(arm.data.bones)
(output/'normalization.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
