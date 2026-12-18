"""Fit alternate MIT face meshes to the established passenger bind."""
import hashlib
import json

import bmesh
import bpy
from mathutils import Matrix,Vector


def keep_surface(obj,index):
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=index],context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    m=obj.data.materials[index]
    obj.data.materials.clear()
    obj.data.materials.append(m)
    for f in obj.data.polygons:f.material_index=0


def facial_frame(arm):
    # Eye and mouth landmarks remain stable in the old driver bind, which
    # already contains the seated head pitch. Discard every old action.
    def bone(name):
        return arm.matrix_world@arm.data.bones['Bip01 '+name].head_local
    l,r=bone('LEye'),bone('REye')
    eyes=(l+r)*.5
    x=(l-r).normalized()
    z=(eyes-(bone('LMouthCorner')+bone('RMouthCorner'))*.5).normalized()
    y=z.cross(x).normalized()
    frame=Matrix((x,y,x.cross(y))).transposed().to_4x4()
    frame.translation=eyes
    return frame


def replace_face(root,person,body):
    teacher=person=='teacher'
    asset=root/'public/assets'/('june' if teacher else 'anonymous-driver')
    manifest=json.loads((asset/'manifest.json').read_text())
    assert hashlib.sha256((asset/'model.glb').read_bytes()).hexdigest()==manifest['files']['model.glb']['sha256']
    known=set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(asset/'model.glb'))
    donor=bpy.data.objects['June_Clothed_Human' if teacher else 'Driver_Head']
    arm=donor.parent
    arm.animation_data_clear()
    for bone in arm.pose.bones:
        bone.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
    shift=facial_frame(body.parent)@facial_frame(arm).inverted()
    keep_surface(donor,1 if teacher else 0)
    keep_surface(body,0)
    # The outside silhouette changes without moving the eye controls,
    # jaw, hands or knee contacts used by the common rig.
    donor.data.uv_layers.active.name=body.data.uv_layers.active.name
    donor.modifiers.clear()
    world=donor.matrix_world.copy()
    donor.parent=None
    donor.matrix_world=Matrix.Identity(4)
    for v in donor.data.vertices:
        p=shift@world@v.co
        if teacher:
            if p.y>.07:p.y=.07+(p.y-.07)*.32
            p.x*=1.03
        else:
            p.x*=1.125 if person=='hitchhiker' else .978
            p.z=1.685+(p.z-1.685)*(1.083 if person=='reluctant' else 1.027)
            p.y=-.093+(p.y+.093)*(1.1 if person=='hitchhiker' else 1.053)
            if person=='reluctant' and p.z<1.64:p.x*=1+.055*min(1,(1.64-p.z)/.06)
        v.co=p
    donor.data.update()
    bpy.ops.object.select_all(action='DESELECT')
    donor.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active=body
    bpy.ops.object.join()
    for obj in set(bpy.context.scene.objects)-known:
        bpy.data.objects.remove(obj,do_unlink=True)
    for action in list(bpy.data.actions):
        if not action.users:bpy.data.actions.remove(action)
    assert len(body.data.materials)==2
    body.data.materials[1].name='Skin and eyes'
    body.data.materials[1].node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.65


def shape(body,person):
    if person=='photographer':return
    base=body.data
    if person=='fisherman':
        for i in {k for f in base.polygons if f.material_index==1 for k in f.vertices}:
            v=base.vertices[i]
            p=body.matrix_world@v.co
            chin=max(0,min(1,(1.607-p.z)/.042,(-p.y-.047)/.057))
            jaw=max(0,min(1,(1.693-p.z)/.08,(-p.y-.033)/.043))
            p.z-=chin*.013
            p.y-=chin*.007
            p.x*=1+jaw*.13
            v.co=body.matrix_world.inverted()@p
    for i in {k for f in base.polygons if f.material_index==0 for k in f.vertices}:
        v=base.vertices[i]
        x,y,z=body.matrix_world@v.co
        # Leave all hand vertices and the footwear/contact points alone.
        if abs(x)>.47 or z<.2:continue
        a=max(0,min(1,(.47-abs(x))/.25))
        trunk=max(0,min(1,(z-.89)/.23,(1.55-z)/.19))
        if person=='teacher':
            x*=1-a*(.08*trunk+.025)
            y*=1-.06*trunk
        elif person=='fisherman':
            x*=1+a*.048*trunk
            y*=1+.124*trunk
        elif person=='reluctant':
            x*=1-a*.054*trunk
        elif person=='hitchhiker':
            x*=1+a*.07*trunk
            y*=1-.032*trunk
        v.co=body.matrix_world.inverted()@Vector((x,y,z))
    base.update()
