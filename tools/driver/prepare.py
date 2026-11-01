"""Fit the MIT Rocketbox Male_Adult_18 mesh to the uploaded sedan.

Run with Blender --background --python prepare.py -- SOURCE_DIR OUTPUT_DIR.
The downloaded source is never modified.
"""
import bpy, bmesh, json, math, sys
from pathlib import Path
from mathutils import Vector, Matrix

args=sys.argv[sys.argv.index('--')+1:]
source,output=map(Path,args)
output.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(source/'Export/Male_Adult_18.fbx'),use_anim=False)
arm=bpy.data.objects['Bip01']
body=next(o for o in bpy.data.objects if o.type=='MESH')
for obj in list(bpy.data.objects):
    if obj.type=='EMPTY':bpy.data.objects.remove(obj,do_unlink=True)

def cloth(name,color):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=.96
    p.inputs['Specular IOR Level'].default_value=.05
    return m

fabric=cloth('Black hoodie and trousers',(.004,.004,.004))
nodes=fabric.node_tree.nodes;links=fabric.node_tree.links;p=nodes.get('Principled BSDF')
color=nodes.new('ShaderNodeTexImage');color.image=bpy.data.images.load(str(output/'driver-cloth.jpg'))
links.new(color.outputs['Color'],p.inputs['Base Color'])
normal=nodes.new('ShaderNodeTexImage');normal.image=bpy.data.images.load(str(output/'driver-cloth-normal.png'));normal.image.colorspace_settings.name='Non-Color'
bump=nodes.new('ShaderNodeNormalMap');bump.inputs['Strength'].default_value=.48
links.new(normal.outputs['Color'],bump.inputs['Color']);links.new(bump.outputs['Normal'],p.inputs['Normal'])
covered=cloth('Opaque black gloves and full-face mask',(.003,.003,.003))

# Remove the source face, eyes, mouth and neck polygons completely. Neither
# their geometry nor their texture is included in the exported character.
bm=bmesh.new();bm.from_mesh(body.data)
bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index==1],context='FACES')
bm.to_mesh(body.data);bm.free()
body.data.materials.clear();body.data.materials.append(fabric);body.data.materials.append(covered)
hand_groups={g.index for g in body.vertex_groups if 'Hand' in g.name or 'Finger' in g.name}
for poly in body.data.polygons:
    skin=sum(sum(g.weight for g in body.data.vertices[i].groups if g.group in hand_groups) for i in poly.vertices)/len(poly.vertices)
    poly.material_index=1 if skin>.08 else 0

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

# Separate the hood for first-person camera layers. It remains in mirrors
# and exterior views, while the camera can occupy its own driver's eye.
head_groups={g.index for g in body.vertex_groups if g.name in ['Bip01 Head','Bip01 Neck']}
head_faces=[]
for poly in body.data.polygons:
    weights=sum(sum(g.weight for g in body.data.vertices[i].groups if g.group in head_groups) for i in poly.vertices)/len(poly.vertices)
    if weights>.40:head_faces.append(poly.index)
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);bpy.context.view_layer.objects.active=body
bpy.context.tool_settings.mesh_select_mode=(False,False,True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='DESELECT')
bm=bmesh.from_edit_mesh(body.data);bm.faces.ensure_lookup_table()
for i in head_faces:bm.faces[i].select_set(True)
bmesh.update_edit_mesh(body.data)
bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
hood=next(o for o in bpy.context.selected_objects if o!=body);hood.name='Driver_Hood';body.name='Driver_Body'
assert len(body.data.polygons)>2000 and len(hood.data.polygons)>20,'Head/body partition failed'

# The opaque sewn covering has no eye openings or anatomical face surface.
# It replaces the removed head inside the existing, authored raised hood.
head=world_pos('Bip01 Head')
center=head+Vector((0,.060,.034))
bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=20,location=center)
mask=bpy.context.object;mask.name='Driver_FaceCover';mask.scale=(.085,.080,.145)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
world=mask.matrix_world.copy();mask.parent=arm;mask.matrix_world=world
mask.data.materials.append(covered)
for poly in mask.data.polygons:poly.use_smooth=True
group=mask.vertex_groups.new(name='Bip01 Head');group.add(list(range(len(mask.data.vertices))),1,'REPLACE')
modifier=mask.modifiers.new('Driver skeleton','ARMATURE');modifier.object=arm

# Facial rig controls cannot reveal a face: none of its polygons survive.
bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT')
for bone in list(arm.data.edit_bones):
    if any(word in bone.name for word in ['Eye','Jaw','Lip','lip','Tongue','Mouth','Masseter','Caninus','Cheek','Nose']):arm.data.edit_bones.remove(bone)
bpy.ops.object.mode_set(mode='OBJECT')
for obj in [body,hood,mask]:
    for poly in obj.data.polygons:poly.use_smooth=True
    obj.data.update()
bpy.context.view_layer.update()

objects=[arm,body,hood,mask]
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:obj.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.export_scene.gltf(filepath=str(output/'model.glb'),export_format='GLB',use_selection=True,export_animations=False,export_image_format='AUTO',export_yup=True,export_skins=True,export_all_influences=False)
bpy.ops.wm.save_as_mainfile(filepath=str(output/'driver.blend'))
report={'source':'Microsoft Rocketbox Male_Adult_18','license':'MIT','seat':[.4,.52,0], 'covered':True,'sourceFaceRemoved':True,'meshes':[], 'wristTargets':[]}
for obj in [body,hood,mask]:
    report['meshes'].append({'name':obj.name,'vertices':len(obj.data.vertices),'triangles':sum(len(p.vertices)-2 for p in obj.data.polygons)})
for side in ['L','R']:
    p=world_pos('Bip01 '+side+' Hand');report['wristTargets'].append([p.x,p.z,-p.y])
report['bones']=len(arm.data.bones)
(output/'normalization.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
