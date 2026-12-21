"""Cycles plates for the Greywater title. Run from repository root, see README."""
import bpy as b, math, sys, os, json, random
from mathutils import Vector, Matrix, noise
from math import sin,cos,pi,tau,atan2,exp
from pathlib import Path
from bisect import bisect
root=Path.cwd()
sys.path[:0]=[str(root/'tools/print'),str(root/'tools/lowcloud')]
import cabin as car
out=root/'artifacts/lowcloud'
out.mkdir(exist_ok=True,parents=True)
assets=root/'public/assets'
car.setup(9)
sc,cam=car.sc,car.cam
R=sc.render
W=int(os.getenv('WIDTH',864))
H=W*9//16
R.resolution_x=W;R.resolution_y=H
R.image_settings.file_format='PNG';R.image_settings.color_mode='RGB'
R.image_settings.color_depth='8'
sc.cycles.samples=int(os.getenv('SAMPLES','4'))
sc.cycles.transparent_max_bounces=8
sc.cycles.use_adaptive_sampling=False
sc.cycles.max_bounces=4
sc.cycles.sample_clamp_direct=45
sc.cycles.sample_clamp_indirect=4
sc.view_settings.exposure=float(os.getenv('EV','-.76'))
rng=random.Random(1129)
uni=rng.uniform
V=Vector
b.data.objects['Wiper_A'].hide_render=b.data.objects['Wiper_B'].hide_render=True
def lt(t,output,input):
    t.links.new(output,input)
def node(t,what):
    return t.nodes.new('ShaderNode'+what)
def mat(name,col,rough=.57,metal=.0,light=0):
    return car.material(name,col,rough,metal,0,light)
def mesh(name,p,f,m):
    g=b.data.meshes.new(name)
    g.from_pydata(p,[],f);g.update()
    o=car.obj(name,g)
    if m:g.materials.append(m)
    return o
def cord(points,r,m,res=1):
    g=b.data.curves.new('profile','CURVE');g.dimensions='3D'
    g.bevel_depth=r;g.bevel_resolution=res
    s=g.splines.new('POLY');s.points.add(len(points)-1)
    for p,a in zip(s.points,points):p.co=(*a,1.)
    g.materials.append(m)
    return car.obj(m.name,g)
def plane(name,p,w,h,m,normal=(0,0,1)):
    o=mesh(name,[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],m)
    o.location=V(p)
    o.rotation_euler=V(normal).to_track_quat('Z','Y').to_euler()
    return o
def lens(x,y,z,r,depth,m,normal=(0,-1,0),ell=1):
    N=48 if depth<.1 else 14
    pts=[(r*cos(tau*i/N),r*ell*sin(tau*i/N),s*depth*.5) for s in [-1,1] for i in range(N)]
    faces=[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]+[tuple(range(N-1,-1,-1)),tuple(range(N,N*2))]
    o=mesh(m.name,pts,faces,None)
    o.location=(x,y,z)
    o.rotation_euler=V(normal).to_track_quat('Z','Y').to_euler()
    o.data.materials.append(m)
    return o
def beam(p,q,r,m):
    v=V(q)-V(p)
    return lens(*((V(p)+V(q))*.5),r,v.length,m,v)
def lamp(name,p,r,power,col):
    l=car.obj(name,b.data.lights.new(name,'POINT'));l.location=V(p)
    l.data.color=col;l.data.energy=power;l.data.shadow_soft_size=r
    return l
def grade(m,scale,strength=.23,relief=.006,detail=4):
    t=m.node_tree
    n=node(t,'TexNoise')
    lt(t,node(t,'NewGeometry').outputs['Position'],n.inputs[0])
    n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail
    g=node(t,'Bump');g.inputs['Strength'].default_value=strength;g.inputs['Distance'].default_value=relief
    lt(t,n.outputs[0],g.inputs['Height']);lt(t,g.outputs[0],car.color(m,'Normal'))
    return n.outputs[0]
def sky():
    t=sc.world.node_tree
    bg=t.nodes.get('Background')
    # The existing Poly Haven environment lights the coast. Darken the cloud
    # base and retain a break low over the sea, also visible in the road.
    hdr=next(n for n in t.nodes if n.type=='TEX_ENVIRONMENT')
    tc=node(t,'TexCoord');v=node(t,'VectorRotate');v.rotation_type='Z_AXIS'
    v.inputs['Angle'].default_value=2.15
    lt(t,tc.outputs['Generated'],v.inputs['Vector']);lt(t,v.outputs[0],hdr.inputs[0])
    base=next(n for n in t.nodes if n.type=='MIX_RGB')
    base.inputs[2].default_value=(.43,.625,.775,1.)
    bg.inputs[1].default_value=.61
    g=node(t,'SeparateXYZ');lt(t,tc.outputs['Generated'],g.inputs[0])
    n=node(t,'TexNoise');n.inputs['Scale'].default_value=3.1;n.inputs['Detail'].default_value=7
    n.inputs['Roughness'].default_value=.64
    stretch=node(t,'VectorMath');stretch.operation='MULTIPLY';stretch.inputs[1].default_value=(.95,1.3,2.35)
    lt(t,tc.outputs['Generated'],stretch.inputs[0]);lt(t,stretch.outputs[0],n.inputs[0])
    v=node(t,'MapRange');lt(t,n.outputs[0],v.inputs[0])
    for i,a in enumerate((.27,.8,.018,1.02)):v.inputs[i+1].default_value=a
    cloud=node(t,'VectorMath');cloud.operation='SCALE'
    lt(t,base.outputs[0],cloud.inputs[0]);lt(t,v.outputs[0],cloud.inputs['Scale'])
    fog=node(t,'MapRange');lt(t,g.outputs['Z'],fog.inputs[0])
    for i,a in enumerate((.0,.27,.92,0.)):fog.inputs[i+1].default_value=a
    mix=node(t,'MixRGB');lt(t,fog.outputs[0],mix.inputs[0]);lt(t,cloud.outputs[0],mix.inputs[1])
    mix.inputs[2].default_value=(.32,.373,.451,1)
    lt(t,mix.outputs[0],bg.inputs[0])
def cabin():
    # Reuse the car's original dial locations, add instrument lamps and
    # bezels. Keep the original upholstered surfaces and wheel in place.
    car.insert10();car.dialPower(True)
    for n in ['Passenger window','Driver side','Lap bounce','Strip']:
        b.data.objects[n].data.energy*=.19
    body=b.data.materials['Uploaded_body'];bs=car.bc(body)
    bs.inputs['Coat Weight'].default_value=.18;bs.inputs['Coat Roughness'].default_value=.27
    car.area('Cloud bounce',(-310,314,1295),(0,682,744),530,170,1.48,(.49,.72,1.))
    car.area('Instrument reflection',(360,680,883),(360,522,794),345,48,.118,(1.,.32,.06))
    metal=mat('Bezel metal',(.25,.23,.21),.29,.72)
    ivory=mat('Tungsten bulbs',(1.,.45,.098),.36,.12,1.3)
    pointer=mat('Needle',(1.,.162,.028),.21,.11,2.6)
    enamel=mat('Dial charcoal',(.0042,.006,.006),.45,.1)
    data=json.loads((assets/'uploaded-car-surfaces.json').read_text())['surfaces']
    for k in ['speedometer','tachometer','fuel']:
        s=data[k];r=s['radius']
        cv=lambda a:V((a[0],-a[2],a[1]))
        p,n,u,v=[cv(s[key]) for key in ['center','normal','u','v']]
        p+=n*.005
        lens(*p,r*1.04,.003,metal,n)
        p+=n*.002
        lens(*p,r,.002,enamel,n)
        p+=n*.0014
        count=60 if k=='speedometer' else 30
        def at(i,f):
            a=pi*1.245-1.49*pi*i/count
            return p+(cos(a)*u+sin(a)*v)*r*f
        for i in range(count+1):
            cord([at(i,.83 if i%5 else .71),at(i,.9)],.00033 if i%5 else .00085,ivory,0)
            if i%5==0 and k=='speedometer':
                t=b.data.curves.new('Speed','FONT');t.body=str(i*2);t.align_x='CENTER';t.align_y='CENTER';t.size=.008
                text=car.obj('Scale',t);text.location=at(i,.558)
                text.rotation_euler=Matrix([u,v,n]).transposed().to_euler();t.materials.append(ivory)
        cord([p+n*.0009,at(0 if k=='speedometer' else 6,.78)+n*.0009],.0011,pointer)
        lens(*(p+n*.0013),.004,.003,metal,n)
    # Radio display, fine tuning scale and warm bleed from the old filament bulbs
    p=V((.002,.712,.932))
    plane('Tuner',p,.143,.027,enamel,(0,-1,.26))
    for i in range(31):
        x=-.061+i*.0042
        cord([(x,.709,.93),(x,.709,.937 if not i%5 else .934)],.0004,ivory,0)
    cord([(-.062,.709,.929),(.066,.709,.929)],.00045,ivory,0)
    cord([(.013,.708,.923),(.013,.708,.941)],.00085,pointer,1)
    lamp('Tuner light',(.04,.688,.912),.024,.023,(1,.31,.072))
    car.view(tuple(float(x) for x in os.getenv('EYE','153,-116,1167').split(',')),(-340,3300,1065),float(os.getenv('LENS','22.8')),(160,3500,1040),12)
    cam.data.dof.use_dof=False
    sc.view_layers[0].use_pass_z=True

def mirror():
    import bmesh
    # Replace only the stock mirror group and its joint. A flat display is
    # inserted here by the live renderer. Cycles sees a silvered prism.
    shell=b.data.objects['Vehicle_Body']
    bm=bmesh.new();bm.from_mesh(shell.data)
    def original(q):
        return abs(q.x)<.142 and 1.223<q.z<1.343 and .394<q.y<.466
    old=[v for v in bm.verts if original(shell.matrix_world@v.co)]
    bmesh.ops.delete(bm,geom=old,context='VERTS')
    bm.to_mesh(shell.data);bm.free()
    for light in b.data.objects:
        if light.type=='LIGHT' and light.data.type=='AREA':
            light.visible_glossy=False
    body=car.material('Textured mirror housing',(.027,.024,.022),.52,.05,.54)
    surround=car.material('Seal',(.009,.009,.008),.46,.19,.24)
    lip=mat('Silver edge',(.125,.15,.16),.23,.68)
    face=mat('Smoked night prism',(.74,.80,.87),.026,1.)
    center=V((0,.476,1.329))
    aim=V((-.087,-3.2,1.293))
    normal=((cam.location-center).normalized()+(aim-center).normalized()).normalized()
    u=V((0,0,1)).cross(normal).normalized()
    u=Matrix.Rotation(-.026,3,normal)@u
    v=normal.cross(u)
    def point(x,y,z):return center+u*x+v*y+normal*z
    def rim(width,height,r,z):
        p=[]
        for i in range(4):
            a=pi*.5*i
            cx=(width*.5-r)*(1 if i==0 or i==3 else -1)
            cy=(height*.5-r)*(1 if i<2 else -1)
            for k in range(11):
                ang=a+pi*k/20
                p.append(point(cx+r*cos(ang),cy+r*sin(ang),z))
        return p
    p=[];f=[]
    profile=[(.169,.033,.014,-.031),(.207,.051,.016,-.023),
             (.217,.058,.014,-.010),(.218,.059,.013,-.004),
             (.217,.058,.013,.001),(.214,.056,.012,.0025),
             (.207,.049,.010,.0027),(.205,.047,.009,.002),
             (.204,.046,.009,-.0005),(.202,.044,.008,0)]
    for j,args in enumerate(profile):
        ring=rim(*args);n=len(ring);p.extend(ring)
        if j:
            for i in range(n):
                k=(i+1)%n
                f.append(((j-1)*n+i,(j-1)*n+k,j*n+k,j*n+i))
    ob=mesh('Moulded rearview',p,f,body)
    ob.data.materials.append(surround);ob.data.materials.append(lip)
    for i,poly in enumerate(ob.data.polygons):
        poly.use_smooth=True
        poly.material_index=2 if i>=8*n else 1 if i>=6*n else 0
    # A separate planar face avoids a bulged reflection at the bevel.
    mesh('Silvered glass',ring,[tuple(range(n))],face)
    cord(rim(.218,.059,.013,-.004)+[rim(.218,.059,.013,-.004)[0]],.00048,surround)
    # Angled joint and day/night lever. Hide the stem in the top seal.
    joint=point(0,0,-.027)
    stud=V((.011,.481,1.387))
    beam(joint,stud,.0065,body)
    beam(stud,(.018,.454,1.433),.005,surround)
    beam(stud-V((.008,0,0)),stud+V((.008,0,0)),.0086,body)
    car.box(18,455,1420,34,22,29,body,4.5,(.31,0,0))
    beam(point(0,-.025,-.009),point(0,-.033,-.006),.004,surround)
    tab=car.box(*[c*1000 for c in point(0,-.034,-.006)],21,13,4.8,body,1.7)
    tab.rotation_euler=Matrix([u,-normal,v]).transposed().to_euler()

raw=json.loads((out/'coast.json').read_text())
index=int(os.getenv('START','80'))
here=raw[index]
a,b0=raw[index-1],raw[index+1]
ang=atan2(b0['x']-a['x'],a['z']-b0['z'])
pitch=(b0['h']-a['h'])/(b0['s']-a['s'])
# Transform the atlas to the parked car's road frame.
def sample(r):
    x,y=r['x']-here['x'],here['z']-r['z']
    return (x*cos(ang)-y*sin(ang)+1.93,x*sin(ang)+y*cos(ang),r['h']-here['h']-pitch*(r['s']-here['s']))
points=list(map(sample,raw))
ys=[p[1] for p in points]
def pos(y,d=0,z=0):
    k=max(1,min(len(points)-1,bisect(ys,y)))
    p,q=points[k-1],points[k];s=(y-p[1])/(q[1]-p[1])
    return V((p[0]+(q[0]-p[0])*s+d,y,p[2]+(q[2]-p[2])*s+z))
def band(name,d1,d2,z,m,start=-150,end=287):
    p=[];f=[]
    for i in range(start,end+1):
        j=len(p)
        for d in [d1,d2]:p.append(pos(i,d,z))
        if j:f.append((j-2,j-1,j+1,j))
    return mesh(name,p,f,m)
def terrain():
    ink=mat('Pooled water',(.026,.035,.042),.126)
    grade(ink,5,.71,.024)
    paint=mat('Chalk',(.59,.56,.45),.39)
    grade(paint,12)
    verge=mat('Wet verge',(.029,.035,.016),.65)
    road=band('Asphalt',-4.3,4.3,0,ink)
    paving(ink)
    band('Land',-5.95,10,-.05,verge)
    for d in [-3.79,3.79]:band('Fog line',d-.054,d+.054,.007,paint)
    for i in range(-145,280,10):band('Centre',-.055,.055,.008,paint,i,i+4)
    pole=mat('Lamp standard',(.043,.048,.045),.42,.8)
    galv=mat('Worn rail',(.198,.197,.181),.38,.82)
    grade(galv,20,.25,.001)
    marker=mat('Road studs',(.9,.73,.45),.26,0,.63)
    for i in range(4,136,12):
        for sign in [-1,1]:
            d=4.82*sign
            q=pos(i,d,.81)
            plane('Cat eye',q,.074,.112,marker,(.27,-1.,0))
            beam(q-V((.025,0,.144)),q+V((.025,0,.071)),.013,pole)
    for i in range(1,173,4):
        for sign in [-1,1]:
            p=pos(i,4.82*sign,.638)
            lens(*p,.017,.082,galv,(1,0,0))
    for h in [.477,.811]:
        cord([pos(i,-4.82,h) for i in range(-6,160,2)],.012,galv)
    light=mat('Lamp lens',(1,.42,.076),.25,0,48)
    for d in [-4.82,4.82]:
        for i in range(-144,233,4):beam(pos(i,d,-.15),pos(i,d,.83),.072,galv)
        profile=[(0,.47),(-.074,.534),(-.074,.578),(0,.63),(0,.675),(-.074,.73),(-.074,.763),(0,.837)]
        for (e,z),(f,q) in zip(profile,profile[1:]):
            p=[];faces=[]
            for i in range(-146,235,2):
                k=len(p);p.extend([pos(i,d+e,.01+z),pos(i,d+f,.01+q)])
                if k:faces.append((k-2,k-1,k+1,k))
            mesh('W beam',p,faces,galv)
    for i in range(-116,255,27):
        beam(pos(i,5.52),pos(i,5.52,6.24),.079,pole)
        cord([pos(i,5.52,5.65),pos(i,5.43,5.97),pos(i,5.10,6.17),pos(i,4.6,6.24),pos(i,3.51,6.24)],.052,pole)
        if i>-116:
            cord([pos(i-27+27*s/32,5.46,5.2-2.9*(s/32)*(1-s/32)) for s in range(33)],.016,pole,0)
        p=pos(i,3.50,6.19);lens(*p,.32,.115,pole,ell=.67)
        lens(*(p-V((0,0,.083))),.235,.07,light,ell=.63)
        lamp('Sodium',p-V((0,0,.2)),.28,1940,(1.,.43,.115))
    ocean=mat('Seawater',(.023,.047,.062),.25,.12)
    grade(ocean,.52,.85,.78)
    plane('Sea',(-1500,6300,-30),16400,14800,ocean)
    rock=mat('Rock',(.039,.052,.059),.74)
    p=[];f=[]
    for i in range(-6,280):
        for j in range(19):
            k=len(p)
            x=j*1.95
            p.append(pos(i,7+x,-.1+x*(.27+.23*sin(i*.147)+.55*abs(noise.noise((i*.12,x*.095,.29))))+uni(-.6,.6)))
            if j and i>-6:f.append((k-20,k-19,k,k-1))
    mesh('Cut',p,f,rock)
    for j in range(4):
        m=mat('West coast',tuple((.19+.047*j)*v for v in (.54,.75,1)),.8,0,.88)
        p=[];f=[]
        for i in range(-710,660):
            span=i+65*j
            y=425+115*j
            top=(abs(noise.noise((i*.005,j*4.,1.)))**1.4*97+noise.noise((i*.029,j*3.,.32))*12+uni(-1.65,1.65)+41)*min(1,max(0,(span+193)*.0056))-min(56,max(0,-span-136)*.52)
            p.extend([(i,y,-67),(i,y,top)])
            k=len(p)
            if i>-500:f.append((k-4,k-3,k-1,k-2))
        mesh('Distant bluffs',p,f,m)

def paving(m):
    t=m.node_tree
    place=node(t,'VectorMath');place.operation='SCALE';place.inputs['Scale'].default_value=.2
    lt(t,node(t,'NewGeometry').outputs['Position'],place.inputs[0])
    def sample(name):
        n=node(t,'TexImage');n.image=b.data.images.load(str(assets/('road-pbr/'+name+'.webp')))
        if name!='color':n.image.colorspace_settings.name='Non-Color'
        lt(t,place.outputs[0],n.inputs[0])
        return n.outputs[0]
    a=node(t,'VectorMath');a.operation='MULTIPLY';a.inputs[1].default_value=(.29,.36,.38)
    lt(t,sample('color'),a.inputs[0]);lt(t,a.outputs[0],car.color(m))
    n=node(t,'NormalMap');n.space='WORLD';n.inputs['Strength'].default_value=.42
    lt(t,sample('normal'),n.inputs['Color'])
    bump=next(n for n in t.nodes if n.type=='BUMP')
    lt(t,n.outputs[0],bump.inputs['Normal'])
    scuff=node(t,'MapRange')
    lt(t,sample('surface'),scuff.inputs[0])
    for i,a in enumerate((.11,.89,.066,.255)):scuff.inputs[i+1].default_value=a
    lt(t,scuff.outputs[0],car.color(m,'Roughness'))
def copse():
    b.ops.import_scene.gltf(filepath=str(root/'artifacts/archive/living-pine.glb'))
    trees=[b.data.objects[k+' medium'] for k in ('bark','canopy')]
    for k in ['bark','canopy']:
        for lod in ['high','medium']:b.data.objects[k+' '+lod].hide_render=True
    def tree(p,size):
        yaw=Matrix.Rotation(uni(0,tau),4,'Z')
        transform=Matrix.Translation(p)@yaw@Matrix.Rotation(uni(-.07,.07),4,'Y')@Matrix.Diagonal(V((size*.68,size*.68,size,1.)))
        for o in trees:
            ob=car.obj('Windbreak',o.data)
            ob.matrix_world=transform@o.matrix_world
    for i in range(255):
        y=uni(6,180);x=uni(1,16)
        z=x*(.27+.23*sin(y*.147)+.45*abs(noise.noise((y*.12,x*.095,.29))))-1.75
        tree(pos(y,x+7,z),uni(.62,2.15))
    # Cliff shoulder and the lower headland use the same profile for
    # planting and modelling, with the trees rooted below the surface.
    m=mat('Shale',(.059,.065,.053),.82)
    grade(m,1.4,.66,.076)
    def shelf(y,x):
        slope=.47+.17*sin(y*.121)+.08*cos(y*.079)
        return -.3-x*slope+noise.noise((x*.3,y*.1,1.2))*.8
    p=[];f=[]
    for y in range(-5,300):
        for i in range(39):
            x=i*1.36;k=len(p)
            p.append(pos(y,-5.1-x,shelf(y,x)))
            if i and y>-5:f.append((k-40,k-39,k,k-1))
    mesh('Basalt coast',p,f,m)
    for i in range(160):
        y=uni(54,221)
        x=uni(0,33)
        tree(pos(y,-5.1-x,shelf(y,x)-1.57),uni(.48,1.34))
    for i in range(19):
        y=uni(6,48);x=uni(2,16)
        tree(pos(y,-5.1-x,shelf(y,x)-1.32),uni(.39,.74))
    def fell(x,y):
        return (12+16*sin(.014*x+2.1)+noise.noise((x*.024,y*.019,.6))*22+noise.noise((x*.052,y*.065,.8))*4
                +min(0,x+48)*.38-min(0,y-281)*-.51)
    p=[];f=[]
    for j in range(66):
        y=180+4*j
        for i in range(140):
            x=-214+i*3;k=len(p)
            p.append((x,y,fell(x,y)))
            if i and j:f.append((k-141,k-140,k,k-1))
    mesh('Scarp',p,f,m)
    for i in range(1080):
        x=uni(-138,203);y=uni(240,365)
        z=fell(x,y)-3.9
        if z>2:tree(V((x,y,z)),uni(.56,1.63))
    for i in range(222):
        x=uni(0,25);y=uni(16,95)
        tree(pos(y,-5.1-x,shelf(y,x)-1.2),uni(.34,.7))
    for i in range(120):
        y=uni(5,54);x=uni(0,4)
        tree(pos(y,6+x,uni(-1.5,-.13)),uni(.19,.53))
    # A scatter of low broken basalt outcrops and evergreen scrub below
    # the road. Pin the tall crowns to the exposed rim instead of the sea.
    for i in range(260):
        y=uni(20,75)
        x=uni(0,22)
        base=pos(y,-5.23-x,shelf(y,x)-.53)
        p=[];f=[]
        h=uni(.28,1.64)
        for j in range(4):
            for k in range(7):
                a=k*tau/7
                r=uni(.57,1.16)*h*(1-j*.159)
                p.append(base+V((r*cos(a),r*sin(a),j*.53*h+uni(-.24,.24))))
                if j:
                    q=7*j+k;s=7*j+(k+1)%7
                    f.append((q-7,s-7,s,q))
        f.append(tuple(range(21,28)))
        mesh('Whinstone',p,f,m)
    for i in range(7):
        y=uni(8,34);x=uni(3.8,7.9)
        tree(pos(y,-5.1-x,shelf(y,x)-2.31),uni(.39,.84))
    # Parking lights bind the pale hood to the wet road just outside.
    for x in [-.59,.59]:
        light=car.obj('Dipped',b.data.lights.new('Dipped','SPOT'))
        light.data.energy=94;light.data.spot_size=1.19;light.data.spot_blend=.77
        light.data.color=(1,.849,.635);light.location=(x,2.37,.64)
        light.rotation_euler=V((x*.094,1,-.085)).to_track_quat('-Z','Y').to_euler()
        light.data.shadow_soft_size=.14
    # Give the glass a real return view of the same road beyond the back seat.
    for i in range(89):
        y=uni(-117,-8)
        tree(pos(y,uni(7.2,19) if i%3 else -uni(9,15),-1.1),uni(.41,1.55))
sky();cabin();mirror();terrain();copse()
if os.getenv('CROP'):
    R.use_border=R.use_crop_to_border=True
    R.border_min_x=.20;R.border_max_x=.63
    R.border_min_y=.725;R.border_max_y=1

b.context.view_layer.update()
print('Camera',cam.location,cam.data.lens,'point on road',pos(20))
if os.getenv('EXPORT'):
    import linkage
    linkage.export(str(out/'arms.json'),cam,W,H)
if os.getenv('SAVE'):
    b.ops.wm.save_as_mainfile(filepath=os.getenv('SAVE'))
if os.getenv('DEPTH'):
    sc.use_nodes=True
    nt=sc.node_tree
    source=next(n for n in nt.nodes if n.type=='R_LAYERS')
    depth=nt.nodes.new('CompositorNodeOutputFile');depth.base_path=str(out)
    depth.file_slots[0].path='distance'
    depth.format.file_format='OPEN_EXR'
    depth.format.color_depth='32'
    lt(nt,source.outputs['Depth'],depth.inputs[0])
R.filepath=str(out/(os.getenv('TAKE','scout')+'.png'))
b.ops.render.render(write_still=True)
