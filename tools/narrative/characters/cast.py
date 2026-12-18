"""Regenerate a game-ready passenger with Blender 4.3 from the repo root.

blender -b -t 2 --python-exit-code 1 -P tools/narrative/characters/cast.py -- /path/to/Male_Adult_03 photographer
Inputs in the source directory may either be flat or in Export and Textures.
"""
import hashlib
import json
import math
import sys
import tempfile
from pathlib import Path

import bpy, bmesh
from mathutils import Matrix

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import wardrobe
import equipment
import casting

root=here.parents[2]
out=root/'public/assets/narrative/people'
out.mkdir(exist_ok=True,parents=True)
folder,person=sys.argv[sys.argv.index('--')+1:]
folder=Path(folder)
palettes={
    'photographer':[(.275,.153,.077),(.070,.077,.081),(.48,.524,.581)],
    'fisherman':[(.56,.364,.115),(.082,.073,.061),(.425,.415,.318)],
    'teacher':[(.148,.036,.045),(.155,.115,.100),(.28,.27,.275)],
    'reluctant':[(.098,.147,.195),(.23,.237,.245),(.411,.423,.416)],
    'hitchhiker':[(.108,.121,.083),(.67,.566,.45),(.283,.304,.341)]
}


def cast(tmp):
    recipe=json.loads((root/'tools/homecoming/source.json').read_text())
    files={}
    for name,sha in recipe['inputs'].items():
        path=folder/name
        if not path.exists():
            path=folder/('Export' if name.endswith('.fbx') else 'Textures')/name
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha,name
        files[name]=path
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(files['Male_Adult_03.fbx']),use_anim=False)
    arm=bpy.data.objects['Bip01']
    body=next(o for o in bpy.data.objects if o.type=='MESH')
    for o in list(bpy.data.objects):
        if o.type=='EMPTY':
            bpy.data.objects.remove(o,do_unlink=True)
    body.name='Passenger'
    body.data.name='Mesh'
    palette=palettes[person]

    def texture(part,kind):
        return bpy.data.images.load(str(files['m004_'+part+'_'+kind+'.tga']))

    # Omit the original clip cards. The new hair is rigged geometry
    # and shares the tailoring draw, so the actor needs no alpha pass.
    bm=bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index==2],context='FACES')
    bm.to_mesh(body.data)
    bm.free()
    body.data.materials.pop(index=2)
    if person in ('teacher','reluctant','hitchhiker'):
        casting.replace_face(root,person,body)
        skin=next(n for n in body.data.materials[1].node_tree.nodes
                  if n.type=='TEX_IMAGE' and 'head-color' in n.image.name)
        wardrobe.bake(body,1,skin,tmp/'face.jpg',palette,[person],texture('head','color'))
    else:
        skin=wardrobe.textile(body,1,tmp,texture,'head')
        wardrobe.bake(body,1,skin,tmp/'face.jpg',palette,['fisherman' if person=='fisherman' else 'skin'])
    casting.shape(body,person)
    coat=wardrobe.textile(body,0,tmp,texture,'body')
    wardrobe.bake(body,0,coat,tmp/'coat.jpg',palette)
    wardrobe.details(body,palette,person)

    # Far LOD retains the same joints and UVs. No impression of a jump
    # when the hand comes up. Medium draws the two base surfaces.
    far=body.copy()
    far.data=body.data.copy()
    far.name='Far'
    far.data.name='Distant'
    bpy.context.collection.objects.link(far)
    lod=far.modifiers.new(name='Silhouette',type='DECIMATE')
    lod.ratio=.228
    bpy.context.view_layer.objects.active=far
    bpy.ops.object.modifier_move_to_index(modifier=lod.name,index=0)
    bpy.ops.object.modifier_apply(modifier=lod.name)
    arm.matrix_world=Matrix.Rotation(math.pi,4,'Z')@Matrix.Scale(.944,4)@arm.matrix_world
    equipment.attach(person)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(out/(person+'.glb')),export_format='GLB',
        export_animations=True,export_skins=True,export_all_influences=False,
        export_cameras=False,export_lights=False,export_nla_strips=True)


with tempfile.TemporaryDirectory() as folder_name:
    cast(Path(folder_name))
