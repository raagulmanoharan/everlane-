"""blender -b -t 3 --factory-startup --python-exit-code 1 -P tools/site_design/build.py"""
from pathlib import Path
import gzip
import importlib
import json
import math
import struct
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit

FAMILIES = {
    'works': 'keeper_pier north_observatory last_mile_overlook reservoir_steps relay_garden echo_underpass',
    'community': 'blue_hour_lido departure_court hollow_grove orchard_screen sad_hill winter_conservatory',
    'roads': 'high-pass west-reach dunwich sound crescent crosstown',
    'reach': 'cinema house photograph recruitment meridian tourism fenwick',
}
ROOT = HERE.parents[1]
TEMP = ROOT / 'artifacts/sites'
OUT = ROOT / 'public/assets/site-design'
DOC = ROOT / 'docs/art-direction/site-design'
only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
late = 'after-hours' in only
if late:
    only.remove('after-hours')
    FAMILIES = {
        'promenade': 'blue_hour_lido departure_court orchard_screen echo_underpass',
        'harbours': 'keeper_pier reservoir_steps north_observatory relay_garden',
        'uplands': 'hollow_grove last_mile_overlook winter_conservatory sad_hill',
    }
    OUT = ROOT/'public/assets/after-hours'
    DOC = ROOT/'docs/art-direction/after-hours'
    TEMP = TEMP/'after-hours'
for path in (TEMP, OUT, DOC):
    path.mkdir(exist_ok=True, parents=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system='METRIC'
bpy.context.scene.render.fps=24
paint=bpy.data.materials.new('Paint and alloy')
paint.use_nodes=True
nodes=paint.node_tree.nodes
link=paint.node_tree.links.new
bsdf=nodes.get('Principled BSDF')
color=nodes.new('ShaderNodeVertexColor')
color.layer_name='Finish'
color.location=(-540,320)
link(color.outputs[0],bsdf.inputs['Base Color'])
uv=nodes.new('ShaderNodeUVMap')
uv.uv_map='Metal_Roughness'
uv.location=(-850,-70)
sep=nodes.new('ShaderNodeSeparateXYZ')
sep.location=(-620,-70)
sub=nodes.new('ShaderNodeMath')
sub.location=(-390,-140)
sub.operation='SUBTRACT'
sub.inputs[0].default_value=1
link(uv.outputs[0],sep.inputs[0])
link(sep.outputs[0],bsdf.inputs['Metallic'])
link(sep.outputs[1],sub.inputs[1])
link(sub.outputs[0],bsdf.inputs['Roughness'])
if late:
    # The top 5% of the metal channel carries the lamp mask in both renderers.
    lit=nodes.new('ShaderNodeMath')
    lit.operation='GREATER_THAN'
    lit.inputs[1].default_value=.95
    link(sep.outputs[0],lit.inputs[0])
    intensity=nodes.new('ShaderNodeMath')
    intensity.operation='MULTIPLY'
    intensity.inputs[1].default_value=1.5
    link(lit.outputs[0],intensity.inputs[0])
    link(intensity.outputs[0],bsdf.inputs['Emission Strength'])
    link(color.outputs[0],bsdf.inputs['Emission Color'])
    metal=nodes.new('ShaderNodeMath')
    metal.operation='SUBTRACT'
    metal.use_clamp=True
    link(sep.outputs[0],metal.inputs[0])
    link(lit.outputs[0],metal.inputs[1])
    link(metal.outputs[0],bsdf.inputs['Metallic'])
stats={}
bounds={}
for row,(family,ids) in enumerate(FAMILIES.items()):
    for col,name in enumerate(ids.split()):
        if only and name not in only and family not in only:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        module=importlib.import_module(family)
        getattr(module,name.replace('-','_'))()
        if late:
            bounds[name]=module.BOUNDS.get(name,[])
        obj=kit.finish(name)
        assert all(math.isfinite(v) for p in obj.data.vertices for v in p.co)
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        file=TEMP/(name+'.glb')
        bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,
            export_materials='NONE', export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,
            export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
        raw=file.read_bytes()
        doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
        assert len(doc['meshes'])==len(doc['meshes'][0]['primitives'])==1
        primitive=doc['meshes'][0]['primitives'][0]
        attrs=primitive['attributes']
        assert set(attrs)>={'POSITION','NORMAL','COLOR_0','TEXCOORD_0'}, attrs
        packed=gzip.compress(raw,compresslevel=9,mtime=0)
        (OUT/(name+'.glb.gz')).write_bytes(packed)
        stats[name]=dict(triangles=doc['accessors'][primitive['indices']]['count']//3,
                         vertices=doc['accessors'][attrs['POSITION']]['count'],bytes=len(packed))
        print(name,stats[name],flush=True)
        # Space out the editable sources only. The exported objects stay
        # relative to their original site datums, in metres.
        obj.data.materials.append(paint)
        obj.location=Vector(((col-1.5)*320,(1-row)*330,0)) if late else Vector(((col-3)*240,(row-1)*240,0))
if not only:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.object.select_all(action='SELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.region_3d.view_distance=880
            area.spaces.active.clip_end=6000
    if late:
        # Volumes stay available to Jolt even when a model has not arrived yet.
        js = '// Generated by tools/site_design/build.py -- after-hours. Local centre and full extents in metres.\n'
        js += 'export const AFTER_HOURS = {\n'
        for name,boxes in bounds.items():
            js += f'  {name}: {json.dumps(boxes)},\n'
        (ROOT/'src/after-hours-bounds.js').write_text(js+'};\n')
    source='After-Hours.blend' if late else 'Mere-County.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(DOC/source),compress=True)
    (DOC/'measurements.json').write_text(json.dumps(stats,indent=2)+'\n')
