"""Model and render the complete controller in Blender Cycles, with no downloads.
blender -b -t 4 --python tools/render-controller-console.py -- --width 1600 --samples 128
Use --mode tilt --width 1024 --samples 48 for a material/layout proof.
"""
import argparse, bpy, math, json, pathlib, sys, hashlib, random
from mathutils import Vector

args=argparse.ArgumentParser()
args.add_argument('--width',type=int,default=1600)
args.add_argument('--samples',type=int,default=128)
args.add_argument('--mode',choices=['tilt','touch','all'],default='all')
opt=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/source/controller-console';OUT=ROOT/'artifacts/controller-console'
OUT.mkdir(parents=True,exist_ok=True)
design=json.loads((SOURCE/'design.json').read_text());W,H=design['width'],design['height']
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU'
scene.cycles.samples=opt.samples;scene.cycles.use_denoising=False
scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.008
scene.cycles.seed=491;scene.cycles.max_bounces=6
scene.render.resolution_x=opt.width;scene.render.resolution_y=round(opt.width*H/W)
scene.render.resolution_percentage=100;scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX';scene.view_settings.exposure=0
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.35,.38,.32,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.06
rubber_image=bpy.data.images.load(str(SOURCE/'rubber-albedo.png'))
rubber_image.colorspace_settings.name='sRGB'

def surface(name,color,rough=.52,metal=0,wear_color=(.115,.087,.052),wear_strength=.45):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    n,l=mat.node_tree.nodes,mat.node_tree.links;bs=n.get('Principled BSDF')
    bs.inputs['Metallic'].default_value=metal;bs.inputs['IOR'].default_value=1.46
    bs.inputs['Specular IOR Level'].default_value=.28 if metal==0 else .4
    pos=n.new('ShaderNodeNewGeometry').outputs['Position']
    def noise(scale,detail=2):
        node=n.new('ShaderNodeTexNoise');node.inputs['Scale'].default_value=scale;node.inputs['Detail'].default_value=detail
        l.new(pos,node.inputs['Vector']);return node.outputs['Fac']
    def mathnode(op,a,b):
        node=n.new('ShaderNodeMath');node.operation=op
        for value,socket in [(a,node.inputs[0]),(b,node.inputs[1])]:
            if isinstance(value,(float,int)):socket.default_value=value
            else:l.new(value,socket)
        return node.outputs[0]
    def mix(a,b,f):
        node=n.new('ShaderNodeMixRGB');node.blend_type='MIX'
        for value,socket in [(a,node.inputs[1]),(b,node.inputs[2])]:
            if isinstance(value,tuple):socket.default_value=(*value,1)
            else:l.new(value,socket)
        l.new(f,node.inputs[0]);return node.outputs[0]
    broad=noise(70,4);fine=noise(3400,3)
    attr=n.new('ShaderNodeAttribute');attr.attribute_name='wear'
    worn=mathnode('MULTIPLY',attr.outputs['Fac'],mathnode('MULTIPLY',noise(1900,2),wear_strength))
    base=mix(tuple(c*.72 for c in color),tuple(c*1.18 for c in color),broad)
    texture_height=None
    if name not in ['Worn ivory printing','Dark rubber seam','Aged fastener steel']:
        mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(8,8,8);l.new(pos,mapping.inputs[0])
        offset=n.new('ShaderNodeVectorMath');offset.operation='ADD';offset.inputs[1].default_value=(.98,.5,0);l.new(mapping.outputs[0],offset.inputs[0])
        tex=n.new('ShaderNodeTexImage');tex.image=rubber_image;tex.extension='REPEAT';l.new(offset.outputs[0],tex.inputs['Vector'])
        tint=n.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1;tint.inputs[2].default_value=(*(c/.04 for c in color),1);l.new(tex.outputs['Color'],tint.inputs[1])
        constant=n.new('ShaderNodeValue');constant.outputs[0].default_value=.85
        base=mix(base,tint.outputs[0],constant.outputs[0])
        bw=n.new('ShaderNodeRGBToBW');l.new(tex.outputs['Color'],bw.inputs[0]);texture_height=bw.outputs[0]
    base=mix(base,wear_color,worn)
    # Sparse, anisotropic hairline marks, separate from broad wear and fine pores.
    vec=n.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.inputs[1].default_value=(260,14500,90);l.new(pos,vec.inputs[0])
    lines=n.new('ShaderNodeTexNoise');lines.inputs['Scale'].default_value=1;lines.inputs['Detail'].default_value=2;l.new(vec.outputs[0],lines.inputs['Vector'])
    scratch=mathnode('MULTIPLY',mathnode('GREATER_THAN',lines.outputs['Fac'],.73),mathnode('MULTIPLY',broad,.18))
    l.new(mix(base,(.2,.19,.15),scratch),bs.inputs['Base Color'])
    l.new(mathnode('ADD',rough-.075,mathnode('MULTIPLY',broad,.15)),bs.inputs['Roughness'])
    pores=n.new('ShaderNodeTexVoronoi');pores.feature='DISTANCE_TO_EDGE';pores.inputs['Scale'].default_value=2200;l.new(pos,pores.inputs['Vector'])
    grain=mathnode('ADD',mathnode('MULTIPLY',fine,.65),mathnode('MULTIPLY',pores.outputs['Distance'],.35))
    if texture_height:grain=mathnode('ADD',mathnode('MULTIPLY',grain,.04),mathnode('MULTIPLY',texture_height,.65))
    bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.4;bump.inputs['Distance'].default_value=.0005 if texture_height else .000045
    l.new(grain,bump.inputs['Height']);l.new(bump.outputs['Normal'],bs.inputs['Normal'])
    return mat

rubber=surface('Charcoal vulcanized rubber',(.026,.030,.026),.50,wear_strength=.38)
brake_mat=surface('Tobacco-grey rubber',(.037,.030,.024),.52,wear_strength=.40)
drive_mat=surface('Faded olive rubber',(.032,.039,.024),.49,wear_strength=.40)
frame=surface('Worn painted bakelite housing',(.014,.018,.014),.48,.12,wear_strength=.85)
gasket=surface('Dark rubber seam',(.003,.004,.003),.86,wear_strength=.08)
steel=surface('Aged fastener steel',(.15,.135,.098),.41,.78,wear_strength=.18)
ink=surface('Worn ivory printing',(.56,.50,.37),.68,wear_strength=.02)
horn_lens=surface('Smoked amber backlit diffuser',(.030,.012,.003),.30,wear_strength=.2)
horn_shader=horn_lens.node_tree.nodes.get('Principled BSDF')
horn_shader.inputs['Emission Color'].default_value=(1,.20,.012,1)
horn_shader.inputs['Emission Strength'].default_value=.08
horn_ink=ink.copy();horn_ink.name='Warm illuminated horn legend'
horn_shader=horn_ink.node_tree.nodes.get('Principled BSDF')
horn_shader.inputs['Emission Color'].default_value=(1,.48,.07,1)
horn_shader.inputs['Emission Strength'].default_value=1.5
led=bpy.data.materials.new('Amber LED indicator');led.use_nodes=True
led_shader=led.node_tree.nodes.get('Principled BSDF')
led_shader.inputs['Base Color'].default_value=(.6,.18,.008,1)
led_shader.inputs['Roughness'].default_value=.25
led_shader.inputs['Emission Color'].default_value=(1,.38,.015,1)
led_shader.inputs['Emission Strength'].default_value=3

objects=[]
def outline(w,h,r,segments=16):
    r=min(r,w/2-.00001,h/2-.00001);points=[]
    for x,y,start in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(segments+1):
            t=math.radians(start+90*i/segments);points.append((x+r*math.cos(t),y+r*math.sin(t)))
    return points

def shell(name,w,h,r,profile,x,y,mat):
    vertices=[];wear=[];faces=[];N=68
    for inset,z,amount in profile:
        for px,py in outline(w-2*inset,h-2*inset,max(.00005,r-inset)):
            vertices.append((px+x,py+y,z));wear.append(amount)
    for ring in range(len(profile)-1):
        for i in range(N):
            j=(i+1)%N;a=ring*N;b=(ring+1)*N;faces.append((a+i,a+j,b+j,b+i))
    center=len(vertices);vertices.append((x,y,profile[-1][1]+.00006));wear.append(.025)
    a=(len(profile)-1)*N
    for i in range(N):faces.append((a+i,a+(i+1)%N,center))
    faces.append(tuple(reversed(range(N))))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update()
    attr=mesh.attributes.new('wear','FLOAT','POINT')
    for item,value in zip(attr.data,wear):item.value=value
    obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj);obj.data.materials.append(mat)
    for f in mesh.polygons:f.use_smooth=True
    objects.append(obj);return obj

def slab(name,w,h,r,z,depth,x,y,mat):
    bevel=min(.00035,depth*.4)
    return shell(name,w,h,r,[(0,z-depth,1),(0,z-bevel,.8),(bevel,z,.5),(bevel*2,z,.05)],x,y,mat)

def screw(x,y):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.00225,depth=.0010,location=(x,y,.0041))
    obj=bpy.context.object;obj.name='Recessed slotted screw'
    bevel=obj.modifiers.new('Rolled screw edge','BEVEL');bevel.width=.00027;bevel.segments=4;bpy.ops.object.modifier_apply(modifier=bevel.name)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,.00465));cut=bpy.context.object
    cut.dimensions=(.0046,.0005,.0011);cut.rotation_euler.z=.45;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bpy.context.view_layer.objects.active=obj;mod=obj.modifiers.new('Actual screwdriver slot','BOOLEAN');mod.object=cut;mod.operation='DIFFERENCE';bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cut,do_unlink=True)
    obj.data.materials.append(steel);objects.append(obj)
    for face in obj.data.polygons:face.use_smooth=True
    bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=8,major_radius=.00255,minor_radius=.00016,location=(x,y,.0039))
    obj=bpy.context.object;obj.name='Fastener recess';obj.data.materials.append(gasket);objects.append(obj)

font=bpy.data.fonts.load(str(SOURCE/'DejaVuSansCondensed-Bold.ttf'))
def print_label(word,x,y,size,target,material=ink):
    data=bpy.data.curves.new('Printed '+word,'FONT');data.body=word;data.font=font;data.align_x='CENTER';data.align_y='CENTER';data.size=size;data.space_character=1.1;data.resolution_u=12
    obj=bpy.data.objects.new('Printed '+word,data);scene.collection.objects.link(obj);obj.location=(x,y,.012)
    obj.data.materials.append(material);bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj;bpy.ops.object.convert(target='MESH')
    obj=bpy.context.object
    subdiv=obj.modifiers.new('Conform small printed strokes','SUBSURF');subdiv.subdivision_type='SIMPLE';subdiv.levels=1;bpy.ops.object.modifier_apply(modifier=subdiv.name)
    wrap=obj.modifiers.new('Ink follows curved rubber','SHRINKWRAP');wrap.target=target;wrap.wrap_method='NEAREST_SURFACEPOINT';wrap.offset=.00006
    bpy.ops.object.modifier_apply(modifier=wrap.name);objects.append(obj)

def pad(name,bounds):
    u,v,uw,vh=bounds;w,h=uw*W,vh*H;x=(u+uw/2-.5)*W;y=(.5-v-vh/2)*H
    mat=drive_mat if name=='gas' else brake_mat if name=='brake' else horn_lens if name=='horn' else rubber
    r=min(.008,h*.30)
    slab(name+' seam',w+.0016,h+.0016,r+.0008,.0053,.0017,x,y,gasket)
    profile=[(0,.0048,.45),(0,.0068,.8),(.00035,.0081,1),(.0011,.0093,.8),(.0024,.0100,.5),(.004,.0103,.16)]
    # Broad flat thumb face; the cross-section models the rolled shoulder.
    profile.append((min(h*.28,.006),.01035,.07))
    obj=shell(name+' sculpted thumb pad',w,h,r,profile,x,y,mat)
    label={'gas':'DRIVE','brake':'BRAKE','reverse':'REVERSE','horn':'HORN','left':'‹','right':'›','settings':'SETTINGS'}[name]
    textsize=.0155 if name in ['gas','brake'] and vh>.3 else .0105
    if name=='reverse':textsize=.012 if vh>.3 else .0085
    if name in ['left','right']:textsize=.023
    if name=='settings':
        print_label(label,x-.006,y+.001,.0095,obj)
        print_label('⚙',x+w*.33,y+.001,.012,obj)
    else:
        print_label(label,x+(.004 if name=='horn' else 0),y+.001,textsize,obj,horn_ink if name=='horn' else ink)
    if name=='horn':
        slab('Recessed indicator socket',.009,.0034,.0015,.01065,.0003,x-w*.34,y+.001,gasket)
        slab('Amber LED lens',.0068,.0018,.0008,.0108,.0002,x-w*.34,y+.001,led)
    # Fine grip lines tucked against the lower edge, clear of the thumb/label.
    for i in range(1 if name=='horn' else 2 if h<.03 else 4):
        gy=y-h/2+.0045+i*.00095
        slab(name+' fine grip groove',w-.015,.00040,.00019,.01048,.00014,x,gy,gasket)

def area(name,location,power,size,color):
    light=bpy.data.lights.new(name,'AREA');light.energy=power;light.shape='DISK';light.size=size;light.color=color
    obj=bpy.data.objects.new(name,light);scene.collection.objects.link(obj);obj.location=location;obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()

area('Large overcast window',(-.12,.16,.23),.7,.22,(.89,.94,1))
area('Warm cabin bounce',(.10,-.08,.18),.09,.20,(1,.87,.68))
area('Soft edge reflection',(-.03,-.16,.10),.04,.12,(.87,.91,.8))
data=bpy.data.cameras.new('Aligned orthographic camera');camera=bpy.data.objects.new('Aligned orthographic camera',data);scene.collection.objects.link(camera)
camera.location=(0,0,.6);camera.rotation_euler=(0,0,0);data.type='ORTHO';data.ortho_scale=W;scene.camera=camera

for mode in ['tilt','touch'] if opt.mode=='all' else [opt.mode]:
    for obj in objects:bpy.data.objects.remove(obj,do_unlink=True)
    objects=[]
    shell('Continuous molded controller housing',W,H,.009,[(0,-.003,.6),(0,.002,.9),(.0007,.0038,1),(.0018,.004,.6),(.003,.004,.1)],0,0,frame)
    for x in [-W/2+.0035,W/2-.0035]:
        for y in [-H/2+.0035,H/2-.0035]:screw(x,y)
    for name,bounds in design[mode].items():pad(name,bounds)
    scene['design']='Original controller console, derived from ImageGen reference; static phone artwork.'
    scene['mode']=mode
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/f'{mode}.blend'),compress=True)
    image_path=OUT/f'{mode}.png';scene.render.filepath=str(image_path)
    bpy.ops.render.render(write_still=True)
    triangles=sum(len(p.vertices)-2 for obj in objects if obj.type=='MESH' for p in obj.data.polygons)
    report={'mode':mode,'engine':'CYCLES','device':'CPU','samples':opt.samples,'resolution':[scene.render.resolution_x,scene.render.resolution_y],'triangles':triangles,'objects':len(objects),'packedBlend':f'{mode}.blend','imageSha256':hashlib.sha256(image_path.read_bytes()).hexdigest()}
    (SOURCE/f'{mode}-render.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report),flush=True)
