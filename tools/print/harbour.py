"""Lantern Wharf, shot 8. Run from the meridian-drive root in Blender 4.3.2.
blender -b -t 1 --python-exit-code 1 -P tools/print/harbour.py --
Use -- road keeper boat coast to regenerate individual passes. DRAFT=1 for proofs.
The sibling Elsewhere/assets contains the uncompressed supplied car and road textures.
With the checkout alone, run node tools/patrol/unpack.mjs first for the same GLB.
Node and the game's installed Three.js dependencies export the Keeper ferry.
A full run also calls the Python 3 compositor, requiring NumPy, Pillow and SciPy.

The camera follows artifacts/patrol/final/ferry.png. The ImageGen studies in
docs/art-direction/night-patrol and Elsewhere/notes guide the lighting only.
The foreground and Keeper are static Cycles plates. Each ferry pose is rendered in 3D.
The masts, rail, island and distant headlands are staged for this camera.

"""
import bpy, os, sys, random, subprocess, gzip, json, shutil
import numpy as np
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi

rng=random.Random(438)
U=rng.uniform
folder=Path('artifacts/print/8').resolve()
out=folder/'layers'
out.mkdir(exist_ok=True,parents=True)
assets=Path(os.getenv('ELSEWHERE_ASSETS','../Elsewhere/assets')).resolve()
car=assets/'uploaded-car.glb'
if not (assets/'road-pbr/overcast.hdr').exists():assets=Path('public/assets').resolve()
if not car.exists():car=Path('artifacts/archive/uploaded-car.glb').resolve()
draft=os.getenv('DRAFT')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if args==['.']:args=[]

def obj(name,data=None):
    o=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(o)
    return o

def mesh(name,v,f,material=None,parent=None):
    g=bpy.data.meshes.new(name)
    g.from_pydata(v,[],f)
    g.update()
    if material:g.materials.append(material)
    o=obj(name,g)
    o.parent=parent
    return o

def block(parent,m,loc,size,chamfer=0):
    w,d,h=size
    v=[(a*w/2,b*d/2,c*h/2) for c in (-1,1) for a,b in ((1,1),(-1,1),(-1,-1),(1,-1))]
    o=mesh(m.name,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,parent)
    o.location=loc
    if chamfer:
        mod=o.modifiers.new('Edge radius','BEVEL')
        mod.width=chamfer
        mod.segments=2
    return o

def pole(parent,m,x,y,z,r,length,axis='Z'):
    n=10
    v=[(r*cos(j*2*pi/n),r*sin(j*2*pi/n),h) for h in (-length/2,length/2) for j in range(n)]
    f=[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]+[tuple(reversed(range(n))),tuple(range(n,n*2))]
    o=mesh(m.name,v,f,m,parent)
    o.location=(x,y,z)
    if axis=='Y': o.rotation_euler.x=pi/2
    return o

def connect(node,socket,value):
    dst=node.inputs[socket]
    tree=node.id_data
    for link in list(dst.links):tree.links.remove(link)
    if hasattr(value,'is_output'):tree.links.new(value,dst)
    else:dst.default_value=value

def shader(kind,inputs=(),out=0,**kw):
    n=graph.nodes.new('ShaderNode'+kind)
    for k,v in kw.items():setattr(n,k,v)
    for k,v in enumerate(inputs):
        if v is not None:connect(n,k,v)
    return n.outputs[out]

def mat(name,color,rough=.55,metal=0,glow=0):
    global graph,b
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    graph=m.node_tree
    b=graph.nodes['Principled BSDF']
    connect(b,'Base Color',(*color,1))
    connect(b,'Roughness',rough)
    connect(b,'Metallic',metal)
    if glow:
        connect(b,'Emission Color',(*color,1))
        connect(b,'Emission Strength',glow)
    return m

def mul(*values):
    a=values[0]
    for v in values[1:]:a=shader('Math',(a,v),operation='MULTIPLY')
    return a

def add(a,b):return shader('Math',(a,b),operation='ADD')
def ramp(x,l,h,a=0,b=1):return shader('MapRange',(x,l,h,a,b),clamp=True)
def pos():return shader('NewGeometry',out='Position')
def mix(f,x,y,mode='MIX'):return shader('MixRGB',(f,x,y),blend_type=mode)
def scale(x,k):return shader('VectorMath',(x,None,None,k),operation='SCALE')
def noise(p,frequency,detail=5):
    o=shader('TexNoise',(p,))
    connect(o.node,'Scale',frequency)
    connect(o.node,'Detail',detail)
    connect(o.node,'Roughness',.62)
    return o

def tex(path,p,data=False,box=False):
    im=bpy.data.images.load(str(assets/path),check_existing=True)
    if data:im.colorspace_settings.name='Non-Color'
    return shader('TexImage',(p,),image=im,projection='BOX' if box else 'FLAT',projection_blend=.15)

def mottled(name,c,path,sc,rough=.6,metal=0):
    m=mat(name,c,rough,metal)
    t=tex(path,scale(pos(),sc),box=True)
    connect(b,'Base Color',mix(.82,(*c,1),scale(t,2.6),'MULTIPLY'))
    connect(b,'Normal',shader('Bump',(.31,.009,t)))
    return m

def scene():
    global s,camera,graph
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.render.engine='CYCLES'
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=1
    s.cycles.glossy_bounces=2
    s.cycles.transparent_max_bounces=5
    s.cycles.use_denoising=not draft
    s.cycles.sample_clamp_indirect=3
    s.cycles.use_adaptive_sampling=True
    s.cycles.adaptive_threshold=.05
    s.render.film_transparent=True
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.world=bpy.data.worlds.new('Cool diffuse skylight')
    s.world.use_nodes=True
    s.world.cycles.sampling_method='MANUAL'
    s.world.cycles.sample_map_resolution=512
    graph=s.world.node_tree
    sky=shader('TexEnvironment',image=bpy.data.images.load(str(assets/'road-pbr/overcast.hdr')))
    bg=graph.nodes['Background']
    connect(bg,0,mix(1,sky,(.70,.84,1.,1.),'MULTIPLY'))
    connect(bg,1,.49)
    sun=bpy.data.lights.new('Break over the outer sound','SUN')
    sun.energy=.59
    sun.angle=.16
    sun.color=(1,.806,.622)
    light=obj('Gap in cloud',sun)
    light.rotation_euler=Vector((-.451,-1.,-.218)).to_track_quat('-Z','Y').to_euler()
    camera=obj('Lantern Wharf',bpy.data.cameras.new('23 mm'))
    s.camera=camera
    camera.location=(0,0,3.37)
    camera.rotation_euler=(pi/2-.099,0,0)
    camera.data.lens=23.25
    camera.data.clip_end=8500

def render(name,width,samples,aspect=16/9):
    w=int(width*.60) if draft else width
    s.render.resolution_x=w
    s.render.resolution_y=round(w/aspect)
    s.cycles.samples=2 if draft else int(os.getenv('SAMPLES',samples))
    s.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)

def glb(path):
    previous=set(s.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in s.objects if o not in previous and o.parent is None]

def road_paint(name,color):
    m=mat(name,color)
    p=pos()
    uv=scale(p,.334)
    height=shader('SeparateColor',(tex('road-pbr/surface.webp',uv,True),))
    wet=add(add(mul(.37,noise(p,.208)),mul(.63,noise(p,.87))),mul(-.19,height))
    pool=ramp(wet,.408,.484)
    base=tex('road-pbr/color.webp',uv)
    tint=mix(.75,(*color,1),scale(base,5.7),'MULTIPLY')
    connect(b,'Base Color',scale(tint,ramp(pool,0,1,1,.49)))
    connect(b,'Roughness',ramp(pool,0,1,.425,.064))
    connect(b,'IOR',1.42)
    connect(b,'Coat Weight',ramp(pool,0,1,.28,.94))
    connect(b,'Coat Roughness',ramp(pool,0,1,.26,.059))
    fine=shader('Bump',(ramp(pool,0,1,.31,.024),.007,height))
    connect(b,'Normal',fine)
    connect(b,'Coat Normal',fine)
    return m

def rail_material():
    m=mat('Sea air • spangled zinc',(.3,.3,.3),.3,.76)
    p=pos()
    blot=noise(p,3.1)
    grain=noise(p,68)
    rust=ramp(add(mul(.77,blot),mul(.23,grain)),.546,.626)
    oxide=tex('architecture-pbr/metal-color.jpg',scale(p,.75),box=True)
    zinc=shader('HueSaturation',(.5,.225,.83,1,oxide))
    connect(b,'Base Color',mix(rust,zinc,(.112,.051,.021,1)))
    connect(b,'Normal',shader('Bump',(.47,.0035,add(grain,mul(.26,rust)))))
    connect(b,'Metallic',ramp(rust,0,1,.83,.12))
    connect(b,'Roughness',ramp(rust,0,1,.27,.66))
    return m

def carriageway():
    scene()
    rig=obj('Road bearing')
    rig.location=(2.58,9.93,0)
    rig.rotation_euler.z=.317
    body=obj('EW 417')
    body.parent=rig
    body.rotation_euler.z=-pi/2
    for o in glb(car):o.parent=body
    for o in glb(Path('public/assets/anonymous-driver/model.glb').resolve()):o.parent=body
    global graph
    for name in ('Uploaded_glass','Uploaded_body','Uploaded_wheel'):
        graph=bpy.data.materials[name].node_tree
        bs=next(n for n in graph.nodes if n.type=='BSDF_PRINCIPLED')
        if 'body' in name:
            base=bs.inputs['Base Color'].links[0].from_socket
            ivory=shader('HueSaturation',(.5,.55,1.12,1,base))
            connect(bs,'Base Color',mix(1,ivory,(1.,.962,.866,1.),'MULTIPLY'))
            connect(bs,'Coat Weight',.58)
            connect(bs,'Coat Roughness',.162)
        elif 'glass' in name:
            connect(bs,'Base Color',(.008,.012,.014,1))
            connect(bs,'Roughness',.109)
            connect(bs,'Alpha',.397)
            connect(bs,'Metallic',.21)
            bead=ramp(noise(pos(),144,1),.63,.695)
            connect(bs,'Normal',shader('Bump',(.47,.003,bead)))
        else:
            base=bs.inputs['Base Color'].links[0].from_socket
            connect(bs,'Base Color',scale(base,.61))
    rear=mat('P21 lamp',(.96,.047,.009),.18,.11,3.7)
    lens=mat('Fluted lens',(.61,.018,.006),.28,.06,1.09)
    for i in (-1,1):
        for dx in (.544,.699):
            block(body,lens,(i*dx,-2.471,.737),(.132,.02,.102),.006)
            block(body,rear,(i*dx,-2.482,.737),(.085,.012,.055),.006)
            for k in range(4):block(body,lens,(i*dx,-2.489,.694+k*.025),(.128,.004,.003))
        light=bpy.data.lights.new('Lens spill','POINT')
        light.color=(1,.023,.002)
        light.energy=1.3
        light.shadow_soft_size=.132
        lamp=obj('Tail lamp',light)
        lamp.parent=body
        lamp.location=(i*.64,-2.515,.728)
    tar=road_paint('Asphalt 02 • rain film',(.043,.047,.053))
    paint=road_paint('Faded yellow',(.62,.358,.071))
    chalk=road_paint('Cold white',(.42,.429,.398))
    line=mat('Liquid tar',(.012,.012,.016),.322)
    gravel=mottled('Broken aggregate',(.18,.157,.11),'road-gravel.jpg',.54)
    turf=mottled('Bent turf',(.071,.072,.034),'meadow-turf.jpg',.51)
    block(rig,tar,(0,-1.77,-.09),(48,7.46,.18))
    block(rig,gravel,(0,2.54,-.13),(48,1.3,.19))
    block(rig,turf,(0,2.95,-.15),(48,1.15,.25))
    def strip(m,pairs):
        v=[(x,y+s*w,z) for x,y,w,z in pairs for s in (-1,1)]
        mesh(m.name,v,[(i,i+2,i+3,i+1) for i in range(0,len(v)-2,2)],m,rig)
    for y in (-1.87,-1.655,1.741):
        strip(chalk if y>0 else paint,[(x,y+U(-.006,.006),U(.044,.061),.002) for x in np.arange(-17,18,.043)])
    for _ in range(30):
        x,y,dy=U(-12,6),U(-3.4,1.95),U(-.09,.09)
        path=[]
        for j in range(rng.randrange(6,32)):
            path.append((x,y,U(.002,.016),.004))
            x+=U(.071,.212)
            y+=dy+U(-.083,.083)
        strip(line,path)
    zinc=rail_material()
    mount=mat('Galvanised post',(.106,.109,.113),.39,.62)
    amber=mat('Amber catseye',(.66,.174,.021),.21,.1,.34)
    profile=((.036,.162),(-.054,.141),(-.063,.09),(.022,.017),(.022,-.017),(-.063,-.09),(-.054,-.141),(.036,-.162))
    for j in range(-7,6):
        x=2.95*j+.58
        block(rig,zinc,(x,2.59,.306),(.142,.148,.87),.009)
        block(rig,mount,(x,2.461,.632),(.183,.193,.154),.008)
        v=[(a,2.349+d,.603+h) for a in (x-.1,x+2.96) for d,h in profile]
        o=mesh('W-beam',v,[(k,k+8,k+9,k+1) for k in range(7)],zinc,rig)
        o.modifiers.new('Galvanised steel','SOLIDIFY').thickness=.008
        mod=o.modifiers.new('Rolled edge','BEVEL')
        mod.width=.008
        mod.segments=3
        for k in (-1,1):
            pole(rig,mount,x,2.271,.603+k*.116,.024,.041,'Y')
        pole(rig,mount,x,2.353,.603,.032,.037,'Y')
        if j%3==0:
            block(rig,mount,(x,2.437,.788),(.15,.057,.178),.011)
            block(rig,amber,(x,2.396,.818),(.102,.025,.042),.006)
    grass=mat('Seaside fescue',(.094,.086,.035))
    v=[];f=[]
    for _ in range(11500):
        x,y,h=U(-11,9),U(2.275,3.412),U(.035,.19)
        if y<2.47:h*=.49
        f.append((len(v),len(v)+1,len(v)+2))
        v.extend(((x-.006,y,-.033),(x+.006,y,-.033),(x+U(-.024,.113),y+U(-.035,.054),h)))
    mesh('Verge',v,f,grass,rig)
    render('road',1920,24)

if not args or 'road' in args:carriageway()


def keeper():
    scene()
    # Existing procedural game building, its island and pile-supported passage.
    keeper_path=out/'keeper.glb'
    keeper_path.write_bytes(gzip.decompress(Path('public/assets/headlands/keeper_pier.glb.gz').read_bytes()))
    island=obj('Mere Lantern')
    island.location=(-24,219,-2.12)
    island.rotation_euler.z=pi-.313
    for o in glb(keeper_path):o.parent=island
    paint=mottled('Capstones',(.28,.27,.249),'architecture-pbr/concrete-color.jpg',.192)
    moist=mottled('Wet concrete',(.13,.137,.137),'architecture-pbr/concrete-color.jpg',.186)
    steel=mat('Ironwork',(.053,.061,.068),.4,.35)
    amber=mat('Quay lamp',(1,.602,.235),.28,0,2.04)
    block(island,moist,(0,0,-1.7),(46,37,3.4),.2)
    block(island,paint,(0,0,-.18),(46.3,37.2,.38),.15)
    pier=obj('Lantern causeway')
    pier.location=(-7.25,213,-2.06)
    pier.rotation_euler.z=-.243
    for j in range(18):
        x=j*9.
        block(pier,paint,(x,0,-.318),(9.01,7.7,.719),.048)
        block(pier,moist,(x,0,-.8),(1.25,7.2,.44))
        for side in (-1,1):
            pole(pier,moist,x,side*2.8,-2.3,.52,3.21)
            block(pier,steel,(x,side*3.96,-.905),(.41,.28,2.07))
            for i in range(4):
                pole(pier,steel,x+i*2.25,side*3.6,.61,.078,1.23)
            for z in (.46,1.16):block(pier,steel,(x,side*3.6,z),(9.1,.091,.091))
        if j in (1,7,13):
            pole(pier,steel,x,3.32,1.62,.088,3.28)
            block(pier,steel,(x-.32,3.32,3.30),(.81,.39,.17))
            block(pier,amber,(x-.32,3.32,3.17),(.55,.36,.16))
    s.cycles.use_denoising=False
    render('keeper',1920,8)

def ferry():
    scene()
    boat=obj('Lantern launch')
    # Runtime hull, stanchions, bridge, mast and all colour batches from makeFerry.
    batches=json.loads(subprocess.check_output(['node','tools/print/harbour-ferry.mjs']))
    palette={}
    for d in batches:
        v=np.array(d['v']).reshape(-1,3)
        v=np.column_stack((-v[:,2],v[:,0],v[:,1])).tolist()
        o=mesh('Launch',v,d['f'],parent=boat)
        keys=[]
        for col in d['colors']:
            k=tuple(col)+(d['emission'],)
            if k not in palette:
                palette[k]=mat('Navigation' if d['emission'] else 'Enamel',col,.48,.07,6.7 if d['emission'] else 0)
            if k not in keys:
                keys.append(k)
                o.data.materials.append(palette[k])
        if len(keys)>1:
            for poly,c in zip(o.data.polygons,d['colors']):
                poly.material_index=keys.index(tuple(c)+(d['emission'],))
    # A genuine off-axis crop of the wide camera for every animation frame.
    # This window covers x 154–410, y 166–262 in a 960 x 540 gate.
    camera.data.lens=23.25*960/256
    camera.data.shift_x=(282-480)/256
    camera.data.shift_y=(270-214)/256
    s.cycles.use_denoising=False
    s.render.use_persistent_data=True
    s.cycles.max_bounces=2
    s.cycles.samples=2 if draft else 4
    s.render.resolution_x=512
    s.render.resolution_y=192
    for i in ([0,36,71] if draft else range(72)):
        t=i/24
        d=5.15*(t-1.5)
        boat.location=(-39.5-.972*d,125+.235*d,-4.7+.093*sin(t*1.9))
        boat.rotation_euler=(.026*sin(t*1.32),.013*cos(t*1.67),-.237)
        s.frame_set(i+1)
        s.render.filepath=str(out/('boat%02d.png'%i))
        bpy.ops.render.render(write_still=True)

if not args or 'keeper' in args:keeper()
if not args or 'boat' in args:ferry()


# Each profile is the height of a distinct headland above the horizon in
# camera space. The land extends in 3D from below the sea, across its crest
# and down the reverse slope. Gullies run obliquely into the lower reaches.
profiles=[
    ((-40,109),(33,87),(134,81),(161,62),(239,47),(322,57),(372,40),
     (424,25),(441,33),(479,27),(497,56),(521,32),(560,39),(588,50),
     (615,43),(655,49),(677,67),(702,91),(737,127),(765,112),
     (784,109),(816,96),(887,108),(990,151)),
    ((-40,64),(36,52),(72,61),(174,47),(243,50),(324,36),(398,15),
     (429,18),(462,6),(523,11),(598,27),(627,22),(688,41),(750,51),
     (814,79),(883,95),(941,117),(996,143)),
    ((-40,37),(22,40),(94,31),(180,25),(205,31),(293,22),(360,9),
     (426,-6),(582,-8),(616,1),(708,21),(791,35),(879,71),(962,91),(997,116))
]

def erosion(x,y,r,grid):
    a=x/r
    d=y/r
    i=np.floor(a).astype(np.int32)
    j=np.floor(d).astype(np.int32)
    tx=a-i
    ty=d-j
    return ((grid[j%512,i%512]*(1-tx)+grid[j%512,(i+1)%512]*tx)*(1-ty)
          +(grid[(j+1)%512,i%512]*(1-tx)+grid[(j+1)%512,(i+1)%512]*tx)*ty)

def ridge(layer):
    scene()
    randomfield=np.random.default_rng(39116+layer)
    grid=randomfield.normal(size=(512,512))
    depth=[1800,980,490][layer]
    width=depth/620
    x,v=np.meshgrid(np.linspace(-40,1000,1250),np.linspace(-.97,.28,126))
    crest=np.interp(x,*np.array(profiles[layer]).T)
    k=v+.13*erosion(x,x*.2,91,grid)
    drain=x+k*26+9*np.sin(.009*x+k*2.4)
    valley=k*130
    rough=np.zeros(x.shape)
    for r in [38,17,9,4.2,1.9,.83]:
        field=erosion(drain,valley*.59-17,r,grid)
        rough+=(np.abs(field)-.67)*r**.689*.63
    shoulder=1-np.minimum(1.7,np.abs(k*1.32)**1.14)
    h=crest-(1-shoulder)*np.maximum(crest,29)+rough
    y=depth*(1+v*.308)
    z=3.37+h*y/620
    worldx=y*(x-480)/620
    mat1=mat('Stratified gneiss',(.082,.094,.088),.71)
    p=pos()
    stone=tex('rock-face.jpg',scale(p,.015/width),box=True)
    lush=tex('meadow-turf.jpg',scale(p,.007/width),box=True)
    nz=shader('SeparateXYZ',(shader('NewGeometry',out='Normal'),),out=2)
    turf=ramp(add(nz,mul(.42,noise(p,.075/width))),.773,1.11)
    base=mix(turf,scale(stone,1.41),scale(lush,1.25))
    connect(b,'Base Color',base)
    connect(b,'Normal',shader('Bump',(.28,.69,stone)))
    ids=np.arange(x.size,dtype='i').reshape(x.shape)
    faces=np.stack((ids[:-1,:-1],ids[:-1,1:],ids[1:,1:],ids[1:,:-1]),axis=-1).reshape(-1,4)
    g=bpy.data.meshes.new('Sea cliffs')
    g.vertices.add(x.size)
    g.vertices.foreach_set('co',np.stack((worldx,y,z),axis=-1).astype('f').ravel())
    g.loops.add(faces.size)
    g.loops.foreach_set('vertex_index',faces.ravel())
    g.polygons.add(len(faces))
    g.polygons.foreach_set('loop_start',np.arange(len(faces),dtype='i')*4)
    g.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    g.update()
    g.materials.append(mat1)
    obj('Windward cliffs',g)
    if layer==2:
        rng.seed(438)  # Keep the same tree positions when rendering passes separately.
        # Sparse silhouettes of isolated stands above the high tide line.
        dark=mat('Coastal pine',(.036,.044,.031),.79)
        verts=[];faces=[]
        for _ in range(5400):
            i=rng.randrange(34,99)
            j=rng.randrange(1250)
            a,d,h=worldx[i,j],y[i,j],z[i,j]
            if h<2 or (h>36 and U(0,1)>.42):continue
            if sin(a*.07+d*.043)*.49+.36*cos(a*.11)+.30*sin(d*.22)+U(0,1)*.44<.51:continue
            ht=U(1.6,6.8)
            rt=ht*U(.12,.23)
            for k in range(2):
                p0=ht*k*.163+h
                start=len(verts)
                verts.append((a+.07*ht,d,p0+ht*.85))
                for j0 in range(5):
                    angle=2*pi*j0/5
                    verts.append((a+rt*cos(angle),d+rt*sin(angle),p0+U(-.72,.28)))
                    faces.append((start,start+1+j0,start+1+(j0+1)%5))
                rt*=.67
        mesh('Stand',verts,faces,dark)
    # Crop off empty sky and dark underwater terrain.
    camera.data.shift_y=(270-120)/960
    s.cycles.max_bounces=1
    s.cycles.use_denoising=False
    render('ridge'+str(layer),1600,5,4.)

if not args or 'coast' in args:
    for layer in range(3):ridge(layer)


if not args and not draft:
    subprocess.run([shutil.which('python3'),'tools/print/harbour-water.py'],check=True)
