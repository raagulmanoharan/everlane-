"""Author the waiting man. blender -b -t 2 -P tools/homecoming/man.py -- SOURCE DESTINATION
Files in the flat source folder are checked against the revision recorded in source.json.
All action is solved on the exported bind in passenger-performance.js in metres.
"""
import bpy, math, json, hashlib, sys
from pathlib import Path
from mathutils import Matrix,Vector
src,out=map(Path,sys.argv[sys.argv.index('--')+1:])
recipe=json.loads(Path(__file__).with_name('source.json').read_text())
for name,sha in recipe['inputs'].items():
    assert hashlib.sha256((src/name).read_bytes()).hexdigest()==sha,name
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(src/'Male_Adult_03.fbx'),use_anim=False)
arm=bpy.data.objects['Bip01']
body=next(o for o in bpy.data.objects if o.type=='MESH')
for o in list(bpy.data.objects):
    if o.type=='EMPTY':bpy.data.objects.remove(o,do_unlink=True)
body.name='West Reach · walking suit'
def textile(index,part,name,roughness):
    m=bpy.data.materials.new(name);m.use_nodes=True
    body.data.materials[index]=m
    n=m.node_tree.nodes;links=m.node_tree.links;p=n.get('Principled BSDF')
    p.inputs['Roughness'].default_value=roughness
    def tex(kind,side,alpha=False):
        node=n.new('ShaderNodeTexImage')
        image=bpy.data.images.load(str(src/('m004_'+part+'_'+kind+'.tga')))
        if kind=='normal':image.colorspace_settings.name='Non-Color'
        image.scale(side,side)
        image.filepath_raw=str(src/(part+'-'+kind+('.png' if alpha else '.jpg')))
        image.file_format='PNG' if alpha else 'JPEG';image.save(quality=93)
        node.image=image
        return node
    alpha=part=='opacity'
    mat=tex('color',512 if alpha else 1536,alpha)
    links.new(mat.outputs['Color'],p.inputs['Base Color'])
    if alpha:
        m.blend_method='CLIP';m.alpha_threshold=.38
        links.new(mat.outputs['Alpha'],p.inputs['Alpha'])
    else:
        normal=tex('normal',1024)
        node=n.new('ShaderNodeNormalMap');node.inputs['Strength'].default_value=.55
        links.new(normal.outputs['Color'],node.inputs['Color']);links.new(node.outputs['Normal'],p.inputs['Normal'])
textile(0,'body','Midsummer · saffron windowpane',.76)
textile(1,'head','Weathered skin and eyes',.59)
textile(2,'opacity','Grey hair',.88)
sys.path.insert(0,str(Path(__file__).parent))
import sunday
sunday.bake_suit(body,src)
sunday.finery(body)
# Bifocals. Closed wire rims, swept bridge and temple arms fitted in the FBX head frame.
metal=bpy.data.materials.new('Tarnished wire');metal.use_nodes=True
p=metal.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.52,.277,.078,1)
p.inputs['Metallic'].default_value=.64;p.inputs['Roughness'].default_value=.43
wire=bpy.data.curves.new('Spectacles','CURVE');wire.dimensions='3D';wire.bevel_depth=.00122;wire.bevel_resolution=1
def line(coords,closed=False):
    s=wire.splines.new('POLY');s.points.add(len(coords)-1);s.use_cyclic_u=closed
    for p,v in zip(s.points,coords):p.co=(*v,1)
for side in [-1,1]:
    line([(side*(.037+.0285*math.cos(i*math.pi/16)),-.126+.006*math.cos(i*math.pi/16),1.677+.020*math.sin(i*math.pi/16))for i in range(32)],True)
    line([(side*.064,-.12,1.685),(side*.073,-.115,1.685),(side*.08,-.009,1.68),(side*.079,.009,1.662)])
line([(-.010,-.132,1.681),(-.006,-.133,1.686),(.006,-.133,1.686),(.010,-.132,1.681)])
o=bpy.data.objects.new('Reading glasses',wire);bpy.context.collection.objects.link(o);o.data.materials.append(metal)
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
o.parent=arm;o.parent_type='BONE';o.parent_bone='Bip01 Head';bpy.context.view_layer.update();o.matrix_world=Matrix.Identity(4)
# glTF faces -Z, soles on the road. Leave animation control to the runtime.
arm.matrix_world=Matrix.Rotation(math.pi,4,'Z')@Matrix.Scale(.944,4)@arm.matrix_world
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'west-reach.glb'),export_format='GLB',export_animations=False,export_skins=True,export_all_influences=False,export_cameras=False,export_lights=False)
