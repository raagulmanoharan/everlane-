"""Cycles inserts for the caretaker, using the actual parked car and its printed artwork.
Run node tools/patrol/unpack.mjs and node tools/print/cabin-sheet.cjs first.
From the project root, with Blender 4.3.2 and FFmpeg on PATH
  blender -b -t 1 --python-exit-code 1 -P tools/print/cabin.py -- 9 clean matte 10

Shot 9 uses a full frame, a clean windshield patch and a foreground matte at
1536 x 864. The pass artwork comes from the original game. Removing the badge
changes the rendering under its silhouette. Only the exposed area is needed
for the plate. Keep WIDTH unchanged between passes.

Shot 10 delivers 1344 x 756 stills and linear camera depth, near white and
far black. Add lit or dark to render a single lighting state. Use DRAFT=1
for proofs without utility passes, or WIDTH and SAMPLES to override.
Input dimensions in millimetres, Blender coordinates X right, Y forward, Z up.
"""
from pathlib import Path
import sys, math, os, random
from math import sin,cos,pi,tau
import bpy as b
from mathutils import Vector

out=Path('artifacts/print').resolve()
assets=Path('public/assets').resolve()
proof=os.getenv('DRAFT')
W=int(os.getenv('WIDTH',864 if proof else 1536))
spp=int(os.getenv('SAMPLES',3 if proof else 9))
def obj(name,data):
    ob=b.data.objects.new(name,data)
    b.context.collection.objects.link(ob)
    return ob
def mm(x,y,z):return Vector((x,y,z))*.001
def mount(o,p,r=(0,0,0)):
    o.location=mm(*p)
    o.rotation_euler=r
    return o
def link(t,a,i):t.links.new(a,i)
def bc(m):return m.node_tree.nodes['Principled BSDF']
def color(m,name='Base Color'):return bc(m).inputs[name]
def material(name,c,r=.44,metal=.0,wear=0,glow=0):
    m=b.data.materials.new(name);m.use_nodes=True
    t=m.node_tree
    bs=bc(m)
    color(m).default_value=(*c,1)
    color(m,'Roughness').default_value=r
    color(m,'Metallic').default_value=metal
    if glow:
        color(m,'Emission Color').default_value=(*c,1)
        color(m,'Emission Strength').default_value=glow
        m.cycles.emission_sampling='NONE'
    if wear:
        # Abraded metal and plastic have long, fine scoring over larger worn spots.
        def noise(size,stretch=1):
            v=t.nodes.new('ShaderNodeNewGeometry').outputs['Position']
            a=t.nodes.new('ShaderNodeVectorMath');a.operation='MULTIPLY'
            a.inputs[1].default_value=(1,1,stretch)
            link(t,v,a.inputs[0])
            n=t.nodes.new('ShaderNodeTexNoise')
            link(t,a.outputs[0],n.inputs[0])
            n.inputs['Scale'].default_value=size;n.inputs['Detail'].default_value=2
            return n.outputs[0]
        first=noise(283)
        n=noise(1540,6 if metal>.36 else 1)
        nr=t.nodes.new('ShaderNodeMapRange')
        link(t,first,nr.inputs[0]);nr.inputs[1].default_value=.25;nr.inputs[2].default_value=.73
        nr.inputs[3].default_value=max(.11,r-.15);nr.inputs[4].default_value=min(1.,r+.18)
        link(t,nr.outputs[0],color(m,'Roughness'))
        q=t.nodes.new('ShaderNodeBump');q.inputs['Distance'].default_value=.00012
        q.inputs['Strength'].default_value=wear
        link(t,n,q.inputs['Height']);link(t,q.outputs[0],color(m,'Normal'))
        vary=t.nodes.new('ShaderNodeMixRGB')
        vary.inputs[1].default_value=(*(u*.34 for u in c),1)
        vary.inputs[2].default_value=(*(u*1.6 for u in c),1)
        link(t,first,vary.inputs[0]);link(t,vary.outputs[0],color(m))
    return m
def mesh(name,pts,faces,m,bev=0):
    g=b.data.meshes.new(name);g.from_pydata(pts,[],faces);g.materials.append(m)
    o=obj(name,g)
    if bev:
        edge=o.modifiers.new('Eased edge','BEVEL');edge.width=bev*.001;edge.segments=4;edge.harden_normals=True
        o.modifiers.new('Face weighting','WEIGHTED_NORMAL')
    return o
def box(x,y,z,w,d,h,m,bevel=0,rot=(0,0,0)):
    vs=[mm(i*w*.5,j*d*.5,k*h*.5) for k in (-1,1) for i,j in ((1,1),(-1,1),(-1,-1),(1,-1))]
    fs=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    return mount(mesh(m.name,vs,fs,m,bevel),(x,y,z),rot)
def cylinder(x,y,z,r,d,m,bev=.12,n=40):
    pts=[mm(r*cos(i*tau/n),-r*sin(i*tau/n),zoff) for zoff in (-d*.5,d*.5) for i in range(n)]
    pts=[Vector((p.x,p.z,p.y)) for p in pts]
    fs=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
    return mount(mesh(m.name,pts,fs,m,bev),(x,y,z))
def torus(x,y,z,r,s,m,ry=0,rz=0):
    pts=[];fs=[];N=56;K=12
    for i in range(N):
        a=i*tau/N
        for j in range(K):
            p=j*tau/K;R=r+s*cos(p)
            pts.append(mm(R*cos(a),-s*sin(p),R*sin(a)))
            u=(i+1)%N;v=(j+1)%K
            fs.append((i*K+j,u*K+j,u*K+v,i*K+v))
    o=mount(mesh(m.name,pts,fs,m),(x,y,z),(0,ry,rz))
    for p in o.data.polygons:p.use_smooth=True
    return o
def cord(points,r,m,closed=False):
    g=b.data.curves.new('Lead','CURVE');g.dimensions='3D'
    g.bevel_depth=r*.001;g.bevel_resolution=3
    sp=g.splines.new('POLY');sp.points.add(len(points)-1)
    for p,pt in zip(sp.points,points):p.co=(*mm(*pt),1.)
    sp.use_cyclic_u=closed
    g.materials.append(m);return obj(m.name,g)
def area(name,p,t,w,h,power,c):
    a=b.data.lights.new(name,'AREA')
    a.shape='RECTANGLE';a.size=w*.001;a.size_y=h*.001;a.energy=power;a.color=c
    o=mount(obj(name,a),p);o.rotation_euler=(mm(*t)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
def view(p,t,lens,focus,fstop):
    cam.location=mm(*p);cam.rotation_euler=(mm(*t)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens;cam.data.dof.use_dof=True
    cam.data.dof.aperture_fstop=fstop;cam.data.dof.aperture_blades=8
    cam.data.dof.focus_distance=(mm(*focus)-cam.location).length
def decal(x,y,z,w,h,rect,lit=0,angle=0,name='Print'):
    m=material(name,(1,1,1),.47,.025)
    nt=m.node_tree;im=nt.nodes.new('ShaderNodeTexImage');im.image=atlas
    link(nt,im.outputs[0],color(m))
    if lit:
        tint=nt.nodes.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1
        tint.inputs[2].default_value=(1.,.46,.14,1)
        link(nt,im.outputs[0],tint.inputs[1]);link(nt,tint.outputs[0],color(m,'Emission Color'))
        color(m,'Emission Strength').default_value=lit
        m.cycles.emission_sampling='NONE'
    pts=[mm(w*i*.5,0,h*j*.5) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    o=mount(mesh(name,pts,[(0,1,2,3)],m),(x,y,z),(0,angle,0))
    u,v,a,d=rect
    uv=o.data.uv_layers.new()
    for i,(p,q) in enumerate(((0,1),(1,1),(1,0),(0,0))):uv.data[i].uv=((u+a*p)/1024,1-(v+d*q)/1024)
    return o
def fastener(x,y,z,r=1.5,m=None):
    cylinder(x,y,z,r,r*.49,m or steel,r*.13)
    box(x,y-.254*r,z,r*1.45,.07*r,r*.27,black,.01,(0,rnd(-.8,1.5),0))
def setup(shot):
    global sc,cam,atlas,rnd,rng,steel,brass,black,rubber,metal,scratch,ivory
    b.ops.wm.read_factory_settings(use_empty=True)
    sc=b.context.scene
    sc.render.engine='CYCLES';sc.cycles.samples=spp
    sc.cycles.use_denoising=True;sc.cycles.use_adaptive_sampling=False
    sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=1;sc.cycles.glossy_bounces=2
    sc.cycles.transmission_bounces=4;sc.cycles.sample_clamp_indirect=2.4;sc.cycles.sample_clamp_direct=14
    sc.render.resolution_percentage=100;sc.render.resolution_x=W;sc.render.resolution_y=W*9//16
    sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=98
    sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure=-.33 if shot==9 else -.96
    sc.world=b.data.worlds.new('Coast');sc.world.use_nodes=True
    t=sc.world.node_tree;bg=t.nodes['Background']
    hdr=t.nodes.new('ShaderNodeTexEnvironment');hdr.image=b.data.images.load(str(assets/'road-pbr/overcast.hdr'))
    cast=t.nodes.new('ShaderNodeMixRGB');cast.blend_type='MULTIPLY'
    cast.inputs[0].default_value=1;cast.inputs[2].default_value=(.77,.845,1.,1.)
    link(t,hdr.outputs[0],cast.inputs[1]);link(t,cast.outputs[0],bg.inputs[0])
    bg.inputs[1].default_value=.48
    rng=random.Random(1978+shot);rnd=rng.uniform
    b.ops.import_scene.gltf(filepath=str(Path('artifacts/archive/uploaded-car.glb').resolve()))
    b.data.objects['Weather_Glass'].hide_render=True
    atlas=b.data.images.load(str(out/'9/atlas.png'))
    cam=obj('County workshop',b.data.cameras.new('Insert'))
    cam.data.clip_start=.004;cam.data.clip_end=2500
    sc.camera=cam
    steel=material('Nickel',(.55,.51,.43),.27,.9,.15)
    brass=material('Yellow brass',(.59,.342,.132),.27,.83,.2)
    black=material('Recess',(.004,.004,.004),.68)
    rubber=material('Bakelite',(.027,.024,.022),.36,.12,.49)
    metal=material('Darkened brass',(.14,.103,.068),.32,.77,.24)
    scratch=material('Exposed metal',(.44,.4,.32),.46,.61)
    ivory=material('Enamel',(.68,.58,.413),.47,.14,.15)
def shore():
    # Seaward lane at the lookout. The rail cuts diagonally across the windscreen.
    sea=material('Greywater Sea',(.115,.149,.169),.31,0,0,.51)
    box(-180000,150000,-5560,500000,400000,580,sea)
    ink=material('Wet bitumen',(.027,.035,.042),.26)
    box(1800,38000,-70,8000,103000,140,ink)
    box(-1930,37000,10,70,102000,3,ivory)
    for i in range(3):
        m=material('West escarpment',(.059+i*.104,.089+i*.109,.11+i*.115),.8,0,0,.55)
        v=[];f=[]
        for k in range(160):
            x=(k-120)*3.45
            z=10+12*i+3.5*sin(x*.048+3*i)+4*cos(x*.134+i)+7*cos(x*.019+3*i)+1.4*cos(x*.6)+rnd(-1.8,1.8)
            z+=max(0,14*math.exp(-((x+110+9*i)/13)**2))
            for j in range(4):
                v.append((x,104+i*43+j*16+sin(x*.022)*13,-7 if j==0 else z*j/3+rnd(-.6,.6)))
                n=len(v)-1
                if j and k:f.append((n-5,n-1,n,n-4))
        mesh('Windward',v,f,m)
    box(-2230,41500,642,165,89000,196,steel,11)
    for i in range(35):
        box(-2310,i*2410+670,320,147,200,683,metal,5)
        if i%4==1:
            box(-2240,i*2410+670,739,44,94,100,rubber,4)
            box(-2215,i*2410+650,734,4,60,72,ivory)
    beacon=material('Ferry windows',(1.,.56,.232),.28,0,0,6.7)
    pier=material('Harbour in mist',(.071,.087,.099),.73,.03,0,.59)
    shed=material('Marina shed',(.041,.066,.074),.77,0,0,.64)
    for i in range(41):
        x=-49900+i*780
        box(x,72000,-50,1500,2600,900,pier)
        box(x,70300,-1522,155,260,3600,shed)
        if i in (0,4,6,8,11,19,22,23,27,32,35):box(x,70400,780,260,140,230,beacon)
    for i in range(6):
        box(-35300+i*2300,74300,1220,190,220,2900,pier)
    box(-29200,74400,2650,16000,5500,160,shed)
    box(-24200,70400,2540,220,200,230,beacon)
    # The pier and ferry shed resolve as small pools of luminous amber through the glass.
    box(-33250,74200,-2720,40100,4900,5370,pier)
    for i in range(11):
        box(-34500+i*1080,72900,1050,580,720,1400,pier)
    box(-28500,74700,1140,15000,2900,2100,shed)
    for x in (-62400,-58300,-17950,-25000):
        box(x,71200,700,185,125,8100,pier)
        box(x,71200,4710,1060,640,330,pier)
        box(x,70950,4500,388,240,222,beacon)
    box(-11800,48000,-2720,51000,4100,4940,pier)
    for i in range(6):
        box(-31900+i*7100,47500,550,84,88,1230,pier)
        box(-31900+i*7100,47500,1160,107,101,125,beacon)
def rain():
    # Individual asymmetric water beads attached to the outer windscreen.
    m=material('Condensation',(.94,.976,.99),.043)
    color(m,'Transmission Weight').default_value=1
    color(m,'IOR').default_value=1.334
    geo=Vector((.00138,.58557,1.19838))
    V=Vector((0,-.80625,.59158));N=Vector((0,.59158,.80625));U=Vector((1,0,0))
    verts=[];faces=[]
    def bead(x,y,r,length):
        base=geo+U*x+V*y
        st=len(verts);K=9
        for j in range(6):
            a=pi*(j+.1)/5.2
            for i in range(K):
                t=tau*i/K
                u=sin(a)*cos(t);v=sin(a)*sin(t)
                verts.append(base+r*(U*u*(1-v*.17)+V*v*length+N*(cos(a)*.63+.1)))
                if j:
                    k=st+j*K+i;h=st+j*K+(i+1)%K
                    faces.append((k-K,k,h,h-K))
        faces.extend([tuple(st+i for i in range(K)),tuple(st+K*5+i for i in reversed(range(K)))])
    for i in range(6880):
        x=rnd(-.68,.32);y=rnd(-.315,.236);r=.000212+.00219*rng.random()**3.7
        bead(x,y,r,rnd(.8,1.43))
    for i in range(83):
        x=rnd(-.57,.28);y=rnd(-.31,.11)
        r=rnd(.0014,.0033);bead(x,y,r,1.5)
        for j in range(1,rng.randint(6,28)):
            x+=rnd(-.00064,.00042);y+=rnd(.0007,.003)
            bead(x,y,r*rnd(.112,.38),rnd(1.1,3.8))
    o=mesh('Rain beads',verts,faces,m)
    for p in o.data.polygons:p.use_smooth=True
    o.visible_shadow=False
def tag():
    strap=material('Oxblood tape',(.137,.05,.025),.69,0,.69)
    buff=material('Paper stock',(.4,.32,.215),.65,0,.3)
    sleeve=material('Celluloid',(.47,.45,.39),.22,.36,.13)
    prev=set(sc.objects)
    for s in (-1,1):
        r=s*.098
        box(s*4,0,-27,8,1.6,71,strap,.44,(0,r,0))
        decal(s*4,-.83,-27,7.91,71,(844,531,92,457),angle=r)
    torus(0,0,-64,5.1,.98,steel)
    torus(.09,.76,-64,5.05,.52,metal)
    box(0,0,-76,10,2.55,18,metal,1)
    box(0,0,-122,68,3.7,90,sleeve,1.78)
    box(0,-1.82,-122,65.7,.47,87.72,buff,.18)
    o=decal(0,-2.08,-122,64,86,(8,8,448,608),name='Mere County')
    m=o.data.materials[0]
    color(m,'Coat Weight').default_value=.54;color(m,'Coat Roughness').default_value=.24
    # Handling marks in the paper, beneath a slightly cloudy laminate.
    nt=m.node_tree
    uv=nt.nodes.new('ShaderNodeTexCoord')
    n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=32;n.inputs['Detail'].default_value=5
    link(nt,uv.outputs['UV'],n.inputs[0])
    a=nt.nodes.new('ShaderNodeMapRange')
    for j,v in enumerate((.29,.62,.62,1.05)):a.inputs[j+1].default_value=v
    link(nt,n.outputs[0],a.inputs[0])
    damp=nt.nodes.new('ShaderNodeMixRGB');damp.blend_type='MULTIPLY';damp.inputs[0].default_value=.82
    link(nt,color(m).links[0].from_socket,damp.inputs[1]);link(nt,a.outputs[0],damp.inputs[2]);link(nt,damp.outputs[0],color(m))
    box(0,-3.19,-78,12,2.05,12,steel,.78)
    box(0,-4.02,-76.4,10.4,1.3,8.6,metal,.47)
    fastener(0,-4.91,-79.55,1.78)
    box(0,-3.15,-72,7,2,8,metal,.39)
    for x in (-33.,33.):box(x,-1.81,-122,.64,.26,86,sleeve,.1)
    for i in range(84):
        x=rnd(-32,32);z=rnd(-165,-80)
        if abs(x)>29 or z< -160:
            box(x,-2.14,z,rnd(.07,1.3),.014,rnd(.031,.15),buff if i%2 else ivory,0,(0,rnd(.2,1.5),0))
    parent=mount(obj('Woven loop',None),(49.4,435.2,1237.6),(.05,.026,.368))
    parent.scale=(.9,.9,.9)
    for item in set(sc.objects)-prev-{parent}:item.parent=parent
    return parent
def insert9():
    shore();rain();badge=tag()
    view((222,101,1166),(69,437,1154),39,(49,433,1129),10.5)
    area('Side window',(-350,103,1320),(48,434,1130),620,380,5,(.75,.86,1.))
    area('Cabin bounce',(361,169,1190),(48,434,1130),248,207,2.24,(1.,.852,.67))
    area('Overcast strip',(-222,550,1360),(48,434,1130),178,48,2,(.74,.83,1.))
    return badge
def render(shot,fn):
    (out/str(shot)).mkdir(exist_ok=True,parents=True)
    sc.render.filepath=str(out/str(shot)/(('proof-' if proof else '')+fn+'.jpg'))
    b.ops.render.render(write_still=True)
    depth=out/'10/depth-0001.png'
    if shot==10 and depth.exists():depth.replace(out/'10/depth.png')

def lettering(legend,x,y,z,size,m,condensed=True):
    g=b.data.curves.new('Legend','FONT');g.body=legend;g.size=.001*size
    g.align_x='CENTER';g.align_y='CENTER';g.resolution_u=4
    if condensed:
        face='/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'
        if Path(face).exists():g.font=b.data.fonts.load(face,check_existing=True)
    g.space_character=1.05
    g.materials.append(m)
    return mount(obj(legend,g),(x,y,z),(pi/2,0,0))
def wearline(x,y,z,width,n=53):
    # Lamp housings and removable panels lose paint first at their corners.
    for i in range(n):
        t=rnd(-1,1);x1=x+t*width/2
        if abs(t)<.57 and i%3:continue
        box(x1,y-rnd(.006,.062),z+rnd(-.58,.32),rnd(.15,3.12),.08,rnd(.042,.367),
            scratch if i%3 else black,0,(0,rnd(-.45,.45),0))
def control(x,label):
    cylinder(x,620.4,749,14.75,4,metal,.73)
    cylinder(x,618.35,749,14.18,2.8,steel,.39)
    cylinder(x,616.41,749,12.5,2.1,black,.14)
    cylinder(x,609.6,749,11.75,15,rubber,.9)
    for i in range(44):
        a=tau*i/44
        box(x+11.69*sin(a),610,749+11.69*cos(a),.913,11.75,.772,rubber,.28,(0,a,0))
    torus(x,603.,749,10.66,.37,metal)
    cylinder(x,602.5,749,9.76,2.05,rubber,.48)
    cylinder(x,601.48,749,8.58,.29,metal,.102)
    cylinder(x,601.19,749,8.21,.42,rubber,.18)
    a=.345 if x<0 else .973
    box(x+6.8*sin(a),600.85,749+6.8*cos(a),1.38,.45,7.8,ivory,.15,(0,a,0))
    for i in range(15):
        a=2.09-4.18*i/14
        if abs(i-7)<2:continue
        box(x+16*sin(a),621.28,749+16*cos(a),.41,.138,1.7 if i%2 else 1.025,ivory,.02,(0,a,0))
    lettering(label,x,621.37,765.75,4.6,ivory)
def vhf():
    global dial,amber
    paint=material('County enamel',(.013,.022,.019),.365,.31,.29)
    trim=material('Anodised edging',(.201,.178,.141),.28,.74,.18)
    ochre=material('Pushed switch',(.32,.067,.021),.34,.07,.19)
    box(0,684,749,201,112,64,rubber,4)
    box(0,628,749,198,6,60,trim,2.76)
    box(0,625.05,749,193.4,4.15,56,black,1.7)
    box(0,623.46,749,191.42,3.82,54.52,paint,1.18)
    box(0,622.16,775.1,188,.83,.53,metal,.17)
    box(0,621.4,773.32,187,.26,.37,ivory,.06)
    box(0,621.4,724.51,187,.35,.28,metal,.06)
    for s in (-1,1):
        for z in (726.55,770.41):
            fastener(s*90.32,621.45,z,1.56)
            torus(s*90.32,621.21,z,1.86,.25,black)
        box(s*93,665,789,11,58,28,metal,1.12)
        box(s*93,635,789,11,4,25,rubber,1.08)
        fastener(s*93,633,792,2.52)
    for i in range(27):box(-78+6*i,665,780.93,2.94,36,.95,black,.39)
    box(-26,621.52,754,74.96,2.72,33.46,metal,1.24)
    box(-26,620,754,73.88,2.21,32.44,black,.86)
    dial=decal(-26,618.88,754,72,30,(528,8,464,168),.000001,name='County 4 backlight').data.materials[0]
    color(dial,'Roughness').default_value=.24
    color(dial,'Coat Weight').default_value=.84;color(dial,'Coat Roughness').default_value=.112
    box(-26.62,618.44,759.25,.58,.35,12.4,ochre,.11)
    for dx in (-1,1):box(-26+36.31*dx,618.8,754,.89,.86,30.11,metal,.32)
    for dz in (-1,1):box(-26,618.8,754+15.2*dz,72.8,.86,.81,metal,.27)
    amber=material('Dial bulbs',(1.,.25,.033),.22,.1)
    for x in (-53,10):
        cylinder(x,620.5,731.5,2.44,3,steel,.21)
        cylinder(x,618.74,731.5,1.81,1.6,black,.24)
        cylinder(x,617.84,731.5,1.43,1.3,amber,.57)
    for i,x in enumerate((-39,-21,-3)):
        box(x,620.54,731,15.43,2.78,7.55,black,.58)
        box(x,617 if i else 619,731,13.6,7,6.41,ochre if not i else rubber,.78)
        box(x,613.47 if i else 615.47,731,8.53,.26,.94,ivory if not i else metal,.12)
    box(37.1,621.43,750,41.62,1.1,34.56,black,.43)
    for x in range(9):
        box(19+4.5*x,620.37,750,2.191,3.14,32.72,trim,.59)
        box(19+4.5*x,618.85,750,1.37,.58,31.54,paint,.23)
    for zz in range(8):
        box(37,620.74,736.2+zz*3.8,40,.42,.29,rubber,.13)
    control(-78.75,'VOL');control(76,'SQL')
    lettering('M E R E    /    4 1 7',37,621.32,729.73,4.26,ivory)
    cylinder(-83,620.,726.58,5.57,5,steel,.56)
    cylinder(-83,614.12,726.58,4.42,8.68,black,.55)
    for i in range(6):cylinder(-83,610.12-i*1.14,726.58,4.-i*.167,.67,rubber,.27)
    wearline(0,621.37,772.98,181)
    wearline(-26,618.25,769.37,72,n=32)
    wearline(3,621.23,724.38,174,n=61)

def handset():
    # Heavy cast handset at the left of the county receiver, and a coiled lead.
    grille=material('Handset grille',(.068,.065,.057),.41,.36,.19)
    red=material('PTT button',(.239,.051,.019),.33,.1,.24)
    box(-147,667,844,44,41,51,metal,4)
    holder=set(sc.objects)
    box(0,0,0,65,43,81,rubber,11)
    box(0,-9,0,65.3,4,75,metal,1.86)
    box(0,-12,0,64.9,21,81.2,rubber,8.8)
    for i in range(7):
        box(0,-22.47,-12+i*4.6,42,.84,2.7,black,.367)
        box(0,-22.84,-13.77+i*4.6,42,.9,.938,grille,.31)
    box(-30,-4,0,8,16,33,red,2.64)
    for i in range(7):box(-34,-4,-13+i*4.3,1.1,12,1.83,red,.47)
    grip=mount(obj('Handset cradle',None),(-147,630,846),(.06,-.146,.19))
    for o in set(sc.objects)-holder-{grip}:o.parent=grip
    lead=[(-141,629,810),(-141,626,798)]
    for i in range(13*20+1):
        t=i/(13*20)
        lead.append((-148+21*t+7.41*sin(t*tau*13),622+7.48*cos(t*tau*13),791-135*t))
    lead.extend([(-120,625,636),(-113,623,631),(-102,619,639),(-91,599,669),(-81,595,701),(-81,596,718),(-83,599,724),(-83,603,726)])
    cord(lead,2.37,rubber)
def key(m,at,tilt,yaw,length):
    prev=set(sc.objects)
    # Warded shaft, machined shoulder, rolled bow and light-catching bevels.
    torus(0,0,0,6.73,2.37,m)
    profile=[(-4,-4.55),(-5,-8.83),(-4.92,-10.),(-2.62,-10.),(-2.62,-length+1.3),(-1.6,-length),(.74,-length),(3.31,-length+2.23),(2.2,-length+3.38),(.29,-length+4.68),(2.91,-length+6.17),(2.91,-length+7.05),(1.42,-length+8.14),(1.28,-length+9.08),(3.3,-length+10.27),(3.3,-length+12.18),(.87,-length+13.39),(3.34,-length+15.18),(3.34,-10.),(5.13,-10.),(5.13,-8.2),(3.57,-4.57)]
    N=len(profile)
    pts=[mm(x,y,z) for y in (-1.38,1.38) for x,z in profile]
    fs=[tuple(range(N)),tuple(range(2*N-1,N-1,-1))]+[(j,(j+N),((j+1)%N)+N,(j+1)%N) for j in range(N)]
    mesh('Machined key',pts,fs,m,.256)
    box(-.808,-1.43,-length*.5-4,.774,.333,length-10.67,metal,.142)
    box(-1.58,-1.53,-length*.5-4,.613,.52,length-11.31,m,.221)
    shank=mount(obj('Service keys',None),at,(.04,tilt,yaw))
    for o in set(sc.objects)-prev-{shank}:o.parent=shank
    return shank
def ignition():
    enamel=material('Key barrel',(.071,.043,.022),.43,.28,.15)
    cylinder(157,678,831,23,18,rubber,1.85)
    cylinder(157,668,831,19.4,7,steel,1.11)
    cylinder(157,664,831,16.2,5,enamel,.69)
    cylinder(157,661,831,12.6,4.31,steel,.87)
    cylinder(157,658.47,831,11.4,2.11,metal,.43)
    torus(157,657.68,831,10.17,.351,steel)
    cylinder(157,657.23,831,8.64,1.776,steel,.335)
    box(157,656.1,831,5.2,1.01,12.4,black,.45,(0,.1,0))
    box(157,649,831,3.46,20,9,brass,.21,(0,.1,0))
    box(157,635,831,25,23,12,rubber,3,(0,.084,0))
    for i in range(4):
        box(157,632+3.23*i,836.95,17,1.5,1.1,metal,.47,(0,.084,0))
    torus(164,629,819,12.21,1.29,steel,0,1.03)
    torus(164.91,629,819,12.22,.8,steel,0,1.03)
    key(brass,(160,625,802.5),.33,-.44,34.5)
    key(steel,(167.23,619.41,802),-.175,.04,38.1)
def fascia():
    fascia=material('Charcoal vinyl',(.021,.013,.009),.477,.05,.44)
    switch=material('Sun-faded ABS',(.045,.029,.018),.391,.1,.37)
    box(0,694,852,284,18,106,fascia,6)
    box(0,685,821,264,11,34,black,4)
    box(0,681,821,261,8,31,fascia,3)
    for i,x in enumerate((-111,-89,-50,-28,-6,24,46,68,107)):
        box(x,676.75,821,20,6,28,black,2)
        box(x,673.11,821,17,7,25,switch,2,(.211 if i%2 else -.136,0,0))
        box(x,668.5,821,17,3.22,4,rubber,1)
        lettering(('L','R','F','R','A','1','2','3','H')[i],x,667.6,827.2,5.8,ivory)
        box(x,668.69,813.1,4.3,.46,.84,metal,.12)
    box(-82,682,861,91,7,34,black,2.65)
    for z in (853,860,867):box(-82,677, z,84,3,1.55,metal,.49)
    for i in range(14):box(-119+i*5.78,684,862,3.634,13,30,rubber,1.324)
def dialPower(lit):
    gain=1. if lit else 0.
    color(dial,'Emission Strength').default_value=gain*6.8
    color(amber,'Emission Color').default_value=(1.,.113,.018,1.)
    color(amber,'Emission Strength').default_value=10*gain
    amber.cycles.emission_sampling='NONE'
    bulb.data.energy=.0038*gain
    telltale.data.energy=.0032*gain
def insert10():
    global bulb,telltale
    vhf();handset();ignition();fascia()
    view((-27,300,879),(19,639,772),33.7,(-15,619,755),5.45)
    area('Passenger window',(-350,476,1151),(3,635,763),415,325,5.4,(.50,.71,1.))
    area('Driver side',(439,395,968),(149,631,791),118,418,4.1,(.61,.782,1.))
    area('Lap bounce',(-42,304,701),(0,642,758),265,56,.15,(1.,.698,.46))
    area('Strip',(-163,574,951),(0,628,730),238,40,.66,(.78,.86,1.))
    bulb=area('Scale light',(-26,614,755),(-26,640,752),68,21,0.,(1.,.286,.043))
    telltale=area('Signal',(-53,613,732),(-53,639,731),8,6,0.,(1.,.127,.032))

def rangePass():
    sc.view_layers[0].use_pass_z=True
    sc.use_nodes=True
    t=sc.node_tree
    src=t.nodes['Render Layers']
    mapping=t.nodes.new('CompositorNodeMapRange')
    mapping.use_clamp=True
    # White at 27 cm, black at 53 cm, linear with camera Z.
    for i,a in enumerate((.27,.53,1.,0.)):mapping.inputs[i+1].default_value=a
    link(t,src.outputs['Depth'],mapping.inputs[0])
    file=t.nodes.new('CompositorNodeOutputFile')
    file.base_path=str(out/'10');file.file_slots[0].path='depth-'
    file.format.file_format='PNG';file.format.color_mode='BW';file.format.color_depth='16'
    file.file_slots[0].save_as_render=False
    link(t,mapping.outputs[0],file.inputs[0])

def cleanPlate(badge):
    # Re-expose only the portion previously obscured by the pass. The source
    # frame and inset share one projection, aperture, windscreen and random seed.
    import subprocess
    base=out/'9'
    for ob in badge.children:ob.hide_render=True
    r=sc.render
    r.use_border=r.use_crop_to_border=True
    r.border_min_x=.3125;r.border_max_x=.5625
    r.border_min_y=.125;r.border_max_y=1.
    r.image_settings.file_format='PNG'
    r.filepath=str(base/'uncovered.png')
    b.ops.render.render(write_still=True)
    subprocess.run([
        'ffmpeg','-v','error','-y','-filter_complex_threads','1',
        '-threads','1','-i',str(base/'0000.jpg'),'-threads','1','-i',r.filepath,
        '-filter_complex',f'[0:v][1:v]overlay=x={W*5//16}:y=0:format=rgb,format=yuvj444p',
        '-frames:v','1','-threads','1','-q:v','1',str(base/'clean.jpg')
    ],check=True)

def silhouette(badge):
    # Matte for the moving layer, ray-traced with the original camera.
    for ob in sc.objects:
        if ob.type=='LIGHT' or (ob.type=='MESH' and ob.name!='Vehicle_Body' and ob.parent!=badge):
            ob.hide_render=True
    for ob in badge.children:ob.hide_render=False
    r=sc.render;r.use_border=False;r.use_crop_to_border=False
    sc.cycles.samples=6;sc.cycles.max_bounces=0;sc.cycles.use_denoising=False
    sc.view_settings.view_transform='Raw';sc.view_settings.look='None';sc.view_settings.exposure=0.
    sc.world.use_nodes=False;sc.world.color=(0.,0.,0.)
    def solid(h):
        m=b.data.materials.new('Matte');m.use_nodes=True;t=m.node_tree
        shade=t.nodes.new('ShaderNodeEmission');shade.inputs[0].default_value=(h,h,h,1.)
        link(t,shade.outputs[0],t.nodes['Material Output'].inputs[0])
        m.cycles.emission_sampling='NONE'
        return m
    foreground,back=solid(1.),solid(0.)
    for ob in sc.objects:
        if ob.type=='MESH' and not ob.hide_render:
            ob.data.materials.clear()
            ob.data.materials.append(foreground if ob.parent==badge else back)
    r.image_settings.file_format='PNG';r.image_settings.color_mode='BW';r.filepath=str(out/'9/matte.png')
    b.ops.render.render(write_still=True)

if __name__=='__main__':
    shots=set(sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else set()
    if not shots or shots=={'.'}:
        shots={'9','10'} if proof else {'9','clean','matte','10'}
    if proof:
        shots.difference_update(('clean','matte'))
    if not (out/'9/atlas.png').is_file():
        raise FileNotFoundError('Run node tools/print/cabin-sheet.cjs to bake the county artwork.')
    if not Path('artifacts/archive/uploaded-car.glb').is_file():
        raise FileNotFoundError('Run node tools/patrol/unpack.mjs to unpack the game meshes.')
    if '9' in shots or 'clean' in shots or 'matte' in shots:
        setup(9);badge=insert9()
        if '9' in shots:render(9,'0000')
        if 'clean' in shots:
            sc.cycles.samples=int(os.getenv('SAMPLES',7))
            cleanPlate(badge)
        if 'matte' in shots:silhouette(badge)
    if '10' in shots:
        if not proof:
            W=int(os.getenv('WIDTH',1344));spp=int(os.getenv('SAMPLES',7))
        setup(10);insert10()
        if not proof:rangePass()
        if 'dark' not in shots:
            dialPower(True);render(10,'awake')
        if 'lit' not in shots:
            dialPower(False);render(10,'0000')
