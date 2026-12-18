"""Matched summer and winter shots. Run Blender 4.3.2 from the project root.

Run node tools/patrol/unpack.mjs once, then run these two passes from the repository root.
  blender -b -t 1 -P tools/print/memories.py -- 4 5 2 6
  MOTION=1 blender -b -t 1 -P tools/print/memories.py -- 2 4
DRAFT=1 produces proofs. MOTION=1 produces the in-shot motion at 12 fps and uses
ffmpeg to splice the Cycles crop into each 1600x900 background. A START and END
can be provided for the second pass to limit it to a half-open frame interval.
For the later Orchard take with the wagon and rutted ground, use these commands.
  ORCHARD_B=1 blender -b -t 3 -P tools/print/memories.py -- 6 2
  ORCHARD_B=1 MOTION=1 blender -b -t 3 -P tools/print/memories.py -- 2
These write only artifacts/print/2b and 6b, preserving the original takes.
RETAKE=1 writes shots 5 and 6 as final.jpg for review without replacing 0000.jpg.
"""
import bpy, sys, random, os, subprocess
from pathlib import Path
from math import pi, tau, sin, cos
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'patrol'))
import plates as p
from plates import box, mat, mesh, tube, echo, frame, glb, place

orchard_b=bool(os.getenv('ORCHARD_B'))

def landscape():
    # Retain the original glTF MASK cutouts on the imported foliage cards.
    p.hills()
    for o in bpy.context.scene.objects:
        if o.name.startswith('Fell'):
            o.scale.z=.87 if cinema else .72
            smooth=o.modifiers.new('Distant folded slopes','SUBSURF')
            smooth.render_levels=2

    for species in ('living-pine', 'living-oak-a'):
        plants = glb(p.out / (species+'.glb'))
        for o in plants:
            o.hide_render = True
        plants = [o for o in plants if 'medium' in o.name]
        body = max(o.dimensions.z for o in plants)
        if cinema and not p.old:
            # Regrowth after the last screening. Mature oaks shelter a broken
            # ridge of young trees. Keep long openings on either side of the truss.
            is_pine='pine' in species
            grove=random.Random(72 if is_pine else 96)
            places=[(-79,101,27),(-59,122,34),(-56,115,23),(-47,139,16),
                    (51,118,18),(65,112,12),(77,95,34),(79,97,23),(85,104,19)] if is_pine else [
                    (-72,113,24),(-64,123,14),(-52,107,22),(-43,112,14),
                    (58,121,29),(68,112,20),(82,104,22),(84,116,15)]
            for j in range(41):
                x0,y0=grove.choice([(-66,125),(-43,88),(-52,104),(42,115),(58,123),(83,114)])
                places.append((x0+grove.uniform(-16,16),y0+grove.uniform(-10,15),grove.uniform(4,14)))
            for x,y,h in places:
                r=grove.uniform(0,tau)
                scale=h/max(body,1.)
                a=grove.uniform(.68,1.1) if is_pine else grove.uniform(.97,1.45)
                lean=grove.uniform(-.14,.057)
                base=Matrix.Translation((x,y,-.46))@Matrix.Rotation(lean,4,'Y')@Matrix.Rotation(r,4,'Z')
                for o in plants:
                    tree=echo(o,(x,y,-.46))
                    tree.matrix_world=base@Matrix.Diagonal((a*scale,scale,scale,1))@o.matrix_world
        for i in range(38 if 'pine' in species else 28):
            center = pick([-75, -58, -41, 49, 64, 81]) if cinema else pick([-35, -27, 25, 40])
            x = center+u(-19,19)
            y = u(100,145) if cinema else u(59,105)
            h = (u(9,27) if cinema else u(10,17))*(.64 if 'oak' in species else 1)
            r = u(0,tau)
            if not cinema or p.old:
                for o in plants:
                    echo(o, (x,y,-.4), r, h / max(1.,body))

def tufts(x,y,z,w,d,h,n):
    # Narrow clusters, spreading with a common lean and local breaks in density.
    for tone in grasses:
        v, f = [], []
        for i in range(n//len(grasses)):
            if cinema:
                # Seeded clumps feather at the edges, away from old tire paths.
                r,phi = u(0,1)**.48, u(0,tau)
                rim=.55+.09*sin(phi*5+x)+.064*sin(phi*3+y)
                X,Y=x+r*rim*w*cos(phi),y+r*rim*d*sin(phi)
                l=h*u(.33,1.05)*(1-.73*r**4)
            else:
                X, Y = x+u(-.5,.5)*w, y+u(-.5,.5)*d
                l = h*u(.3,1)
            for j in range(7):
                k = len(v)
                a, b = X+u(-.04,.04), Y+u(-.04,.04)
                r = j*2.4+u(-.3,.3)
                L = l*u(.7,1.14)
                q = u(.12,.65)*L
                t = min(.013, .07*L)
                dx,dy = q*sin(r)+L*.21, q*cos(r)
                tx,ty = t*cos(r),-t*sin(r)
                v.extend([(a-tx,b-ty,z-.01),(a+tx,b+ty,z-.01),
                          (a+dx*.35+tx*.65,b+dy*.35+ty*.65,z+L*.62),
                          (a+dx,b+dy,z+L*.87),
                          (a+dx*.35-tx*.65,b+dy*.35-ty*.65,z+L*.62)])
                f.extend([(k,k+1,k+2,k+4),(k+4,k+2,k+3)])
        mesh('Marram',v,f,tone)

def text_at(s,pos,size,m,rot=0):
    t = bpy.data.curves.new('Enamel lettering','FONT')
    t.body = s
    t.size = size
    t.align_x = 'CENTER'
    t.align_y = 'CENTER'
    o=p.link('Stencilled enamel',t)
    o.location=pos
    o.rotation_euler=(pi/2,0,rot)
    t.materials.append(m)

def distant_people(sitting=False):
    crowd = []
    for i,(kind,tint) in enumerate([('anonymous-driver',(6,1.3,.4)),('june',(1,1.8,3)),('june',(4,2.1,.6))]):
        a=p.person(kind,tint)
        p.stand(a,sitting)
        direction = -1 if a['female'] else 1
        if i==0:
            p.aim(a,'L UpperArm','L Forearm',(-.4,direction*.42,-.8))
            p.aim(a,'L Forearm','L Hand',(-.25,direction*.8,.25))
        if i==1:
            p.aim(a,'R UpperArm','R Forearm',(-.35,direction*.3,-.9))
            p.aim(a,'R Forearm','R Hand',(.32,direction,.4))
        if i==2:
            p.aim(a,'R UpperArm','R Forearm',(-.62,-.15,-.8))
            p.aim(a,'R Forearm','R Hand',(.55,-.31,-.4))
        crowd.append(p.bake(a))
    return crowd

def arcade(side):
    # The colonnade is built in longitudinal bays at each side of the basin.
    s=side
    for i in range(5):
        box(s*(11.42+.68*i),13,1.33+i*.28,.69,44,.4,cast)
    box(s*15.8,13,1.32,2.44,45,2.64,cast)
    box(s*17.5,13,5.43,.84,46,6.82,cast)
    box(s*15.88,13,8.24,4.07,46,.4,ivory)
    box(s*14.27,13,7.94,.91,46,1.53,ivory)
    box(s*14.17,13,8.78,1.24,46,.21,cast)
    box(s*13.8,13,8.4,.18,46,.1,steel)
    for i in range(11):
        y=-9.5+i*4.5
        box(s*14.34,y,4.97,.99,.72,4.78,ivory,.035)
        box(s*14.34,y,5.28,1.1,.89,.13,cast)
        box(s*14.34,y,3.04,1.07,.79,.78,cast)
        if i==10: continue
        y+=2.25
        box(s*17,y,4.08,.25,1.66,2.94,blue,.04)
        box(s*16.84,y,4.86,.076,1.22,.76,p.glass)
        v,f=[],[]
        for j in range(25):
            a=j*pi/24
            for x in (13.845,14.835):
                for z in (5.3+1.89*sin(a),7.22):
                    v.append((s*x,y+1.89*cos(a),z))
            if j:
                k=(j-1)*4
                f.extend([(k,k+1,k+5,k+4),(k+2,k+6,k+7,k+3),(k,k+4,k+6,k+2)])
        mesh('Recessed arcade',v,f,ivory)
    box(s*10.96,13,.68,.42,44,1.36,ivory)
    box(s*10.72,13,1.12,.07,44,.14,blue)
    box(s*10.95,13,1.371,.54,44,.046,cast,.018)
    for i,y in enumerate([2.,11.,20.,29.]):
        for dy in (-.33,.33):
            tube((s*10.35,y+dy,.2),(s*10.35,y+dy,2.2),.048,steel)
            tube((s*10.35,y+dy,2.2),(s*11.14,y+dy,2.2),.048,steel)
            tube((s*11.14,y+dy,2.2),(s*11.14,y+dy,1.37),.048,steel)
        for j in range(4):
            tube((s*10.35,y-.33,.31+j*.29),(s*10.35,y+.33,.31+j*.29),.043,steel)
        box(s*10.66,y+1.52,.85,.065,1.65,.53,ivory)
        text_at(['1.2 M','1.5 M','2.5 M','3.8 M'][i],(s*10.62,y+1.52,.85),.38,black,-s*pi/2)
    if p.old:
        for i in range(12):
            x=s*(11.8+.68*pick([0,1,2]))
            y=u(16,33)
            step=int(round((abs(x)-11.8)/.68))
            box(x,y,1.55+.28*step,.62,1.3,.048,pick([blue,ivory,p.wood]))
            if i%3: place(people,i,x-s*.22,y,1.705+.28*step,s*1.47+u(-.37,.37),u(.77,1.03))
    else:
        for i in range(18):
            j=pick([0,1,2,3,4])
            tufts(s*(11.65+.68*j),u(8,32),1.53+j*.28,.24,u(.36,1.7),u(.14,.54),32)


def washed_plaster(name,tone):
    # World-space aggregate and streaks cross construction joints, so none of
    # the eleven vaults or the facing on the empty basin share a texture tile.
    plaster=mat(name,tone,.62)
    nt=plaster.node_tree
    surf=nt.nodes['Principled BSDF']
    pos=nt.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    def field(x,y,z,detail):
        v=nt.nodes.new('ShaderNodeVectorMath')
        v.operation='MULTIPLY'
        v.inputs[1].default_value=(x,y,z)
        nt.links.new(pos,v.inputs[0])
        noise=nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=1
        noise.inputs['Detail'].default_value=detail
        noise.inputs['Roughness'].default_value=.65
        nt.links.new(v.outputs[0],noise.inputs[0])
        return noise.outputs[0]
    color=nt.nodes.new('ShaderNodeMixRGB')
    color.inputs[1].default_value=(*[v*.33 for v in tone],1)
    color.inputs[2].default_value=(*[v*1.48 for v in tone],1)
    nt.links.new(field(.57,.57,.53,6),color.inputs[0])
    ramp=nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position=.48
    ramp.color_ramp.elements[1].position=.684
    ramp.color_ramp.elements[1].color=(.78,.78,.78,1)
    nt.links.new(field(3.8,3.8,.328,5),ramp.inputs[0])
    salt=nt.nodes.new('ShaderNodeMixRGB')
    salt.inputs[2].default_value=(*[v*.39 for v in tone],1)
    nt.links.new(ramp.outputs[0],salt.inputs[0])
    nt.links.new(color.outputs[0],salt.inputs[1])
    nt.links.new(salt.outputs[0],surf.inputs[0])
    bump=nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.36
    bump.inputs['Distance'].default_value=.021
    nt.links.new(field(5.2,5.2,4.2,3),bump.inputs['Height'])
    nt.links.new(bump.outputs[0],surf.inputs['Normal'])
    return plaster

def drip(x,y,z,length,w,m,rng):
    # Incomplete mineral trails begin at a joint, fork and then fade out.
    verts=[]
    faces=[]
    for i in range(12):
        t=i/11
        width=w*(1-t*.95)**1.37*rng.uniform(.55,1.3)
        a=x+.17*w*sin(14*t)+rng.uniform(-.14,.14)*w
        verts += [(a-width,y,z-length*t),(a+width,y,z-length*t)]
        j=i*2
        if j:faces.append((j-2,j-1,j+1,j))
    mesh('Capillary stain',verts,faces,m)

def tower():
    box(0,32.5,.68,29,5,1.36,ivory)
    box(0,35.4,3.6,36,1.8,7.2,cast)
    box(0,35,7.2,37,2.1,.23,ivory)
    for x in (-10,-5,0,5,10):
        box(x,34.36,2.86,1.8,.34,3.03,blue)
        for dx in (-.84,0,.84):
            box(x+dx,34.18,2.86,.045,.05,3.02,steel)
        box(x,34.14,3.6,1.57,.056,.7,p.glass)
        for dx in (-.52,0,.52):
            box(x+dx,34.1,3.6,.048,.039,.71,steel)
        box(x,34.08,2.71,.56,.03,.4,ivory)
        text_at('0'+str(3+x//5),(x,34.06,2.71),.33,black)
        box(x,34.33,4.57,2.21,.61,.18,ivory)
    for x in range(-14,15,4):
        box(x,34.43,4.15,.19,.26,5.8,cast)
    box(0,30.85,5.34,1.44,1.68,10.68,cast,.045)
    for w,d,y,z in ((4.6,5.1,29.58,10.68),(9.44,4.33,29.6,5.96)):
        box(0,y,z-.18,w,d,.36,ivory,.042)
        box(0,y-d*.5-.01,z-.05,w,.021,.08,blue)
        for side in (-1,1):
            x=side*(w*.5-.08)
            for j in range(5):
                Y=y+d*(j/4-.5)
                tube((x,Y,z),(x,Y,z+1.08),.045,steel)
            for k in (.35,.7,1.08):
                tube((x,y-d/2,z+k),(x,y+d/2,z+k),.037,steel)
                tube((x,y-d/2,z+k),(.51*side,y-d/2,z+k),.037,steel)
            tube((.51*side,y-d/2,z),(.51*side,y-d/2,z+1.08),.045,steel)
            tube((0,30.2,z-1.6),(x*.78,29.6,z-.38),.082,steel)
    for i in range(28):
        tube((.49,29.79,1.43+i*.33),(1.24,29.79,1.43+i*.33),.036,steel)
    for x in (.49,1.24):tube((x,29.79,1.35),(x,29.79,10.47),.042,steel)
    box(0,29.98,3.43,.87,.064,.51,ivory)
    text_at('3.8 M',(0,29.94,3.43),.32,black)
    for x in (-8,-4,4,8):
        box(x,30.9,1.66,.57,.61,.64,ivory)
        box(x,30.9,2.03,.75,.73,.125,blue,.025)
        text_at(str(3+int(x/4)),(x,30.585,1.72),.36,blue)
    for s in (-1,1):
        for i in range(5):
            x=s*(6.1+1.51*i)
            tube((x,31.7,1.35),(x,31.7,2.61),.041,steel)
        for z in [1.8,2.21,2.61]:
            tube((s*6.1,31.7,z),(s*12.15,31.7,z),.04,steel)
        if not p.old:
            for i in range(10):
                tufts(s*u(2,11),30.34,1.36,u(.3,1.4),.49,u(.12,.45),42)
            rng=random.Random(214+s)
            sediment=[mat('Calcium',c,.57) for c in ((.112,.105,.087),(.079,.073,.059),(.161,.159,.132))]
            for x0 in ([1.52,6.34,8.15,12.71,13.59] if s>0 else [2.93,3.86,4.15,10.62,13.14]):
                height=rng.uniform(1.3,4.9)
                for j in range(rng.randint(4,13)):
                    x=x0+rng.uniform(-.53,.46)
                    drip(s*x,34.49-.001*j,7.11,height*rng.uniform(.18,1.),
                         rng.uniform(.009,.071),rng.choice(sediment),rng)
            for j in range(7):
                drip(s*rng.uniform(.23,.69),29.997-.001*j,5.78,
                     rng.uniform(.38,2.26),rng.uniform(.009,.048),rng.choice(sediment),rng)
            # Keep debris placement in the same seed stream as the layout proof.
            for i in range(18):
                u(0,1);u(0,1);u(0,1)
                if i<5:u(0,1)

def summer():
    pool=p.water(1.21,0,10,21.64,40,.092)
    nt=pool.data.materials[0].node_tree
    b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(.022,.184,.239,1)
    noise=nt.nodes.get('Noise Texture')
    noise.noise_dimensions='4D'
    noise.inputs['Detail'].default_value=2.2
    noise.inputs['Scale'].default_value=1.34
    nt.nodes.get('Bump').inputs['Distance'].default_value=.158
    flow=nt.nodes.new('ShaderNodeVectorMath')
    flow.operation='ADD'
    nt.links.new(noise.inputs[0].links[0].from_socket,flow.inputs[0])
    nt.links.new(flow.outputs[0],noise.inputs[0])
    def water_motion(t):
        # Wind carries the ripples toward the near steps.
        flow.inputs[1].default_value=(.114*t,.243*t,0.)
        noise.inputs['W'].default_value=.08+.165*t
    animate.append(water_motion)
    a=p.person('anonymous-driver',(3.9,1.25,.72))
    p.stand(a)
    p.aim(a,'L UpperArm','L Forearm',(-.62,.21,-.7))
    p.aim(a,'R UpperArm','R Forearm',(.64,.45,-.49))
    p.aim(a,'R Forearm','R Hand',(-.39,.91,-.12))
    place([p.bake(a)],0,.06,27.25,11.46,pi-.37,.91)
    # Shoulder roll and bobbing keep the waterline at the neck.
    suits=[mat('Swim top',c,.2) for c in ((.035,.081,.13),(.073,.071,.086),(.365,.134,.063))]
    for i,(x,y) in enumerate([(-3.84,2.7),(2.7,5.4),(6.2,9.2),(-5.9,12.1),(1.8,17),(-1,24),(7.1,21),(-7.7,22.5)]):
        angle=(-.46,1.34,2.31,-.78,.17,1.59,2.14,-2.6)[i]
        for o in people[i%3]:
            person=echo(o,(x,y,.57),angle,.96)
            if 'jacket' in o.material_slots[0].material.name.lower():
                person.material_slots[0].link='OBJECT'
                person.material_slots[0].material=suits[i%3]
            def swim(t,ob=person,xi=x,yi=y,a=angle,phase=i):
                u1=sin(t*3.8+phase*2.7)
                forward=1 if phase%3==0 else -1
                ob.location=(xi-.37*t*sin(a)*forward,yi+.37*t*cos(a)*forward,.711+.039*u1)
                # The close swimmer rolls and ducks under, displacing the
                # water just before the hard cut to the empty basin.
                dive=0.
                if phase==0:
                    v=min(1.,max(0.,(t-1.23)/.44))
                    dive=v*v*(3.-2.*v)
                    ob.location.z+=.051*sin(pi*v)-.235*dive
                ob.rotation_euler=(.1*cos(t*3+phase)-.54*dive,.127*u1+.19*dive,a+.34*sin(t*2.1+phase))
            animate.append(swim)
    for i,x in enumerate([-8.3,-7.1,-5.6,6.5,8.9]):
        place(people,i,x,30.16,1.52,pi+u(-.32,.32),u(.8,1.1))

def derelict():
    for i in range(-2,3):
        x=i*4
        box(x,11,.085,.24,34,.009,blue)
        for y in (-6,28): box(x,y,.085,1.51,.23,.01,blue)
    for i in range(-13,14):
        box(i*.8,10,.082,.013,40,.003,stain)
    for i in range(-12,38):
        box(0,i*.8,.082,21.4,.013,.003,stain)
    for x,y,w,d in [(0,11.4,9.7,13.2),(-5.6,-1,4,2),(6.7,25.7,4.2,3.2),(-6.9,23,4.1,4.8),(2,-3.2,3.9,2.4)]:
        puddle=p.water(.105,x,y,w,d,.096,True)
        sub=puddle.modifiers.new('Rain-washed edge','SUBSURF')
        sub.render_levels=1
        nt=puddle.data.materials[0].node_tree
        nt.nodes.get('Bump').inputs['Distance'].default_value=.011
    for i in range(6):
        tufts(pick([-1,1])*u(1.1,4),u(-3.2,.9),.083,.44,.64,u(.33,.68),52)
    for i in range(36):
        x,y=pick([-1,1])*u(1.1,10),u(-6,29)
        for j in range(7):
            a,b=x+u(-.21,.25),y+u(.14,.72)
            tube((x,y,.085),(a,b,.085),u(.007,.019),black,4)
            x,y=a,b
        if i<17:tufts(x,y,.081,u(.25,.74),.28,u(.17,.43),45)
    for i in range(68):
        x,y=pick([-1,1])*u(2,10.8),u(-4,29)
        for j in range(5):
            s=u(.056,.31)
            o=box(x+u(-.46,.46),y+u(-.6,.6),.09+s*.081,s,s*u(.47,1.14),.038,pick([cast,ivory,blue,stain]))
            o.rotation_euler=(u(-.27,.38),u(-.11,.09),u(-.5,.5))
    for i in range(13):
        tufts(pick([-1,1])*u(8.7,10.71),u(4,27),.081,.38,1.2,u(.18,.58),60)

def baths():
    global people
    frame((0,-9.9,3.15),(0,31,4.42),31.2)
    landscape()
    box(0,12,-.11,120,96,.22,cast)
    wet=mat('Tiles',(.32,.41,.41),.31,'architecture-pbr/concrete-color.jpg',.51)
    box(0,10,.04,22,41,.08,wet)
    if p.old: people=distant_people(True)
    for s in (-1,1):arcade(s)
    tower()
    if p.old:summer()
    else:derelict()
    point=world_to_camera_view(p.scene,p.cam,Vector((-2.15,7.4,1.21)))
    print('Splash position',point.x,1-point.y,flush=True)

"""The two Orchard frames share the optical axis and field planting."""

def speakers():
    grilles=mat('Speaker cloth',(.052,.044,.044),.71,'architecture-pbr/metal-color.jpg',1.8)
    metal=mat('Cast aluminium',(.35,.33,.265) if p.old else (.23,.165,.093),.53,None,1,.52)
    for x in (-47,-39,-32,-24,-16,-8,8,16,24,32,40,48):
        for y in (-36,-19,-2,15,32,49,66):
            tube((x,y,-.08),(x,y,1.24),.043,metal)
            tube((x,y,.03),(x,y,.18),.077,metal)
            if not p.old and x!=-24 and u(0,1)<.26:continue
            box(x,y,1.28,.284,.162,.341,metal,.028)
            box(x,y-.085,1.312,.227,.021,.192,grilles)
            for j in range(5):
                box(x,y-.107,1.234+j*.038,.223,.016,.011,metal)
            tube((x+.066,y-.088,1.168),(x+.066,y-.119,1.168),.021,black)
            tube((x-.06,y-.088,1.168),(x-.06,y-.119,1.168),.021,black)
            # The cord doubles back into a socket on the supporting tube.
            for i in range(10):
                def cord(v):
                    return (x+.153*(1-v)+.1*sin(v*pi),y-.026,1.15-.45*v-.48*sin(v*pi))
                tube(cord(i/10),cord((i+1)/10),.009,black,6)
            tube((x-.135,y,1.419),(x+.135,y,1.419),.019,steel)

def screen():
    projection=mat('Projection enamel',(.74,.733,.686),.86)
    nt=projection.node_tree
    tex=nt.nodes.new('ShaderNodeTexNoise')
    coord=nt.nodes.new('ShaderNodeNewGeometry')
    uv=nt.nodes.new('ShaderNodeVectorMath')
    uv.operation='MULTIPLY'
    uv.inputs[1].default_value=(.37,1,.15 if p.old else .048)
    nt.links.new(coord.outputs['Position'],uv.inputs[0])
    nt.links.new(uv.outputs[0],tex.inputs['Vector'])
    tex.inputs['Scale'].default_value=.67
    tex.inputs['Detail'].default_value=6.
    mix=nt.nodes.new('ShaderNodeMixRGB')
    mix.inputs[1].default_value=(.71,.68,.62,1) if p.old else (.138,.137,.113,1)
    mix.inputs[2].default_value=(.868,.854,.81,1) if p.old else (.673,.661,.613,1)
    nt.links.new(tex.outputs[0],mix.inputs[0])
    nt.links.new(mix.outputs[0],nt.nodes['Principled BSDF'].inputs[0])
    alloy=mat('Hot zinc',(.145,.144,.115),.45,None,1,.61)
    rust=mat('Iron oxide',(.131,.062,.028),.72)
    # The projection panels finish above the ground, exposing the truss between footings.
    box(0,82.09,23.5,74,.82,36,projection,.074)
    for i in range(17):
        x=-37+74*i/16
        box(x,81.63,23.5,.049,.103,36,ivory if p.old else cast)
        if not p.old and i in (0,2,3,6,8,9,14,16):
            for y,z,side in [(81.562,41.34,-1),(81.562,5.67,1)]:
                for _ in range(9):
                    a=x+u(-.49,.48)
                    w=u(.017,.111)
                    h=(u(.3,5.4) if side<0 else u(.15,1.7))
                    mesh('Streak',[(a-w,y,z),(a+w,y,z),(a+.03,y,z+h*side)],[(0,1,2)],pick([stain,rust,cast]))
    for z in (5.51,41.48):
        box(0,81.55,z,74.67,.48,.37,alloy)
    for x in (-37.08,37.08):box(x,81.55,23.5,.33,.5,36,alloy)
    for i in range(9):
        x=-36+i*9
        box(x,82,.49,1.52,1.73,.98,cast,.12)
        box(x,82,3.02,.36,.37,5.48,alloy)
        box(x,82,.98,.71,.79,.12,alloy)
        tube((x,96,.38),(x,82.69,40.6),.245,alloy)
        tube((x,82.15,5.44),(x,96,.42),.12,alloy)
        if i!=8:
            tube((x,82,1.1),(x+9,82,5.45),.093,alloy)
            tube((x,82,5.45),(x+9,82,1.1),.093,alloy)
    for s in (-1,1):
        box(s*43,85,2.04,7,8,4.08,cast)
        box(s*43,85,4.12,7.48,8.64,.22,alloy)
        box(s*43,80.91,1.59,1.98,.19,3.18,blue)
        tube((s*40,83,.12),(s*40,83,6.85),.093,alloy)
        box(s*40,83,6.98,.65,.55,.4,ivory)
    for x in (-32,-16,0,16,32):
        tube((x,82,41.52),(x,82,42.41),.084,alloy)
        box(x,81.9,42.45,.47,.43,.21,alloy)


def estate(x,y,angle,i):
    # Rear cargo body and tailgate continue the roof over the boot.
    anchor=p.link('Orchard station wagon',None)
    anchor.location=(x,y,0)
    anchor.rotation_euler.z=angle
    paint=mat('Estate enamel',(.514,.272,.122) if i==0 else (.165,.21,.135),.3,None,1,.16)
    pane=mat('Smoked rear glass',(.031,.049,.057),.18,None,1,.41)
    rim=mat('Chrome lip',(.47,.452,.371),.25,None,1,.7)
    def part(o):
        o.parent=anchor
        return o
    part(box(0,-1.143,1.449,1.692,2.16,.091,paint,.042))
    # Framed panes let the rear headrests read through the new tailgate.
    nt=pane.node_tree
    glass=nt.nodes.new('ShaderNodeBsdfTransparent')
    glass.inputs[0].default_value=(.43,.544,.582,1.)
    nt.links.new(glass.outputs[0],nt.nodes['Material Output'].inputs[0])
    part(box(0,-2.204,.903,1.734,.078,.137,paint,.019))
    part(box(0,-2.198,1.397,1.718,.116,.102,paint,.019))
    for sign in (-1,1):
        part(box(sign*.812,-2.203,1.164,.126,.084,.489,paint,.027))
        part(box(sign*.759,-2.264,1.167,.023,.034,.398,black))
    for z in (.973,1.363):part(box(0,-2.257,z,1.523,.034,.024,black))
    part(box(0,-2.233,1.167,1.519,.011,.389,pane))
    for j in range(5):
        part(box(0,-2.248,1.051+.061*j,1.495,.006,.004,black))
    part(box(0,-2.278,.916,1.671,.044,.042,rim))
    part(tube((.067,-2.288,.991),(.529,-2.288,1.097),.014,black))
    for side in (-1,1):
        part(box(side*.832,-1.598,1.16,.046,1.214,.464,pane))
        for y0 in (-2.17,-1.213):
            part(box(side*.851,y0,1.165,.074,.081,.51,paint,.024))
        part(box(side*.846,-1.65,.911,.066,1.19,.078,paint))
        part(tube((side*.661,-1.96,1.589),(side*.661,.45,1.589),.024,rim))
        for y0 in (-1.87,-.91,.377):
            part(tube((side*.661,y0,1.472),(side*.661,y0,1.597),.024,rim))
            part(tube((-.673,y0,1.558),(.673,y0,1.558),.014,steel))
    if i==0:
        part(box(-.074,-.53,1.765,1.033,.951,.38,p.wood,.083))
        for px in (-.481,.299):
            part(box(px,-.53,1.765,.052,.97,.396,black,.012))

def onlooker():
    actor=p.person('anonymous-driver',(.56,2.33,2.09))
    p.stand(actor)
    mount=p.link('Waiting by the tailgate',None)
    pivot=p.point(actor,'Pelvis')
    actor.parent=mount
    origin=Matrix.Translation(-pivot)
    # The first Spine is also the parent of both thighs. Bend above it.
    waist=actor.pose.bones['Bip01 Spine1']
    waist.rotation_mode='XYZ'
    rest=waist.rotation_euler.copy()
    def shift(t):
        lean=sin(3.24*t-.55)
        mount.matrix_world=Matrix.Translation((-23.59,-25.52,.856))@Matrix.Rotation(-.76+.24*lean,4,'Z')@origin
        waist.rotation_euler[1]=rest[1]+.215*lean
        waist.rotation_euler[0]=rest[0]+.108*cos(3.24*t)
        bpy.context.view_layer.update()
        p.aim(actor,'R UpperArm','R Forearm',(.39,.41,-.91+.67*lean))
        p.aim(actor,'R Forearm','R Hand',(.84,.37,.17+.75*lean))
    animate.append(shift)

def gathering():
    cars=glb(p.out/'uploaded-car.glb')
    for o in cars:o.hide_render=True
    # Slight green absorption through each pane. Keep the interior visible.
    nt=bpy.data.materials['Uploaded_glass'].node_tree
    glazing=nt.nodes.new('ShaderNodeBsdfTransparent')
    glazing.inputs[0].default_value=(.65,.73,.75,1.)
    nt.links.new(glazing.outputs[0],nt.nodes['Material Output'].inputs[0])
    paints=[]
    for tint in [(1.24,.717,.34),(.128,.315,.401),(.68,.21,.067),(.82,.84,.77),(.29,.35,.192)]:
        m=next(o for o in cars if o.name.startswith('Vehicle_Body')).data.materials[0].copy()
        t=m.node_tree
        b=t.nodes['Principled BSDF']
        c=t.nodes.new('ShaderNodeMixRGB')
        c.blend_type='MULTIPLY'
        c.inputs[0].default_value=1
        c.inputs[2].default_value=(*tint,1)
        t.links.new(b.inputs[0].links[0].from_socket,c.inputs[1])
        t.links.new(c.outputs[0],b.inputs[0])
        paints.append(m)
    bystanders=distant_people()
    if orchard_b:onlooker()
    for i,(x,y) in enumerate([(-29.36,-34.8),(-20.88,-32.84),(-34,-26),(-22.55,-21.7),(-18,-23.8)]+[(x,y) for y in (-13,4,21,38) for x in (-46,-39,-34,-28,-22,-18,-12,9,16,24,32,40)]):
        if i>6 and u(0,1)>.79:continue
        angle=u(-.125,.085)
        if orchard_b:
            if i in (4,7,12,18,24,27):continue
            angle={0:.045,1:-.362,2:.342,3:.238}.get(i,angle*3)
        for o in cars:
            q=echo(o,(x,y,.016),angle,(.91 if i%5==2 else 1.03) if orchard_b and i>4 else 1.)
            if q.name.startswith('Vehicle_Body'):
                q.material_slots[0].link='OBJECT'
                q.material_slots[0].material=paints[i%len(paints)]
        if orchard_b and i in (0,8,14,19,30,36):
            estate(x,y,angle,i)
            if i==0:continue
        if i in (0,1):
            # A roof rack with strapped cases gives the nearest car a holiday silhouette.
            for X in (-.61,.61):
                tube((x+X,y-.65,1.39),(x+X,y+.72,1.39),.031,steel)
            for Y in (-.54,.52):
                tube((x-.72,y+Y,1.45),(x+.72,y+Y,1.45),.031,steel)
            if not i:
                leather=mat('Ochre leather',(.28,.109,.047),.53)
                box(x-.14,y,1.68,1.08,.89,.41,leather,.087)
                for X in (-.48,.19):
                    box(x+X,y,1.68,.045,.91,.427,black,.013)
            continue
        if i>3:
            for j in range(1+(i%3==0)):
                actor=(i+j)%3
                z=.86 if actor==0 else .94
                s=u(.79,1.11)
                place(bystanders,actor,x-1.46-j*.67,y-1.5+j*.49,z*s,u(-2.51,2.61),s)
    cream=mat('Cotton',(.78,.681,.491))
    brick=mat('Picnic stripe',(.53,.133,.065))
    x,y=-26.32,-35.75
    box(x,y,.041,2.63,2.05,.032,cream)
    for j in range(15):
        box(x-1.27+.179*j,y,.059,.047,2.04,.007,brick)
    for j in range(11):
        box(x,y-.91+.182*j,.059,2.63,.057,.007,brick)
    box(x+.961,y-.41,.204,.488,.366,.297,p.wood,.037)
    box(x+.961,y-.41,.355,.516,.38,.048,cream,.012)
    tube((x+.91,y-.41,.373),(x+1.02,y-.41,.373),.016,black)
    for i in range(3):
        tube((x+.94+i*.11,y-.72,.051),(x+.94+i*.11,y-.72,.2),.041,blue if i==1 else cream)
    for i,(dx,dy,ang,size) in enumerate([(-.784,-.12,-.58,1.02),(-.163,-.267,.08,.68),(.461,-.038,.61,.95)]):
        female=i==2
        a=p.person('june' if female else 'anonymous-driver',[(4.2,1.64,.51),(.68,2.23,3.94),(4.71,2.66,1.4)][i])
        p.stand(a,True)
        s=-1 if female else 1
        for side,sign in [('L',-s),('R',s)]:
            p.aim(a,side+' Thigh',side+' Calf',(.22*sign,s,.39 if i else .54))
            p.aim(a,side+' Calf',side+' Foot',(.08*sign,s,-.63 if i else -.8))
            p.aim(a,side+' UpperArm',side+' Forearm',(.32*sign,s*.54,-.81))
            p.aim(a,side+' Forearm',side+' Hand',(-sign*.25,s,.27))
        anchor=p.link('On the blanket',None)
        origin=p.point(a,'Pelvis')
        a.parent=anchor
        anchor.matrix_world=Matrix.Translation((x+dx,y+dy,.062+.137*size))@Matrix.Rotation(ang+(pi if female else 0),4,'Z')@Matrix.Scale(size,4)@Matrix.Translation(-origin)
        bpy.context.view_layer.update()
        head=a.pose.bones['Bip01 Head']
        head.rotation_mode='XYZ'
        rest=head.rotation_euler.copy()
        def turn(t,bone=head,base=rest,phase=i):
            bone.rotation_euler[0]=base[0]+.067*sin(t*3+phase)
            bone.rotation_euler[1]=base[1]+.27*sin(t*2.9+phase*2)
        if orchard_b:
            pelvis=(x+dx,y+dy,.062+.137*size)
            rest_angle=ang+(pi if female else 0)
            def respond(t,bone=head,base=rest,who=i,actor=a,root=anchor,loc=pelvis,
                        yaw=rest_angle,mag=size,point=origin):
                # Only the child waves. The adults notice at different
                # times, one leaning in, the other looking back.
                beat=sin(2.56*t+who*1.11)
                bob=sin(3.57*t-.77*who)
                tilt=(.055+.096*beat) if who==0 else (.07*bob if who==1 else -.05+.091*bob)
                root.matrix_world=(Matrix.Translation(loc)@Matrix.Rotation(tilt,4,'Y')@
                                   Matrix.Rotation(yaw+.142*bob,4,'Z')@Matrix.Scale(mag,4)@
                                   Matrix.Translation(-point))
                bone.rotation_euler[0]=base[0]+.15*cos(4.32*t+who)
                bone.rotation_euler[1]=base[1]+.359*beat
                bpy.context.view_layer.update()
                if who==0:
                    p.aim(actor,'R UpperArm','R Forearm',(.31,.27,-.88))
                    p.aim(actor,'R Forearm','R Hand',(.33,.84,-.22+.09*beat))
                if who==2:
                    p.aim(actor,'L UpperArm','L Forearm',(-.13,.34,-.9+.04*bob))
                    p.aim(actor,'L Forearm','L Hand',(-.26,.71,-.19+.11*bob))
            animate.append(respond)
        else:animate.append(turn)
        if i==1:
            def gesture(t,actor=a):
                if orchard_b:
                    f=.5-.5*cos(t*tau/1.34)
                    p.aim(actor,'R UpperArm','R Forearm',(.58,.37,-.71+f*1.58))
                    p.aim(actor,'R Forearm','R Hand',(.17+.48*sin(t*12),.75-.61*f,-.07+1.12*f))
                else:
                    f=.5-.5*cos(min(1.,t/.91)*pi)
                    p.aim(actor,'R UpperArm','R Forearm',(.61,.65,-.72+f*1.28))
                    p.aim(actor,'R Forearm','R Hand',(.21+.32*sin(t*4),.96-.51*f,.36+.64*f))
            animate.append(gesture)

def old_tracks(turf):
    # Bare clay breaks through the sod especially along the old parking rows.
    nt=turf.node_tree
    surf=nt.nodes['Principled BSDF']
    surf.inputs['Specular IOR Level'].default_value=.096
    pos=nt.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    mask=nt.nodes.new('ShaderNodeTexNoise')
    mask.inputs['Scale'].default_value=.57
    mask.inputs['Detail'].default_value=7.
    mask.inputs['Roughness'].default_value=.74
    nt.links.new(pos,mask.inputs[0])
    ramp=nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position=.4
    ramp.color_ramp.elements[1].position=.57
    nt.links.new(mask.outputs[0],ramp.inputs[0])
    soil=nt.nodes.new('ShaderNodeTexImage')
    soil.image=bpy.data.images.load(str(p.base/'forest-floor.jpg'),check_existing=True)
    uv=nt.nodes.new('ShaderNodeVectorMath');uv.operation='MULTIPLY'
    uv.inputs[1].default_value=(.22,.22,.22)
    nt.links.new(pos,uv.inputs[0]);nt.links.new(uv.outputs[0],soil.inputs[0])
    blend=nt.nodes.new('ShaderNodeMixRGB')
    nt.links.new(ramp.outputs[0],blend.inputs[0])
    nt.links.new(surf.inputs[0].links[0].from_socket,blend.inputs[1])
    nt.links.new(soil.outputs[0],blend.inputs[2])
    nt.links.new(blend.outputs[0],surf.inputs[0])
    for x,y,w,d in [(-23,-29,1.5,4),(-19,-27,1.42,5),(-16,-21,4,1.5),(-25,-35,.42,2.2),(-27.1,-37,.61,.7),(-26,-30,2.4,.76),(-13,-16,3,2)]:
        p.water(.009,x,y,w,d,.133,True)
    # Sparse gravel along ruts, chipped pale cores and dark wet margins.
    stones=[mat('Flint',c,.46) for c in ((.072,.062,.044),(.115,.107,.092),(.192,.186,.141))]
    for m in stones:
        v=[];f=[]
        for i in range(1350):
            x=pick([-28,-27,-24,-21.8,-17.8,-14])+u(-1.4,1.4)
            y=u(-38,-12)
            r=u(.019,.091)
            j=len(v)
            v.extend([(x+r,y,0),(x,y+r*.74,0),(x-r,y,0),(x,y-r*.86,0),(x+.23*r,y,r*.64)])
            f.extend([(j+k,j+(k+1)%4,j+4) for k in range(4)])
        mesh('Broken gravel',v,f,m)
    for i in range(32):
        tufts(u(-29,-10),u(-35,-7),.001,u(3,9),u(4,11),u(.06,.23),274)
    for x,y in [(-27,-36),(-24.8,-35),(-21.5,-32),(-17.1,-29),(-16,-23),(-12,-22),(-26,-29)]:
        tufts(x,y,.001,7.79,10.31,.149,1672)

def orchard():
    frame((-27,-46.34,1.49),(-6,72,10.26),32.1)
    landscape()
    turf=mat('Orchard land',(.249,.231,.103) if p.old else (.132,.14,.07),.871,'meadow-turf.jpg',.26)
    box(0,0,-.08,302,310,.16,turf)
    box(0,17,.008,8,158,.015,p.ground)
    screen()
    if p.old:
        gathering()
        speakers()
        for x,y,w,d in [(-26,-39,19,5.9),(-28,-30,31,9.8),(-21.7,-35,5.7,6.5),(-29,-36,5.1,6.4)]:
            tufts(x,y,.001,w,d,.119,4110)
    else:
        speakers()
        # A broken perimeter of woody growth behind the last speaker row.
        for i in range(23):
            tufts(u(-55,40),u(67,79),.0,u(5,18),3.5,u(.75,1.8),96)
        for i in range(35):
            tufts(u(-34,-18),u(-41,-5),.0,u(.98,7),u(1,8),u(.18,.79),263)
        for i in range(25):
            tufts(u(-41,21),u(-9,44),.0,18,14,u(.16,.83),449)
        tufts(-24,-36,0,1.81,1.22,.89,270)
        tufts(-25,-40,0,13.71,4.7,.39,2600)
        tufts(-26,-36,.0,20.3,15.4,.17,8720)
        for i in range(18):
            tufts(u(-30,-20),u(-41,-35),.0,u(.88,2),u(.91,2.8),u(.18,.54),92)
        for i in range(16):
            tufts(u(-36,-19),u(-39,-29),.0,.68,1.35,u(.23,.82),126)
        if orchard_b:old_tracks(turf)



def moving_area(scene,n,out):
    # Render the moving part of each locked camera. Keep the architecture at the
    # exact same sample and use a full-width crop for the physically reflected waves.
    src = out/'master.jpg'
    if not src.exists():
        src.write_bytes((out/'0000.jpg').read_bytes())
    if n==4:
        x,y,w,h=0,540,1600,360
    elif n==2:
        x,y,w,h=(426,462,472,328) if orchard_b else (450,568,344,206)
    else:
        raise ValueError('Only 2 and 4 have in-shot movement')
    r=scene.render
    r.use_border=r.use_crop_to_border=True
    r.border_min_x=x/1600+.000001
    r.border_max_x=min(1.,(x+w)/1600+.000001)
    r.border_min_y=1-(y+h)/900+.000001
    r.border_max_y=1-y/900+.000001
    scene.cycles.denoising_prefilter='FAST'
    scene.cycles.denoising_quality='FAST'
    def composite(k):
        # A rectangular editorial splice. Both layers use the same 3D projection.
        fg=out/f'strip{k:04}.jpg'
        filt=(f'[1:v]scale={w}:{h}:flags=lanczos,format=yuv444p[fg];'
              f'[0:v]format=yuv444p[bg];[bg][fg]overlay={x}:{y}:format=yuv444,format=yuvj444p')
        subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-threads','1',
                        '-filter_complex_threads','1','-i',str(src),'-i',str(fg),
                        '-filter_complex',filt,'-frames:v','1','-c:v','mjpeg',
                        '-q:v','1','-threads','1',str(out/f'{k:04}.jpg')],check=True)
    return composite

def render(n):
    global cinema, cast, ivory, steel, black, blue, stain, grasses, u, pick, animate
    p.setup(n)
    cinema=n in (2,6)
    cast,ivory,steel,black,blue=p.concrete,p.white,p.steel,p.black,p.blue
    stain=mat('Runoff',(.093,.096,.071),.47,'architecture-pbr/concrete-color.jpg',.49)
    grasses=[mat('Verge',c) for c in [(.13,.134,.052),(.084,.11,.044),(.24,.193,.092)]]
    rng=random.Random(211)
    u,pick=rng.uniform,rng.choice
    animate=[]
    scene=p.scene
    scene.view_settings.exposure=.48 if p.old else .49
    if cinema and not p.old:
        scene.view_settings.exposure=.68
    if n==5:
        cast=washed_plaster('Weathered lime',(.268,.257,.223))
        ivory=washed_plaster('Leached paint',(.43,.422,.377))
    if not cinema:
        steel=mat('Marine rail',(.083,.104,.109),.39,None,1,.56)
        scene.world.mist_settings.start=38
        scene.world.mist_settings.depth=288 if p.old else 194
        blue=mat('Pool blue',(.084,.22,.25) if p.old else (.044,.081,.084),.63,'architecture-pbr/plaster-color.jpg',.3)

    scene.render.use_persistent_data=True
    scene.cycles.transparent_max_bounces=8
    motion=bool(os.getenv('MOTION'))
    scene.cycles.samples=int(os.getenv('SPP','2' if p.test or (motion and n==4) else '3'))
    scene.cycles.denoising_prefilter='FAST'
    scene.cycles.denoising_quality='BALANCED'
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=97
    w=int(os.getenv('WIDTH','800' if p.test else ('1280' if motion and n==4 else '1600')))
    scene.render.resolution_x=w
    scene.render.resolution_y=w*9//16
    if cinema:
        # The drive-in proofs only check composition and silhouettes.
        if p.test:
            scene.cycles.samples=1
            scene.cycles.use_denoising=False
            scene.render.resolution_x=640
            scene.render.resolution_y=360
        orchard()
    else:baths()
    out=Path('artifacts/print').resolve()/(str(n)+('b' if orchard_b and cinema else ''))
    out.mkdir(parents=True,exist_ok=True)
    if motion:
        splice=moving_area(scene,n,out)
    num=(18 if n==2 else 24) if motion else 1
    for k in range(int(os.getenv('START','0')),int(os.getenv('END',str(num)))):
        for fn in animate:fn(k/12)
        name='proof.jpg' if p.test else ('strip' if motion else '')+f'{k:04}.jpg'
        if os.getenv('RETAKE') and n in (5,6):name='final.jpg'
        scene.render.filepath=str(out/name)
        bpy.ops.render.render(write_still=True)
        if motion:splice(k)
        elif not p.test and p.old:(out/'master.jpg').write_bytes((out/name).read_bytes())

if __name__=='__main__':
    for n in p.shots or ('4','5','2','6'):render(int(n))
