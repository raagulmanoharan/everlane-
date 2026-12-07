"""Normalize pinned MIT Female_Adult_07 into a bounded umbrella hitchhiker.

Blender -b -t 1 --python tools/june/prepare-rigged.py -- SOURCE_STAGE OUTPUT_STAGE
Source files must have the verified receipt; never downloads or edits source.
"""
import bpy, math, json, hashlib, shutil, sys
from pathlib import Path
from mathutils import Vector, Quaternion, Matrix

stage,out=map(Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
receipt=json.loads((stage/'source-receipt.json').read_text())
assert receipt['license']=='MIT' and receipt['asset']=='Female_Adult_07'
for f in receipt['files']:
    data=(stage/'source'/f['path']).read_bytes()
    assert len(data)==f['bytes'] and hashlib.sha256(data).hexdigest()==f['sha256']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(stage/'source/Export/Female_Adult_07.fbx'),use_anim=False)
arm=bpy.data.objects['Bip01'];body=next(o for o in bpy.data.objects if o.type=='MESH')
for o in list(bpy.data.objects):
    if o.type=='EMPTY':bpy.data.objects.remove(o,do_unlink=True)
body.name='June_Clothed_Human';arm.name='June_Rig'

def image(name):
    im=bpy.data.images.load(str(stage/'normalized'/name));im.pack();return im
def material(name,stem,roughness,opacity=False):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
    p.inputs['Roughness'].default_value=roughness;p.inputs['Specular IOR Level'].default_value=.28
    tex=n.new('ShaderNodeTexImage');tex.image=image(stem+'-color.png' if opacity else stem+'-color.jpg')
    l.new(tex.outputs['Color'],p.inputs['Base Color'])
    if opacity:
        l.new(tex.outputs['Alpha'],p.inputs['Alpha']);m.surface_render_method='DITHERED';m.use_transparency_overlap=False
    else:
        normal=n.new('ShaderNodeTexImage');normal.image=image(stem+'-normal.png');normal.image.colorspace_settings.name='Non-Color'
        node=n.new('ShaderNodeNormalMap');node.inputs['Strength'].default_value=.65;l.new(normal.outputs['Color'],node.inputs['Color']);l.new(node.outputs['Normal'],p.inputs['Normal'])
    return m
material_indices=[p.material_index for p in body.data.polygons]
body.data.materials.clear()
for m in [material('June weathered jacket and denim','body',.82),material('June skin','head',.66),material('June hair cards','opacity',.88,True)]:body.data.materials.append(m)
for p,index in zip(body.data.polygons,material_indices):p.material_index=index

def pos(name):return arm.matrix_world@arm.pose.bones[name].head
def rotate(name,q):
    bone=arm.pose.bones[name];m=arm.matrix_world@bone.matrix;t=m.translation.copy()
    m=q.to_matrix().to_4x4()@m;m.translation=t;bone.matrix=arm.matrix_world.inverted()@m;bpy.context.view_layer.update()
def aim(name,child,target):
    p=pos(name);rotate(name,(pos(child)-p).rotation_difference(Vector(target)-p))
def chain(upper,lower,end,target,pole):
    s,e,w=map(pos,[upper,lower,end]);target=Vector(target);d=target-s;a,b=(e-s).length,(w-e).length
    length=max(.001,min(d.length,(a+b)*.997));d.normalize();along=(a*a-b*b+length*length)/(2*length)
    bend=Vector(pole)-s;bend-=d*bend.dot(d);bend.normalize()
    aim(upper,lower,s+d*along+bend*math.sqrt(max(0,a*a-along*along)));aim(lower,end,target)

# Source faces -Y, with its left hand on +X. Keep both soles planted.
chain('Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand',(.24,-.21,1.26),(.35,-.04,1.05))
chain('Bip01 R UpperArm','Bip01 R Forearm','Bip01 R Hand',(-.61,-.16,1.31),(-.40,-.02,1.20))
for side in ['L','R']:
    prefix='Bip01 '+side+' ';w=pos(prefix+'Hand')
    # Palm points forward; rotate its thumb edge upward for a readable grip.
    rotate(prefix+'Hand',(pos(prefix+'Finger2')-w).rotation_difference(Vector((0,-1,0))))
    across=(pos(prefix+'Finger0')-pos(prefix+'Finger4')).normalized();axis=(pos(prefix+'Finger2')-pos(prefix+'Hand')).normalized()
    projected=Vector((0,0,1));projected-=axis*projected.dot(axis);projected.normalize()
    roll=math.atan2(axis.dot(across.cross(projected)),across.dot(projected));rotate(prefix+'Hand',Quaternion(axis,roll))
    across=(pos(prefix+'Finger4')-pos(prefix+'Finger1')).normalized()
    # Curl four fingers, retaining a visibly raised right thumb.
    for finger in range(1,5):
        for suffix,angle in [('',.50),('1',.95),('2',.75)]:rotate(prefix+'Finger'+str(finger)+suffix,Quaternion(across,angle if side=='L' else -angle))
    if side=='R':
        aim(prefix+'Finger0',prefix+'Finger01',pos(prefix+'Finger0')+Vector((0,0,.08)))
        aim(prefix+'Finger01',prefix+'Finger02',pos(prefix+'Finger01')+Vector((0,0,.07)))

# Preserve the source bind; the fitted hand matrix defines the prop attachment.
grip_fingers={b.name:b.matrix_basis.copy() for b in arm.pose.bones if b.name.startswith('Bip01 L Finger')}
hand_fit=(arm.matrix_world@arm.pose.bones['Bip01 L Hand'].matrix).copy()
hand_rotation=hand_fit.to_quaternion()
def simple_material(name,color,roughness,metallic=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=roughness;p.inputs['Metallic'].default_value=metallic;return m
cloth=simple_material('Wet charcoal umbrella fabric',(.015,.018,.022),.80)
cloth.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=.20
metal=simple_material('Umbrella worn metal',(.10,.12,.13),.38,.65)
handle=simple_material('Umbrella rubber grip',(.020,.018,.017),.85)
umbrella=[]
# Grip aligned to the palm, canopy lifted clear of hair. 8 fabric gores with
# curved radial profiles and shallow seams; no flat cone or per-frame cloth sim.
grip=pos('Bip01 L Hand')+Vector((-.018,-.055,.005));cx,cy=grip.x,grip.y
top=2.10;radius=.62;rings=7;around=64;vertices=[(cx,cy,top)]
for j in range(1,rings+1):
    r=j/rings
    for i in range(around):
        a=2*math.pi*i/around;scallop=1-.025*math.sin(4*a)**2*r**6
        z=top-.285*r**1.65-.008*math.sin(4*a)**2*r
        vertices.append((cx+math.cos(a)*radius*r*scallop,cy+math.sin(a)*radius*r*scallop,z))
faces=[]
for i in range(around):faces.append((0,1+i,1+(i+1)%around))
for j in range(rings-1):
    for i in range(around):
        a=1+j*around+i;b=1+j*around+(i+1)%around;faces.append((a,a+around,b+around,b))
mesh=bpy.data.meshes.new('Umbrella stitched gores');mesh.from_pydata(vertices,[],faces);mesh.update();canopy=bpy.data.objects.new('June_Umbrella_Canopy',mesh);bpy.context.collection.objects.link(canopy);canopy.data.materials.append(cloth);umbrella.append(canopy)
for p in mesh.polygons:p.use_smooth=True
# Back faces use the same normals as a thin textile, exported double sided.
cloth.use_backface_culling=False
def tube(name,a,b,r,mat,sides=8):
    a,b=Vector(a),Vector(b);d=b-a;bpy.ops.mesh.primitive_cylinder_add(vertices=sides,radius=r,depth=d.length,location=(a+b)/2)
    o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(d);o.data.materials.append(mat);umbrella.append(o);return o
tube('June_Umbrella_Shaft',(cx,cy,grip.z-.15),(cx,cy,top+.025),.006,metal)
tube('June_Umbrella_Grip',(cx,cy,grip.z-.10),(cx,cy,grip.z+.045),.016,handle,12)
for i in range(8):
    a=i*math.pi/4
    for j in range(3):
        pts=[]
        for r in [j/3,(j+1)/3]:pts.append((cx+math.cos(a)*radius*r,cy+math.sin(a)*radius*r,top-.285*r**1.65-.006))
        tube('June_Umbrella_Rib',*pts,.003,metal,6)
    tube('June_Umbrella_Stretcher',(cx,cy,top-.29),(cx+math.cos(a)*.31,cy+math.sin(a)*.31,top-.10),.0028,metal,6)
# Fold actual ribs/fabric toward the shaft; keep shaft/grip rigid. The named
# Blender shape key is keyed with the rig in the Fold/Board/Seated tracks.
for o in umbrella:
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o.select_set(False)
bpy.ops.object.select_all(action='DESELECT')
for o in umbrella:o.select_set(True)
bpy.context.view_layer.objects.active=canopy;bpy.ops.object.join();canopy.name='June_Umbrella'
canopy.shape_key_add(name='Basis');closed=canopy.shape_key_add(name='Folded')
# Canopy and radial ribs fold; central metal shaft and rubber stay unchanged.
for v in closed.data:
    dx,dy=v.co.x-cx,v.co.y-cy;r=math.hypot(dx,dy)
    if r>.026 and v.co.z>top-.38:
        v.co.x=cx+dx*.072;v.co.y=cy+dy*.072;v.co.z=top-.70*min(1,r/radius)
prop_bind=arm.matrix_world@arm.data.bones['Bip01 L Hand'].matrix_local@hand_fit.inverted()
for key in canopy.data.shape_keys.key_blocks:
    for v in key.data:v.co=prop_bind@v.co
# Basis and mesh data must agree before the first action is evaluated.
for v,b in zip(canopy.data.vertices,canopy.data.shape_keys.key_blocks[0].data):v.co=b.co
g=canopy.vertex_groups.new(name='Bip01 L Hand');g.add(list(range(len(canopy.data.vertices))),1,'REPLACE')
mod=canopy.modifiers.new('Umbrella grip attachment','ARMATURE');mod.object=arm
world=canopy.matrix_world.copy();canopy.parent=arm;canopy.matrix_world=world
import importlib.util
spec=importlib.util.spec_from_file_location('june_sunglasses',Path(__file__).with_name('sunglasses.py'));module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);glasses=module.create_sunglasses(arm)
for bone in arm.pose.bones:bone.rotation_mode='QUATERNION'
motions=json.loads((stage/'motion.json').read_text())
arm_inv=arm.matrix_world.inverted();fps=24;bpy.context.scene.render.fps=fps
bones=list(arm.pose.bones);bones.sort(key=lambda b:len(b.parent_recursive))
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
def retarget(kind,t):
    motion=motions[kind];row=motion['frames'][min(len(motion['frames'])-1,round(t*motion['fps']))]
    matrices={n:arm_inv@Matrix(m) for n,m in row.items() if n in arm.pose.bones}
    length=motion['duration'];blend=smooth((t-(length-1.0))/1.0) if kind in ['idle','listen','sit'] else 0
    if blend:
        first=motion['frames'][0]
        matrices={n:m.lerp(arm_inv@Matrix(first[n]),blend) for n,m in matrices.items()}
    # Same Rocketbox human proportions, world-space pose transferred to the
    # original skin bind. Translation retains weight shifts and foot contacts.
    for b in bones:
        if b.name not in matrices:continue
        parent=matrices.get(b.parent.name) if b.parent else None
        b.matrix_basis=b.bone.matrix_local.inverted()@(b.parent.bone.matrix_local@parent.inverted() if parent is not None else Matrix.Identity(4))@matrices[b.name]
    bpy.context.view_layer.update()
def hand_upright(fold=0):
    current=(arm.matrix_world@arm.pose.bones['Bip01 L Hand'].matrix).to_quaternion()
    desired=Quaternion(Vector((1,0,0)),math.pi*fold)@hand_rotation
    rotate('Bip01 L Hand',desired@current.inverted())
def closed_pose(t=0):
    retarget('idle',t%18)
    chain('Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand',(.23,-.06,.92),(.32,.04,1.08));hand_upright(1)
def shift(delta):
    # The pelvis is the skeleton root; shift the whole body in world metres.
    b=arm.pose.bones['Bip01 Pelvis'];m=arm.matrix_world@b.matrix;m.translation+=Vector(delta);b.matrix=arm_inv@m;bpy.context.view_layer.update()
def door_handle(t,inside=False):
    angle=-1.12*max(0,min(1,t));hx,hz=(-.757,.751) if inside else (-.882,1.136);px,pz=-.835,.416
    x=px+(hx-px)*math.cos(angle)+(hz-pz)*math.sin(angle);z=pz-(hx-px)*math.sin(angle)+(hz-pz)*math.cos(angle)
    return Vector((.85-z,-1.35-x,.767 if inside else .898))
# Curated complete source cycles and source breathing preserve small weight
# shifts. Custom contact poses below are authored against the actual sedan.
specs=[('June_Idle','idle',18),('June_Hail','idle',12),('June_Acknowledge','listen',6),('June_Walk','walk',motions['walk']['duration']),('June_Fold','idle',3.2),('June_Board','enter_right',8.3),('June_Seated','sit',12)]
for name,kind,duration in specs:
    action=bpy.data.actions.new(name);arm.animation_data_create();arm.animation_data.action=action
    morph=bpy.data.actions.new(name+' fabric');canopy.data.shape_keys.animation_data_create();canopy.data.shape_keys.animation_data.action=morph
    count=round(duration*fps)
    for tick in range(count+1):
        t=tick/fps;retarget(kind,t if kind!='sit' else 0)
        fold=0
        if name in ['June_Idle','June_Hail','June_Acknowledge']:
            # Listening source lowers its grip. Preserve its shoulder motion,
            # but keep the actual canopy clear of the head at all times.
            hand=pos('Bip01 L Hand');hand.z=max(1.23,hand.z)
            chain('Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand',hand,(.34,-.02,1.06));hand_upright()
        if name=='June_Hail':
            chain('Bip01 R UpperArm','Bip01 R Forearm','Bip01 R Hand',(-.58,-.15,1.29+math.sin(t*.8)*.015),(-.38,0,1.14))
            aim('Bip01 R Hand','Bip01 R Finger2',pos('Bip01 R Hand')+Vector((0,-.1,0)))
            aim('Bip01 R Finger0','Bip01 R Finger01',pos('Bip01 R Finger0')+Vector((0,0,.08)))
        if name=='June_Walk':
            # Remove source horizontal travel; runtime follows an obstacle-free
            # path at the measured cycle speed. Vertical gait remains intact.
            first=motions['walk']['frames'][0]['Bip01 Pelvis'];last=motions['walk']['frames'][-1]['Bip01 Pelvis'];fraction=t/motions['walk']['duration']
            shift(tuple(-(first[i][3]+(last[i][3]-first[i][3])*fraction) if i<2 else 0 for i in range(3)))
            chain('Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand',(.23,-.06,.92),(.32,.04,1.08));hand_upright(1);fold=1
        if name=='June_Fold':
            closed=smooth((t-2.1)/1.1);fold=smooth((t-.65)/1.3)
            hand=Vector((.16,-.26,1.18)).lerp(Vector((.23,-.06,.92)),closed)
            chain('Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand',hand,(.34,-.02,1.06));hand_upright(closed)
            right=Vector((.14,-.31,1.54-.30*fold)).lerp(Vector((-.23,-.04,.90)),closed)
            chain('Bip01 R UpperArm','Bip01 R Forearm','Bip01 R Hand',right,(-.12,-.1,1.08))
        if name in ['June_Board','June_Seated']:
            fold=1
            # Retarget an actual side-entry/sit transition rather than lerping
            # a standing pose into a chair pose. Its hip turn, counterbalance,
            # knee bends and staggered footfalls remain source motion.
            u=smooth((t-1.8)/4.5) if name=='June_Board' else 1
            phase=max(0,min(1,(t-1.8)/4.5)) if name=='June_Board' else 1
            settle=smooth((t-5.6)/.7) if name=='June_Board' else 1
            if name=='June_Board' and t<1.8:
                closed_pose(0)
            else:
                retarget('enter_right',phase*4)
            source_hip=pos('Bip01 Pelvis').copy()
            source_feet={side:(pos('Bip01 '+side+' Foot').copy(),
                (arm.matrix_world@arm.pose.bones['Bip01 '+side+' Foot'].matrix).to_quaternion(),
                pos('Bip01 '+side+' Calf').copy()) for side in ['L','R']}
            end=Vector(tuple(motions['enter_right']['frames'][-1]['Bip01 Pelvis'][i][3] for i in range(3)))
            target_end=Vector((.05,-.96,.625))
            angle=math.atan2(target_end.y,target_end.x)-math.atan2(end.y,end.x)
            scale=math.hypot(target_end.x,target_end.y)/math.hypot(end.x,end.y)
            def warp(v):
                return Vector(((v.x*math.cos(angle)-v.y*math.sin(angle))*scale,
                    (v.x*math.sin(angle)+v.y*math.cos(angle))*scale,v.z))
            target=warp(source_hip);target.z+=(.625-end.z)*u
            # The chair source has no car roof. Bend before crossing the sill,
            # while keeping source foot contacts through analytical leg IK.
            duck=smooth((phase-.18)/.20)*(1-smooth((phase-.53)/.27))
            target.z-=.33*duck
            reach_weight=smooth(t/.55)*(1-smooth((t-1.3)/.5)) if name=='June_Board' else 0
            target.y-=.11*reach_weight
            correction=math.radians(8.5)*u
            rotate('Bip01 Pelvis',Quaternion(Vector((0,0,1)),correction))
            shift(target-pos('Bip01 Pelvis'))
            if settle:
                prior={b.name:b.matrix_basis.copy() for b in bones}
                retarget('sit',(t-6.3)%12 if name=='June_Board' else t)
                rotate('Bip01 Pelvis',Quaternion(Vector((0,0,1)),math.pi/2));shift(target_end-pos('Bip01 Pelvis'))
                for b in bones:b.matrix_basis=prior[b.name].lerp(b.matrix_basis,settle)
                bpy.context.view_layer.update()
            closing_reach=smooth((t-6.2)/.5)*(1-smooth((t-7.7)/.6)) if name=='June_Board' else 0
            closing_open=1-smooth((t-6.8)/1.1)
            shift((0,.075*closing_reach*closing_open,-.095*smooth((phase-.73)/.1)*(1-settle)))
            # Rocketbox thighs are children of Spine, not Pelvis. Re-clining
            # Spine after leg IK lifted both boots and crossed the leg poses.
            # Preserve hip sockets while rotating only the upper body.
            hip_matrices={side:arm.pose.bones['Bip01 '+side+' Thigh'].matrix.copy() for side in ['L','R']}
            yaw=math.pi/2*u
            rotate('Bip01 Spine',Quaternion(Vector((1,0,0)),.18*reach_weight-.16*closing_reach*closing_open))
            rotate('Bip01 Spine',Quaternion(Vector((0,1,0)),-.30*settle))
            rotate('Bip01 Spine1',Quaternion(Vector((math.cos(yaw),math.sin(yaw),0)),.24*duck))
            for side,m in hip_matrices.items():arm.pose.bones['Bip01 '+side+' Thigh'].matrix=m
            bpy.context.view_layer.update()
            for side,foot,knee in [('L',(.70,-.82,.43),(.42,-.83,.68)),('R',(.70,-1.08,.43),(.42,-1.09,.68))]:
                prefix='Bip01 '+side+' ';src,orientation,knee_src=source_feet[side]
                first=Vector(tuple(motions['enter_right']['frames'][0][prefix+'Foot'][i][3] for i in range(3)))
                target_foot=first+warp(src-first)
                # Enter the raised footwell only after each individual foot
                # crosses the sill; the other foot stays planted outside.
                target_foot.z+=.325*smooth((-target_foot.y-.32)/.34)
                target_foot=target_foot.lerp(Vector(foot),settle)
                pole=(first+warp(knee_src-first)).lerp(Vector(knee),settle)
                desired=(Quaternion(Vector((0,0,1)),correction)@orientation).slerp(
                    (arm.matrix_world@arm.pose.bones[prefix+'Foot'].matrix).to_quaternion(),settle)
                chain(prefix+'Thigh',prefix+'Calf',prefix+'Foot',target_foot,pole)
                current=(arm.matrix_world@arm.pose.bones[prefix+'Foot'].matrix).to_quaternion()
                rotate(prefix+'Foot',desired@current.inverted())
            if name=='June_Board' and t<1.9:
                # Ease into the handle, then follow the physical door hinge.
                handle_target=door_handle(smooth((t-.7)/1.0))
                wrist_target=handle_target+(pos('Bip01 R UpperArm')-handle_target).normalized()*.085
                hand=pos('Bip01 R Hand').lerp(wrist_target,smooth(t/.65))
                chain('Bip01 R UpperArm','Bip01 R Forearm','Bip01 R Hand',hand,(-.35,-.15,1.08))
                aim('Bip01 R Hand','Bip01 R Finger21',pos('Bip01 R Finger21').lerp(handle_target,smooth(t/.65)))
            else:
                # On the bench the free hand rests ahead of the hips, rather
                # than retaining the source chair's armrest behind the torso.
                right=pos('Bip01 R Hand').lerp(Vector((.21,-1.04,.78)),settle)
                chain('Bip01 R UpperArm','Bip01 R Forearm','Bip01 R Hand',right,(.02,-1.20,.96))
                if settle:
                    wrist=pos('Bip01 R Hand');finger=pos('Bip01 R Finger21')
                    aim('Bip01 R Hand','Bip01 R Finger21',finger.lerp(wrist+Vector((.10,0,-.025)),settle))
            left=Vector((.23,-.06,.92)).lerp(Vector((.23,-.84,.78)),u)
            if closing_reach:
                handle_target=door_handle(closing_open,True)
                wrist_target=handle_target+(pos('Bip01 L UpperArm')-handle_target).normalized()*.075
                left=left.lerp(wrist_target,closing_reach)
            chain('Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand',left,(.02,-.73,.96));hand_upright(1-u*.50)
        # Chair/walk source fingers are empty-handed. Keep the authored
        # umbrella grip instead of allowing straight fingers to pierce the lap.
        for finger,matrix in grip_fingers.items():arm.pose.bones[finger].matrix_basis=matrix
        # Brief asymmetric blinks on the existing facial rig, never a texture
        # swap or expensive face simulation. Human-scale millimetre movement.
        blink=max([max(0,1-abs(t-at)/.16) for at in [2.75,7.3,12.65,16.4]],default=0)
        for side in ['L','R']:
            for lid,dz in [('Top',-.0032),('Bottom',.0011)]:
                b=arm.pose.bones.get('Bip01 '+side+'EyeBlink'+lid)
                if b:
                    m=arm.matrix_world@b.matrix;m.translation.z+=dz*blink;b.matrix=arm_inv@m
        bpy.context.view_layer.update()
        for b in bones:
            b.keyframe_insert('rotation_quaternion',frame=tick+1,group=b.name);b.keyframe_insert('location',frame=tick+1,group=b.name)
        canopy.data.shape_keys.key_blocks['Folded'].value=fold;canopy.data.shape_keys.key_blocks['Folded'].keyframe_insert('value',frame=tick+1)
    arm.animation_data.action=None;track=arm.animation_data.nla_tracks.new();track.name=name;track.strips.new(name,1,action);track.mute=True
    canopy.data.shape_keys.animation_data.action=None;track=canopy.data.shape_keys.animation_data.nla_tracks.new();track.name=name;track.strips.new(name,1,morph);track.mute=True
# Export a valid original rest pose; runtime samples Idle before making visible.
for b in bones:b.matrix_basis=Matrix.Identity(4)
canopy.data.shape_keys.key_blocks['Folded'].value=0
bpy.context.scene.frame_set(1)
for o in [body,canopy,glasses]:
    o.data.calc_loop_triangles()
    for p in o.data.polygons:p.use_smooth=True
triangles=sum(len(o.data.loop_triangles) for o in [body,canopy,glasses]);assert triangles<12000
bpy.ops.object.select_all(action='DESELECT')
for o in [arm,body,canopy,glasses]:o.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.export_scene.gltf(filepath=str(out/'model.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_frame_step=1,export_optimize_animation_keep_anim_armature=False,export_force_sampling=True,export_skins=True,export_all_influences=False,export_cameras=False,export_lights=False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(stage/'june-rigged.blend'),compress=True)
shutil.copyfile(stage/'LICENSE.txt',out/'LICENSE.txt')
provenance={**receipt,'triangles':triangles,'sourcePreview':'Assets/Avatars/Adults/Female_Adult_07/Female_Adult_07.png','animations':json.loads((stage/'animation-receipt.json').read_text()),'modification':'Preserved original rig/skin bind and textures. Retargeted MIT umbrella waiting, listening, walking, side-entry sit and seated motion at 24 Hz; source joint timing with contact IK and root motion warping. Blender-authored folded canopy/ribs, fold/handle/duck/seat clips fitted to the original sedan. Head-rigged dark oval glasses; seated pelvis, recline, limbs and soles fitted to measured car cushions/footwell. Web-sized textures; no cloth simulation.','concept':'docs/plans/cinematic-quality/evidence/june-rain-revision/concept.png','gripWorldBlender':list(grip),'upAxisRuntime':'Y','forwardRuntime':'+Z','bodyHeightMetres':1.723,'umbrellaTopMetres':2.125}
(out/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
files={p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in out.iterdir() if p.is_file() and p.name!='manifest.json'}
assert files['model.glb']['bytes']<6*1024*1024
(out/'manifest.json').write_text(json.dumps({'schema':'everwild.asset-package/v1','name':'june','version':'5.0.0','license':'MIT','files':files},indent=2)+'\n')
print('JUNE_RIGGED',json.dumps({'triangles':triangles,'bytes':files['model.glb']['bytes'],'grip':list(grip)}))
