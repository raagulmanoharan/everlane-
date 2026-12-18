"""1978. Dawn ride above the inlet. Run Blender 4.3 -b -t 1 -P tools/print/bikes.py --"""
import sys, os, bpy, numpy as np, random
from pathlib import Path
from math import pi, sin, cos, sqrt, atan, atan2, tau
from mathutils import Vector, Matrix, noise
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'patrol'))
import plates as p

out = Path('artifacts/print/1').resolve()
out.mkdir(parents=True, exist_ok=True)
rand = random.Random(62755)
U = rand.uniform
def tex(name, tint, image, scale, bump=.013, gloss=.85):
    m=p.mat(name,tint,gloss,image,scale)
    b=next(n for n in m.node_tree.nodes if n.type=='BUMP')
    b.inputs['Distance'].default_value=bump
    return m

def nx(x,y,z=.47):
    return noise.noise((x,y,z),noise_basis='PERLIN_ORIGINAL')

def ridges(x,y):
    return nx(x*.107,y*.107)+.48*nx(x*.211,y*.209)+.21*nx(x*.48,y*.49)+.093*nx(x*.97,y*.96)

def centre(y):
    return 9.5*(cos(y*.043)-1.)+2*(cos(y*.073)-1.)
def grade(y):
    return -.052*y+.26*sin(y*.095)
def edge(y,s):
    return s*(2.76+.036*nx(13.02,y*1.7)+.064*nx(4.65,y*.31))
def cross(y,d):
    return grade(y)+.022*(1-(d/2.76)**2)

def roadway():
    tarmac=tex('Weathered asphalt',(.24,.245,.25),'road-pbr/color.webp',.128,.004)
    scree=tex('Crushed stone',(.245,.293,.327),'road-gravel.jpg',.48,.018)
    bone=tex('Chalk paint',(.93,.90,.74),'road-pbr/color.webp',.77,.007)
    v=[]; f=[]
    for j in range(-180,1321):
        y=j*.1
        a=centre(y)
        l,r=edge(y,-1),edge(y,1)
        for k,d in enumerate((l-.49,l,-1.6,0.,1.6,r,r+.49)):
            v.append((a+d,y,cross(y,d)))
            if j>-180 and k:
                g=len(v)-1
                f.append((g-8,g-7,g,g-1))
    o=p.mesh('Crowned carriageway',v,f,tarmac)
    o.data.materials.append(scree)
    for i,face in enumerate(o.data.polygons):
        face.use_smooth=True
        if i%6 in (0,5):face.material_index=1
    v=[];f=[]
    for stripe in range(-3,22):
        for j in range(35):
            y=stripe*6.3+.075*j+1.1
            for sign in (-1,1):
                v.append((centre(y)+sign*U(.039,.056),y,cross(y,0)+.002))
            g=len(v)-1
            if j:f.append((g-3,g-2,g,g-1))
    p.mesh('Old centre stripe',v,f,bone)

def bank(y,d):
    # d = signed lateral distance from the carriageway edge
    u=abs(d)
    undulation=ridges(d,y)
    rough=(.12*nx(d*2.7,y*2.3)+.071*nx(d*5.6,y*4.8))
    if d<0:
        incline=-.70*max(0.,u-1.03)-.016*u*u
        crest=.085+.29*sin(y*.29)
        return grade(y)-.02+incline+min(1,u*.8)*(crest+rough+(.38+.087*u)*undulation)
    crest=.14+.68*sin(y*.17+.9)
    incline=.235*u+.052*u*sin(.086*y)+min(u*.3,4)*nx(d*.038,y*.047)
    return grade(y)-.03+incline+min(1,u*.8)*(crest+rough+(.44+.113*u)*undulation)

def moor():
    turf=tex('Summer heath',(.22,.267,.135),'grass.jpg',.119,.043)
    earth=tex('Dried bracken',(.293,.249,.113),'meadow-turf.jpg',.22,.03)
    for s in (-1,1):
        v=[];f=[];typ=[]
        for j in range(-60,493):
            y=j*.271
            for k in range(121):
                a=.317+.13*k+.00227*k*k
                d=s*a
                x=centre(y)+s*2.76+d
                z=bank(y,d) if k else grade(y)-.076
                v.append((x,y,z))
                if j>-60 and k:
                    g=len(v)-1
                    ix=(g-122,g-121,g,g-1)
                    f.append(ix if s==1 else ix[::-1])
                    typ.append(nx(x*.22,y*.23)+.61*nx(x*.49,y*.51))
        o=p.mesh('Hillside',v,f,turf)
        o.data.materials.append(earth)
        o.data.materials.append(stone)
        o.data.update()
        for face,n in zip(o.data.polygons,typ):
            face.use_smooth=True
            face.material_index=2 if face.normal.z<.73+n*.12 else (1 if n>.41 else 0)

def tableland():
    # Terrarium survey from High Pass. See Elsewhere/assets/highlands/Attribution.md.
    source=Path('../Elsewhere/assets/glencoe.npy')
    dem=np.load(source) if source.exists() else None
    green=tex('Far hills',(.14,.177,.109),'grass.jpg',.025,.24)
    v=[];f=[]
    for j in range(390):
        y=99+j*1.26
        for i in range(450):
            x=-460+i*1.38
            h=float(dem[258+j,80+i]) if dem is not None else 420*nx(x*.004,y*.004)
            z=-16+((h-105)*.073+2.8*ridges(x*.27,y*.27)+3*nx(x*.024,y*.026))*min(1,j*.009)
            z-=max(0,-x-57)*.13
            v.append((x,y,z))
            g=len(v)-1
            if i and j:f.append((g-451,g-450,g,g-1))
    o=p.mesh('Across the sound',v,f,green)
    o.data.materials.append(stone)
    o.data.update()
    for face in o.data.polygons:
        face.use_smooth=True
        if face.normal.z<.81:face.material_index=1

def slab(v,f,x,y,z,l,w,h,r):
    """Bevel a broken rock along its bedding plane. Adjacent blocks share dip."""
    b=len(v)
    corners=((1,.66),(.78,1),(-.71,1),(-1,.76),(-1,-.53),(-.72,-1),(.66,-1),(1,-.69))
    for a,t in ((.94,-1),(1,.48),(.78,1)):
        for c,d in corners:
            u=(c*a+U(-.17,.17))*l
            q=(d*a+U(-.11,.11))*w
            v.append((x+u*cos(r)-q*sin(r),y+u*sin(r)+q*cos(r),z+h*(t+U(-.28,.25))+.28*u-.12*q))
    for i in range(8):
        for j in (b,b+8):
            n=j+(i+1)%8
            f.append((j+i,n,n+8,j+i+8))
    f.append(tuple(range(b+16,b+24)))
    f.append(tuple(range(b+7,b-1,-1)))
def headland():
    sea=p.water(-6.7,-212,640,2400,2300,.236)
    water=sea.data.materials[0].node_tree.nodes['Principled BSDF']
    water.inputs[0].default_value=(.039,.119,.179,1.)
    v=[];f=[]
    # A long spur approaches the water in bands of progressively smaller talus.
    for j in range(120):
        y=51+j*.38
        for i in range(241):
            x=-116+i*.5
            height=-4.2+1.8*ridges(x*.61,y*.63)+2*nx(x*.24,y*.31)+.048*x
            height-=.037*(y-72+.12*x)**2+.037*max(0.,-x-87)**2
            height+=1.1*nx(x*.86,y*.71)
            v.append((x,y,height))
            g=len(v)-1
            if i and j:f.append((g-242,g-241,g,g-1))
    tidal=tex('Tidal basalt',(.084,.112,.15),'rock-face.jpg',.124,.19)
    o=p.mesh('Fissured ledges',v,f,tidal)
    for face in o.data.polygons:face.use_smooth=True
    v=[];f=[]
    for i in range(178):
        x=U(-64,-14);y=U(58,71)
        s=U(.38,2.07)
        slab(v,f,x,y,-7.18+s*.21,s,s*U(.38,1.22),s*U(.23,.67),U(-.1,.51))
    o=p.mesh('Breaker rocks',v,f,tidal)
    for poly in o.data.polygons:poly.use_smooth=True
    # Shallow wavelets catch the sun around the low reef.
    v=[];f=[]
    for j in range(1092):
        x=U(-71,-8);y=U(15,68)
        z=-6.685+U(0,.015)
        width=U(.12,1.15)*(1.0 if 56<y<64 else .37)
        h=U(.018,.132)*(1.0 if 56<y<64 else .28)
        n=len(v)
        v.extend(((x-width,y,z),(x,y-.079,z+h),(x+width,y-.26,z),(x,y-.08,z)))
        f.append((n,n+3,n+2,n+1))
    p.mesh('Whitecaps',v,f,p.mat('Spindrift',(.60,.67,.68)))
    v=[];f=[]
    for count in range(60):
        d=U(1.4,14)
        y=U(-6,91)
        orient=U(-.31,.14)
        for j in range(rand.randrange(4,17)):
            dd=d+U(-1.55,1.55)
            yy=y+U(-3,3)
            x=centre(yy)+dd+2.76
            h=bank(yy,dd)
            s=min(dd*.6,U(.18,1.24))
            if s>.08:slab(v,f,x,yy,h-s*.29,s,s*U(.49,1.4),s*U(.22,.72),orient)
    for i in range(840):
        y=U(-10,33)
        d=U(.38,1.71)*rand.choice([-1,1])
        r=U(.028,.173)
        slab(v,f,centre(y)+2.76*(1 if d>0 else -1)+d,y,bank(y,d)-.022,r,r*.75,r*.6,U(0,.29))
    o=p.mesh('Broken strata',v,f,stone)
    for face in o.data.polygons:face.use_smooth=True
    o.data.update()
    for e in o.data.edges:
        if e.vertices[0]//8 == e.vertices[1]//8 and rand.random()<.59:e.use_edge_sharp=True

def wall():
    v=[];f=[]
    for k in range(-21,117):
        y=k*.335
        if 7<y<14 or 31<y<36:continue
        x=centre(y)-3.48+.11*sin(y*.69)
        base=grade(y)-.05
        for j in range(rand.choice((3,3,4))):
            slab(v,f,x+U(-.043,.043),y+j*.075,base+.152*j,U(.17,.24),U(.169,.258),U(.08,.139),U(-.26,.28))
    wallstone=tex('Weathered dyke',(.315,.357,.409),'rock-face.jpg',.47,.031)
    o=p.mesh('Dry stone dyke',v,f,wallstone)
    for poly in o.data.polygons:poly.use_smooth=True
    for e in o.data.edges:
        if e.vertices[0]//8==e.vertices[1]//8:e.use_edge_sharp=True

def vegetation():
    mats=[p.mat('Bent grass',c) for c in ((.29,.236,.077),(.15,.153,.041),(.39,.286,.119),(.15,.11,.037))]
    for m in mats:
        v=[];f=[]
        for j in range(1390):
            s=rand.choice((-1,1));d=s*U(.28,4.55)
            y=U(-9,48);z=bank(y,d)-.092
            x=centre(y)+s*2.76+d
            h=U(.095,.48)
            for k in range(15):
                X=x+U(-.168,.168);Y=y+U(-.17,.17)
                l=U(.58,1.1)*h
                dx=l*U(-.75,.91);dy=l*U(-.56,.52)
                g=len(v)
                v.extend(((X-.012,Y,z),(X+.013,Y,z),(X+dx,Y+dy,z+l)))
                f.append((g,g+1,g+2))
        p.mesh('Grasses',v,f,m)
    # Preserve the albedo and alpha masks on all the leaf cards.
    trees=p.glb(p.out/'living-oak-a.glb')
    for obj in trees:obj.hide_render=True
    for d,y,s in [(-2.15,-3.17,.845), (9.1,36,.83), (7.05,41,.49), (11.4,38,.62), (13.2,36,.73), (15,42,.62)]:
        for obj in trees:
            if 'high' in obj.name:
                p.echo(obj,(centre(y)+d+(2.76 if d>0 else -2.76),y,(grade(y)+.11 if d<0 else bank(y,d)-.24)),.51+y*.1,s)

rig=[]
def outfit(bike,i):
    root,a,_,_=bike
    # Long hair behind the ear, a gathered hood, and a reflector under the saddle.
    oldhair=next(obj.data.materials[0] for obj in root.children if obj.name.startswith('Sphere'))
    anchor=p.point(a,'Head')
    hair=p.link('Hair',None);hair.parent=root;hair.location=anchor
    for j in range(41):
        theta=j*tau/41
        h=U(.059,.111)*(1.17 if i else 1.03)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6)
        lock=bpy.context.object
        lock.parent=hair
        lock.location=(.073*cos(theta),-.027+.070*sin(theta),.027+.053*sin(theta)+U(-.013,.014))
        lock.scale=(.022,.023,h)
        lock.rotation_euler=(U(-.43,.17),U(-.32,.31),0)
        lock.data.materials.append(oldhair)
        for poly in lock.data.polygons:poly.use_smooth=True
    for obj in tuple(root.children):
        if obj.name.startswith('Sphere'):
            obj.parent=hair
            obj.location-=anchor
    hood=p.mat('Anorak',(.41,.053,.012) if not i else (.034,.104,.26),.77)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12)
    obj=bpy.context.object
    obj.parent=root
    obj.scale=(.151,.068,.108)
    obj.rotation_euler.x=-.82
    obj.data.materials.append(hood)
    for poly in obj.data.polygons:poly.use_smooth=True
    for vert in obj.data.vertices:
        vert.co *= 1+U(-.1,.1)
    p.box(0,-.281,.732,.074,.019,.045,p.mat('Ruby glass',(.85,.034,.008),.17),.007).parent=root
    rig.append((hair,obj,[b.matrix_basis.copy() for b in a.pose.bones]))

def shift(root,a,i,phase,t):
    root.matrix_world=Matrix.Identity(4)
    bpy.context.view_layer.update()
    hair,hood,_=rig[i]
    # Counter the lean of the frame with the upper body as each pedal falls.
    p.aim(a,'Spine','Spine1',(-.078*sin(phase),.78+.094*cos(phase*2+i)+.113*i,.9))
    glance=(.216 if i else -.34)*sin(t*1.86-.4)
    p.aim(a,'Neck','Head',(glance,.24,1))
    hair.location=p.point(a,'Head')
    hair.rotation_euler=(.04*sin(phase*2),-.11*sin(phase),glance)
    hood.location=p.point(a,'Neck')+Vector((0,-.129,-.056))
    hood.rotation_euler.z=sin(phase)*.085
    for side,s in [('L ',-1),('R ',1)]:
        shoulder=p.point(a,side+'UpperArm')
        grip=Vector((s*.245,.218,.927))
        elbow=(grip+shoulder)*.5+Vector((s*.062,-.095,-.063+.018*s*sin(phase)))
        p.aim(a,side+'UpperArm',side+'Forearm',elbow-shoulder)
        p.aim(a,side+'Forearm',side+'Hand',grip-p.point(a,side+'Forearm'))
        p.aim(a,side+'Hand',side+'Finger1',(0,1,-.63))

def ride(group,t):
    for i,(root,a,crank,wheels) in enumerate(group):
        phase=t*(7.34-.68*i)+i*2.7
        s=.87+.047*i
        y=t*(4.13+.42*i)+i*.59
        for bone,basis in zip(a.pose.bones,rig[i][2]):bone.matrix_basis=basis
        p.pedal(group[i],(phase-i*2.7)/6.45,i)
        shift(root,a,i,phase,t)
        for wh in wheels:wh.rotation_euler.x=-y/(.317*s)
        d=-2.08+1.27*i+.085*sin(t*3+i)+.05*cos(phase)
        x=centre(y)+d
        body=next(o for o in a.children if o.name.startswith('Driver_Body'))
        cutoff=next(n for n in body.material_slots[0].material.node_tree.nodes if n.type=='MATH' and n.operation=='GREATER_THAN')
        cutoff.inputs[1].default_value=cross(y,d)+.78*s
        yaw=-atan2(centre(y+.17)-centre(y),.17)
        slope=atan((grade(y+.25)-grade(y))/.25)
        root.matrix_world=(Matrix.Translation((x,y,cross(y,d)))@Matrix.Rotation(yaw,4,'Z')@
                           Matrix.Rotation(slope,4,'X')@Matrix.Rotation(.054*sin(phase)-.039,4,'Y')@Matrix.Scale(s,4))
    y=t*3.77-8.33
    x=centre(y)-.08
    p.frame((x,y,grade(y)+1.63),(centre(y+9.4)-2.31,y+9.4,grade(y+9.4)+1.06),32)

def main():
    global stone
    p.setup(1)
    scene=p.scene
    scene.render.resolution_x=960
    scene.render.resolution_y=540
    scene.render.use_persistent_data=True
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=98
    scene.cycles.samples=int(os.getenv('SPP','2'))
    scene.cycles.max_bounces=0
    scene.world.cycles_visibility.diffuse=False
    scene.world.cycles_visibility.glossy=False
    scene.cycles.use_light_tree=False
    scene.cycles.use_adaptive_sampling=False
    scene.cycles.diffuse_bounces=0
    scene.cycles.glossy_bounces=0
    scene.cycles.use_denoising=False
    scene.world.cycles.sampling_method='NONE'
    # Retain detail in the blue summer cloud cover above the fog line.
    gain=next(n for n in scene.node_tree.nodes if n.type=='MATH')
    gain.inputs[1].default_value=.68
    tint=next(n for n in scene.world.node_tree.nodes if n.type=='MIX_RGB')
    tint.inputs[2].default_value=(.62,.82,1.29,1.)
    sun=next(light for light in bpy.data.lights if light.type=='SUN')
    sun.angle=.018
    sun.energy=4.12
    sun.color=(1.,.83,.68)
    scene.world.mist_settings.start=12
    scene.world.mist_settings.depth=430
    scene.world.mist_settings.falloff='LINEAR'
    scene.view_settings.exposure=.39
    scene.view_settings.look='AgX - Medium High Contrast'
    stone=tex('Lewisian gneiss',(.203,.254,.311),'rock-face.jpg',.183,.047)
    p.road_x=centre
    group=[p.bike(i) for i in (0,1)]
    for i,bike in enumerate(group): outfit(bike,i)
    roadway()
    moor()
    tableland()
    headland()
    wall()
    vegetation()
    # Soft, cool light from the sky under the canopy.
    for m in bpy.data.materials:
        if not m.use_nodes:continue
        t=m.node_tree
        b=next((n for n in t.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not b:continue
        if b.inputs['Alpha'].links:
            test=t.nodes.new('ShaderNodeMath')
            test.operation='GREATER_THAN'
            test.inputs[1].default_value=.43
            t.links.new(b.inputs['Alpha'].links[0].from_socket,test.inputs[0])
            t.links.new(test.outputs[0],b.inputs['Alpha'])
        ambient=t.nodes.new('ShaderNodeMixRGB')
        ambient.blend_type='MULTIPLY'
        ambient.inputs[0].default_value=1.
        ambient.inputs[2].default_value=(.347,.394,.435,1.)
        if b.inputs[0].links:
            t.links.new(b.inputs[0].links[0].from_socket,ambient.inputs[1])
        else:
            ambient.inputs[1].default_value=b.inputs[0].default_value
        t.links.new(ambient.outputs[0],b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value=1.
        m.cycles.emission_sampling='NONE'
    for k in ([int(x) for x in p.shots] or range(24)):
        ride(group,k/12)
        scene.render.filepath=str(out/f"{os.environ.get('PREFIX','')}{k:04}.jpg")
        bpy.ops.render.render(write_still=True)
main()
