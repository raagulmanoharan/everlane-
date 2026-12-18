"""Editable, fitted Blender performance with the actual moving sedan door.

Run via rehearse.mjs. A grey material override keeps this rig test small.
The test views are not gameplay frames and the camera never affects the game.
"""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

opts=sys.argv[sys.argv.index('--')+1:]
packet=json.loads(Path(opts[0]).read_text())
here=Path(__file__).resolve().parent
folder=Path(opts[opts.index('--output')+1]) if '--output' in opts else here
folder=folder.resolve()
folder.mkdir(parents=True,exist_ok=True)
person=packet['person']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(packet['file']).resolve()))
scene=bpy.context.scene
scene.render.fps=packet['fps']
scene.frame_end=len(packet['frames'])
arm=next(o for o in scene.objects if o.type=='ARMATURE')
for o in list(scene.objects):
    if o.animation_data:o.animation_data_clear()
    if o.name in ('Strap','Far','ReflexMedium','CaseMedium'):bpy.data.objects.remove(o,do_unlink=True)
coords=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=coords.inverted()


def matrix(array):
    return coords@Matrix([array[4*i:4*i+4] for i in range(4)]).transposed()@inverse


def xyz(points):
    return [(x,-z,y) for x,y,z in points]


def grey(name,base):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bsdf=m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(*base,1)
    bsdf.inputs['Roughness'].default_value=.8
    return m


def obj(name,pts,tris,mat):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],tris)
    mesh.materials.append(mat)
    item=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(item)
    return item


def triangles(indices):
    return list(zip(*[iter(indices)]*3))


hinge=Vector((-.867,.806,.72))
trim=grey('Charcoal interior',(.045,.050,.056))
belt=grey('Webbing',(.013,.014,.016))
leather=grey('Leather',(.105,.049,.019))
fixed=[]
swing=[]
for i,data in enumerate(packet['carParts']):
    triangles_in=triangles(data['index'])
    a,b=(70,74) if i else (11026,12209)
    pts=xyz(data['vertices'])
    panel='Pane' if i else 'Door'
    body='Glazing' if i else 'Sedan'
    moving=obj(panel,[Vector(v)-hinge for v in pts],triangles_in[a:b],trim)
    moving.location=hinge
    parked=obj(body,pts,triangles_in[:a]+triangles_in[b:],trim)
    moving.hide_render=parked.hide_render=bool(i)
    fixed.append(parked)
    swing.append(moving)

# Input is a sequence of exact matrix deltas from the common skin bind.
# Re-express them in parent-local Blender pose bases before keying. Keeping
# these as joint actions preserves editable shoulders, wrists and fingers.
arm_inverse=arm.matrix_world.inverted()
nodes=[arm.pose.bones[n] for n in packet['bones']]
binds=[arm.matrix_world@b.bone.matrix_local for b in nodes]
ribbons={}
previous=''
markers={}
last_quat={}
for f,sample in enumerate(packet['frames'],1):
    act=sample['act']
    if act!=previous:
        scene.timeline_markers.new(act,frame=f)
        previous=act
    markers.setdefault(act,[]).append(f)
    targets={b.name:arm_inverse@matrix(m)@rest for b,m,rest in zip(nodes,sample['transforms'],binds)}
    for bone in nodes:
        rest=bone.bone
        kwargs={}
        if bone.parent:
            parent=bone.parent.name
            kwargs={'parent_matrix':targets[parent],'parent_matrix_local':bone.parent.bone.matrix_local}
        basis=rest.convert_local_to_pose(targets[bone.name],rest.matrix_local,invert=True,**kwargs)
        loc,rot,scale=basis.decompose()
        if bone.name in last_quat:rot.make_compatible(last_quat[bone.name])
        last_quat[bone.name]=rot
        bone.location=loc
        bone.rotation_mode='QUATERNION'
        bone.rotation_quaternion=rot
        for key in ['location','rotation_quaternion']:
            bone.keyframe_insert(data_path=key,frame=f,group=bone.name)
    for name,m in sample['objects'].items():
        o=bpy.data.objects[name]
        o.rotation_mode='QUATERNION'
        o.matrix_world=matrix(m)
        o.keyframe_insert(data_path='location',frame=f)
        o.keyframe_insert(data_path='rotation_quaternion',frame=f)
    for door in swing:
        door.rotation_euler.z=-sample['angle']
        door.keyframe_insert(data_path='rotation_euler',index=2,frame=f)
    for label,mat in [('ribbon',leather),('belt',belt)]:
        if not sample[label]:continue
        if label not in ribbons:
            item=obj(label,xyz(sample[label]),triangles(packet[label]),mat)
            item.shape_key_add(name='Rest')
            item.hide_render=item.hide_viewport=True
            for key in ('hide_render','hide_viewport'):item.keyframe_insert(data_path=key,frame=1)
            ribbons[label]=item
        item=ribbons[label]
        item.hide_render=item.hide_viewport=False
        for key in ('hide_render','hide_viewport'):
            item.keyframe_insert(data_path=key,frame=f)
            item.hide_render=item.hide_viewport=True
            item.keyframe_insert(data_path=key,frame=f+1)
            item.hide_render=item.hide_viewport=False
        shape=item.shape_key_add(name='Contact '+str(f),from_mix=False)
        for v,p in zip(shape.data,xyz(sample[label])):v.co=p
        for frame,value in [(f-1,0),(f,1),(f+1,0)]:
            shape.value=value
            shape.keyframe_insert(data_path='value',frame=frame)
arm.animation_data.action.name=person+' | approach, entry, conversation and exit'
print('Blender action',len(nodes),'bones',scene.frame_end,'frames',markers.keys(),flush=True)
scene.frame_set(markers['window'][3])
bpy.context.view_layer.update()
print('Cabin fit',[(b.name,tuple(round(x,3) for x in arm.matrix_world@b.head)) for b in nodes if b.name.endswith(('Head','Hand','Foot','Calf'))])


def tree(o):
    return BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[f.vertices[:] for f in o.data.polygons])


if '--check' in opts:
    grouped={}
    actors={}
    static={o.name:tree(o) for o in fixed}
    for f in range(1,scene.frame_end+1):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        stage={**static,**{o.name:tree(o) for o in swing}}
        for name in ('Reflex','Case'):
            item=bpy.data.objects.get(name)
            if item is None:continue
            surface=tree(item)
            for key,car in stage.items():
                if car.overlap(surface):grouped.setdefault(name+' / '+key,[]).append(round(packet['frames'][f-1]['t'],2))
        if '--body' in opts:
            # Report actual intersections outside the permitted soft seat
            # volume by the highest-weight joint on each triangle.
            graph=bpy.context.evaluated_depsgraph_get()
            for part in ('Passenger','Details'):
                actor=bpy.data.objects[part].evaluated_get(graph)
                surface=tree(actor)
                for key,car in stage.items():
                    hits=car.overlap(surface)
                    for panel,j in hits:
                        if key=='Sedan' and (7447<=panel<7655 or 7066<=panel<7306):continue
                        face=actor.data.polygons[j]
                        groups={}
                        for i in face.vertices:
                            for group in actor.data.vertices[i].groups:
                                groups[group.group]=groups.get(group.group,0)+group.weight
                        bone=actor.vertex_groups[max(groups,key=groups.get)].name
                        event=part+' '+bone+' / '+key
                        when=packet['frames'][f-1]
                        value=(when['phase'],round(when['t'],3),panel)
                        record=actors.setdefault(event,[value,value])
                        record[1]=value
    if '--body' in opts:print('Non-seat crossings, first and last:',actors,flush=True)
    print('Surface crossings, props against original car:',grouped,flush=True)
    if grouped or actors:
        raise RuntimeError('The passenger intersects the car outside the seat. See crossing report.')
scene.render.engine='CYCLES'
scene.cycles.samples=7 if person=='photographer' else 5
scene.cycles.use_denoising=False
scene.render.resolution_x=810
scene.render.resolution_y=570
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Overcast')
scene.world.color=(.36,.42,.48)
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=91


def aim(point):
    bpy.context.object.rotation_euler=(Vector(point)-bpy.context.object.location).to_track_quat('-Z','Y').to_euler()


for place,direction,watts in [((-2.5,.1,2.2),(-.4,0,.92),101),((.45,.37,1.23),(-.44,0,1.09),6)]:
    bpy.ops.object.light_add(type='AREA',location=place)
    bpy.context.object.data.energy=watts
    bpy.context.object.data.size=1.1
    aim(direction)
bpy.ops.object.camera_add()
scene.camera=bpy.context.object
scene.camera.data.clip_start=.008
views=[
    ('request','ask',.38,(.37,.03,1.19),(-1.34,-.54,1.155),46),
    ('enter','entry',.53,(-2.42,-1.03,1.79),(-.94,.01,.79),37),
    ('profile','window',.50,(.35,-.03,1.15),(-.45,.09,1.03),33),
    ('hands','window',.40,(-.20,.25,1.24),(-.41,.294,.754),45),
    ('face','question',.53,(.255,.28,1.15),(-.42,.031,1.17),58)]
for key,act,fraction,eye,goal,lens in views:
    if act not in markers:continue
    scene.frame_set(markers[act][round(fraction*(len(markers[act])-1))])
    scene.camera.location=eye
    scene.camera.data.lens=lens
    aim(goal)
    if '--render' in opts or '--'+key in opts:
        scene.render.filepath=str(folder/(person+'-'+key+'.jpg'))
        bpy.ops.render.render(write_still=True)
if '--save' in opts:
    # Keep each action visible when scrubbing the editable project. Only
    # the local rehearsal has these cameras. None are in the game GLB.
    shots={}
    inspection=[('roadside','hail',.52,(-1.75,-3.96,1.30),(-2.05,.08,.93),40),*views]
    for name,_,_,eye,goal,lens in inspection:
        camera=scene.camera.copy()
        camera.name='Study | '+name
        camera.data=camera.data.copy()
        bpy.context.collection.objects.link(camera)
        camera.location=eye
        camera.rotation_euler=(Vector(goal)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.lens=lens
        shots[name]=camera
    bpy.data.objects.remove(scene.camera,do_unlink=True)
    for act,view in [('wait','roadside'),('hail','roadside'),('walk','roadside'),
                     ('ask','request'),('entry','enter'),('buckle','profile'),
                     ('window','hands'),('laugh','profile'),('question','face'),
                     ('unbuckle','profile'),('exit','enter')]:
        if act in markers:scene.timeline_markers[act].camera=shots[view]
    for pane in [swing[1],fixed[1]]:pane.hide_viewport=True
    scene.camera=shots['profile']
    scene.frame_set(markers['laugh'][1])
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type!='VIEW_3D':continue
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.type='MATERIAL'
    bpy.context.view_layer.objects.active=arm
    arm.select_set(True)
    scene.render.filepath='//review/'
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/(person+'.blend')),compress=True)
