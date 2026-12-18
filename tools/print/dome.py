"""North Meridian inserts. Run tools/patrol/unpack.mjs before this script.

blender -b -t 1 --python-exit-code 1 -P tools/print/dome.py -- 3 3b 11

3 and 3b are alternative 18-frame, 12 fps archive takes. Shot 11 is a
locked pair of 1920x1080 plates for the window effect. DRAFT=1 renders
single proofs. FFmpeg assembles the fixed-camera regions on 3 and 11.
"""
from pathlib import Path
import os, sys, subprocess
from math import sin, cos, pi, tau, atan2
import bpy
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'patrol'))
import plates as a

out = Path('artifacts/print')
box, bar, mat = a.box, a.tube, a.mat
proof = bool(os.environ.get('DRAFT'))


def write(name):
    a.scene.render.filepath = str((folder / (name + '.jpg')).resolve())
    bpy.ops.render.render(write_still=True)


def service_block():
    # Keep the original observatory shell, entry, and glass. Group the new
    # stairwell and lower workshop along its exposed northern flank.
    wall, edge, pane, zinc = a.white, a.concrete, a.glass, a.steel
    iron = mat('Folded flashing', (.09, .113, .115), .47, metal=.38)
    flue = mat('Roughcast lift core', (.405, .374, .32) if a.old else (.24, .224, .214),
               .73, 'architecture-pbr/concrete-color.jpg', .137)

    def sash(x, y, z, w=1.32, h=1.83):
        box(x,y,z,w+.22,.105,h+.19,iron)
        box(x,y+.065,z,w,.047,h,pane)
        box(x,y+.098,z+.2,w,.026,.068,zinc)
        box(x,y+.098,z,.06,.026,h,zinc)
        box(x,y+.09,z-h/2-.1,w+.38,.36,.17,edge)

    for x,y,w,d,n in [(44,6,18,16,2),(30,10,12,9,1),(-33,7,14,12,2)]:
        height = n*3.92 + .3
        box(x,y,height/2,w,d,height,wall)
        box(x,y,.38,w+.15,d+.14,.76,flue)
        box(x,y,height,w+.6,d+.56,.37,iron)
        fy = y+d/2+.04
        for j in range(n):
            for k in range(int(w//3)):
                sash(x-w/2+1.6+k*3,fy,j*3.92+2.35,1.65)
            box(x,fy,j*3.92+.42,w,.18,.14,edge)
        for side in (-1,1):
            ex=x+side*(w/2-.22)
            bar((ex,fy+.15,.27),(ex,fy+.15,height),.112,iron)
            bar((ex,fy+.15,height+.2),(x,fy+.15,height+1.49),.123,iron)
            roof=box(x+side*w*.25,y,height+.8,w*.522,d+.73,.16,zinc)
            roof.rotation_euler.y = side*atan2(1.3,w/2)
        a.mesh('Gable',[(x-w/2,fy,height),(x+w/2,fy,height),(x,fy,height+1.51)],[(2,1,0)],wall)

    # Lift tower, stair landings, and shielded radio aerial.
    box(36,20,9.1,6.61,7,18.2,flue)
    for j in range(5):
        z=j*3.62
        sash(36,23.547,z+1.94,1.82,1.58)
        box(36,20,z+3.54,7.06,7.36,.235,edge)
        for x in (33.17,38.86):
            box(x,23.56,z+1.82,.36,.24,3.53,edge)
    box(36,20,18.24,7.6,7.76,.32,iron)
    for x,y,z,h in [(37.6,20.7,18.37,7.7),(50,8.4,9.63,4.9),(-37,7,9.65,8.52)]:
        bar((x,y,z-.4),(x,y,z+h),.077,iron)
        for j in range(4):
            v=z+h-1.4+.326*j
            bar((x-.83,y,v),(x+.83,y,v),.041,zinc)
        for side in (-1,1):
            bar((x+side*2,y,z),(x,y,z+h*.66),.027,iron)
    for x in (39.49,45.82):
        for y in (21.86,23.42):
            bar((x,y,0),(x,y,14.5),.096,iron)
    for i in range(4):
        left = i%2 == 1
        def step(k):
            return (45.23-.38*k if left else 40.06+.38*k,3.62*i+.259*k)
        x0,z0=step(0)
        x1,z1=step(14)
        box(x0,22.6,z0+.075,1.5,2,.206,iron)
        for j in range(14):
            x,z=step(j)
            box(x,22.6,z+.11,.41,1.67,.103,zinc)
            if j%3 == 0:
                bar((x,23.38,z),(x,23.38,z+1.1),.048,iron)
        for y in (21.84,23.38):
            for dz in (-.08,1.09):
                bar((x0,y,z0+dz),(x1,y,z1+dz),.067,iron)

    box(42.53,22.65,14.5,6.93,2,.19,iron)
    for j in range(6):
        bar((39.45+1.23*j,23.54,14.5),(39.45+1.23*j,23.54,15.57),.043,iron)
    bar((39.45,23.54,15.57),(45.6,23.54,15.57),.054,iron)
    # Working details give scale at the entrance even after reduction to video.
    for x in (-11.71,11.71):
        bar((x,49.28,.26),(x,49.28,9.73),.087,iron)
        for j in range(6):
            box(x,49.31,j*1.56+.67,.26,.35,.072,edge)
    for x in (-18,-14,15,19,23):
        box(x,34.5,1.52,3.7,3.43,2.94,flue)
        box(x,34.5,3.06,3.84,3.54,.186,zinc)
        box(x,36.24,1.63,3.16,.16,2.04,iron)
        for j in range(10):
            box(x,36.35,.67+.203*j,3.08,.134,.061,zinc)
        bar((x+1.1,34,2.4),(x+1.1,34,3.8),.159,iron)
        bar((x+1.1,34,3.8),(x+1.1,27,3.8),.159,iron)
    # Coping, ramp drainage joints and weathered loading bays.
    for sign in (-1,1):
        for j in range(13):
            x=sign*(12.9+2.16*j)
            box(x,53.6,.15,2.131,.34,.32,edge)
            if j%3 == 1:
                bar((x,53.6,.25),(x,53.6,1.36),.08,iron)
        for height in (.84,1.35):
            bar((sign*15.06,53.6,height),(sign*34.5,53.6,height),.051,iron)
    box(0,45.5,-.13,89,16,.301,flue)
    box(0,56.9,-.1,21.7,9,.253,flue)
    for k in range(6):
        box(0,53.9+k*1.29,.029,20,.032,.005,iron)


eye=Vector((56.5,108.0,1.53))
axis=Vector((-56.5,-108.0,0)).normalized()
right=Vector((axis.y,-axis.x,0))
up=Vector((0,0,1))


def site(x,d,z):
    return Vector((eye.x,eye.y,0))+axis*d+right*x+up*z


def prepare(shot,wide=False):
    global folder
    folder = out / ('3b' if wide else str(shot))
    folder.mkdir(parents=True, exist_ok=True)
    a.setup(shot)
    s = a.scene
    s.render.use_persistent_data=True
    s.render.image_settings.file_format='JPEG'
    s.render.image_settings.quality=97
    s.cycles.samples=2 if proof else (3 if a.old else 4)
    w=768 if proof else (960 if a.old else 1920)
    s.render.resolution_x=w
    s.render.resolution_y=w*9//16
    s.view_settings.exposure=.35 if a.old else .28
    a.observatory(False)
    service_block()
    if a.old:
        sun=next(o for o in s.objects if o.type=='LIGHT')
        sun.rotation_euler=Vector((.49,-.85,-.83)).to_track_quat('-Z','Y').to_euler()
        sun.data.angle=.093
        sun.data.energy=4.3
        if wide:
            return
        plaza=mat('Aggregate',(.193,.177,.141),.94,'road-pbr/color.webp',.32)
        box(35,82,-.081,30,26,.169,plaza)
        for j in range(17):
            y=72+j*1.16
            box(26,y,.057,.3,1.14,.15,a.concrete)
        for j in range(7):
            box(34,72+2.8*j,.006,16,.029,.001,a.black)
        for j in range(6):
            box(27+3.1*j,81,.006,.018,19,.001,a.black)
        a.frame((42,91,1.03),(0,0,17.2),24.35)
    else:
        # Preserve readable, unlit enamel lettering at this low angle.
        panel=next(o for o in s.objects if o.type=='FONT')
        panel.data.size=.685
        panel.data.extrude=.009
        panel.data.materials[0]=mat('Pale enamel',(.82,.811,.756),.51)
        for i in range(21):
            x=a.uniform(61,87)*(-1 if i%2 else 1)
            a.tree(x,a.uniform(-16,6),-2,a.uniform(8,15.1))
        a.frame((2.8,101,.96),(2.5,0,7.81),25.5)


def dress(index, rig):
    # Preserve original textile maps beneath the wardrobe tint.
    body=next(o for o in a.scene.objects if o.name.startswith(('Driver_Body','June_Clothed_Human')) and o.parent==rig)
    t=body.material_slots[0].material.node_tree
    bs=t.nodes['Principled BSDF']
    base=bs.inputs[0].links[0].from_socket
    split=t.nodes.new('ShaderNodeSeparateXYZ')
    pos=t.nodes.new('ShaderNodeNewGeometry')
    t.links.new(pos.outputs['Position'],split.inputs[0])
    hem=t.nodes.new('ShaderNodeMath')
    hem.operation='GREATER_THAN'
    hem.inputs[1].default_value=.914 if index in (1,3) else .814
    t.links.new(split.outputs['Z'],hem.inputs[0])
    tone=t.nodes.new('ShaderNodeMixRGB')
    tone.inputs[0].default_value=.77 if index in (1,2) else .4
    tone.inputs[2].default_value=[(.26,.111,.031),(.51,.624,.682),(.72,.74,.667),(.36,.112,.033),(.1,.135,.07)][index]+(1.,)
    t.links.new(base,tone.inputs[1])
    coat=t.nodes.new('ShaderNodeMixRGB')
    coat.inputs[1].default_value=[(.039,.041,.051),(.093,.059,.042),(.044,.052,.063),(.118,.099,.063),(.045,.07,.076)][index]+(1.,)
    t.links.new(hem.outputs[0],coat.inputs[0])
    t.links.new(tone.outputs[0],coat.inputs[2])
    t.links.new(coat.outputs[0],bs.inputs[0])


def observers(wide=False):
    actors=[]
    axis=Vector((-42,-91,0)).normalized()
    right=Vector((axis.y,-axis.x,0))
    # Measure the sole after posing, not the nominal pelvis height.
    group=[
        (-.26,6.96,-.12,.99),(.43,6.68,.07,.97),(1.15,6.91,.18,1.06),
        (1.78,6.67,.26,.94),(2.51,7.02,.21,1.025)]
    if wide:
        group=[(-.79,14.9,-.124,.99),(.083,14.5,-.25,.957),(.98,15.44,.37,1.07),
               (2.14,13.83,.683,.94),(3.35,14.42,-.396,1.035)]
    for i,(offset,distance,yaw,scale) in enumerate(group):
        p=Vector((42,91,0))+distance*axis+right*offset
        if wide: p=site(offset,distance,0)
        female=i in (1,3)
        rig=a.person('june' if female else 'anonymous-driver',
                     [(4.5,2,.7),(3,2,1),(4,5,6),(3,1.4,.56),(2.3,2.25,1.2)][i])
        a.stand(rig)
        pivot=a.link('Staff',None)
        rig.parent=pivot
        heading=-.431+yaw
        rot=Matrix.Rotation(heading+(pi if female else 0),4,'Z')
        pivot.matrix_world=Matrix.Translation(p)@rot@Matrix.Scale(scale,4)@Matrix.Translation(-a.point(rig,'Pelvis'))
        bpy.context.view_layer.update()
        if wide:
            # A relaxed stance, weight on one leg. Re-aim the feet so the
            # raised boots of the driving rig meet the apron heel and toe.
            leg='L ' if i%2 else 'R '
            step=right*(.216 if i%2 else -.184)-axis*(.121 if i%3 else -.175)
            a.aim(rig,leg+'Thigh',leg+'Calf',step-up)
            a.aim(rig,leg+'Calf',leg+'Foot',step*.19+axis*.107-up)
            for side in ('L ','R '):
                toe=Matrix.Rotation(heading,3,'Z')@Vector((.1 if side=='R ' else -.1,1,-.51 if not female else -.33))
                a.aim(rig,side+'Foot',side+'Toe0',toe)
        dress(i,rig)
        deps=bpy.context.evaluated_depsgraph_get()
        body=next(o for o in rig.children if o.name.startswith(('Driver_Body','June_Clothed_Human')))
        posed=body.evaluated_get(deps)
        pivot.location.z+=(.024 if wide else .013)-min((posed.matrix_world@v.co).z for v in posed.data.vertices)
        bpy.context.view_layer.update()
        actors.append((rig, [rig.pose.bones['Bip01 '+name].matrix_basis.copy()
                             for name in ('Spine','Neck')]))
        head=a.point(rig,'Head')
        if i in (0,1,4):
            hair=mat('Brushed hair',[(.14,.099,.051),(.089,.047,.022),None,None,(.051,.032,.018)][i])
            for j in range(12):
                u=tau*j/12
                offset=Matrix.Rotation(heading,3,'Z')@Vector((.071*cos(u),-.026+.077*sin(u),.141+.054*sin(u)))
                bpy.ops.mesh.primitive_uv_sphere_add(segments=9,ring_count=7,location=head+offset)
                tuft=bpy.context.object
                tuft.scale=(.049,.061,.074+.013*sin(j*31))
                tuft.data.materials.append(hair)
                for poly in tuft.data.polygons:poly.use_smooth=True
                saved=tuft.matrix_basis.copy()
                tuft.parent=rig
                tuft.parent_type='BONE'
                tuft.parent_bone='Bip01 Head'
                tuft.matrix_basis=Matrix.Identity(4)
                bpy.context.view_layer.update()
                tuft.matrix_parent_inverse=tuft.matrix_world.inverted()@saved
        if i in (2,4):
            for eye in ('LEye','REye'):
                bpy.ops.mesh.primitive_torus_add(major_segments=20,minor_segments=5,major_radius=.036,
                    minor_radius=.005,location=a.point(rig,eye)+Vector((0,.028,0)),rotation=(pi/2,0,heading))
                spec=bpy.context.object
                spec.data.materials.append(a.black)
                saved=spec.matrix_basis.copy()
                spec.parent=rig
                spec.parent_type='BONE'
                spec.parent_bone='Bip01 Head'
                spec.matrix_basis=Matrix.Identity(4)
                bpy.context.view_layer.update()
                spec.matrix_parent_inverse=spec.matrix_world.inverted()@saved
    return actors


def wave(actors,t):
    for i,(rig,rest) in enumerate(actors):
        # A glance and a lean towards the camera break the line of shoulders.
        nod=.06*sin(5*t+.76*i)
        look=[.16,.095,-.068,.15,-.17][i]+.105*sin(t*3.3+i)
        for j,(name,axis,theta) in enumerate([('Spine','Y',nod*.62),('Neck','Z',look)]):
            bone=rig.pose.bones['Bip01 '+name]
            bone.matrix_basis=rest[j]
            bpy.context.view_layer.update()
            pivot=bone.matrix.translation.copy()
            matrix=Matrix.Rotation(theta,4,rig.matrix_world.inverted().to_3x3()@Vector((0,1,0) if axis=='Y' else (0,0,1)))@bone.matrix
            matrix.translation=pivot
            bone.matrix=matrix
            bpy.context.view_layer.update()
        # Stagger the two broad waves and a smaller greeting from the middle.
        waving=i in (0,2,4)
        arm='L ' if i==4 else 'R '
        sign=-1 if i==4 else 1
        ph=7.14*t+i*1.34
        motion=.04*sin(3.47*t+i*1.4)
        if waving:
            start=[-.64,0,.43,0,-.08][i]
            lift=min(1,max(0,(t-start)*2.3))
            lift=lift*lift*(3-2*lift)
            reach=.69 if i!=2 else .41
            a.aim(rig,arm+'UpperArm',arm+'Forearm',
                  (sign*(.22+lift*reach),.24+motion,-1+(1.38+motion)*lift))
            swing=sin(ph)*.62
            a.aim(rig,arm+'Forearm',arm+'Hand',(sign*(.11+swing*lift),.39,-1+2*lift))
            a.aim(rig,arm+'Hand',arm+'Finger1',(sign*(.19+lift*sin(ph+.47)*.81),.21,-1+2*lift))
        else:
            a.aim(rig,arm+'UpperArm',arm+'Forearm',(.21+motion,.18+motion,-1))
            a.aim(rig,arm+'Forearm',arm+'Hand',(-.21+motion,.36+motion,-1))


def greeting(actors,t):
    for i,(rig,rest) in enumerate(actors):
        # Camera right and the line of sight are the basis of the gestures.
        phase=2.96*t+i*1.41
        lean=[-.093,.102,.063,-.082,.097][i]+.032*sin(phase)
        look=[.14,.17,-.29,.14,-.31][i]+.16*sin(phase+1.8)
        for j,(name,axis_of_rotation,angle) in enumerate([
            ('Spine',axis,lean),('Neck',up,look)]):
            bone=rig.pose.bones['Bip01 '+name]
            bone.matrix_basis=rest[j]
            bpy.context.view_layer.update()
            pivot=bone.matrix.translation.copy()
            local=rig.matrix_world.inverted().to_3x3()@axis_of_rotation
            matrix=Matrix.Rotation(angle,4,local)@bone.matrix
            matrix.translation=pivot
            bone.matrix=matrix
            bpy.context.view_layer.update()
        def arm(side,shoulder,elbow,hand):
            def vec(d):
                return right*d[0]-axis*d[1]+up*d[2]
            a.aim(rig,side+' UpperArm',side+' Forearm',vec(shoulder))
            a.aim(rig,side+' Forearm',side+' Hand',vec(elbow))
            a.aim(rig,side+' Hand',side+' Finger1',vec(hand))
        s=sin(phase)
        if i==0:
            sway=sin(7.45*t+.35)
            arm('R',(-.93,.36,.16+.16*s),(.67*sway,.14,1),(.81*sway,.12,1))
            arm('L',(.51,-.27,-1),(-.56,.38,-.39),(-.45,.19,-.8))
        elif i==1:
            arm('L',(.61,.17,-1),(-.6,.47,-.12),(-1,.55,-.12))
            arm('R',(-.19,.45,-1),(.88,.27,.23+.13*s),(.86,.19,.27))
        elif i==2:
            # The centre technician shades his eyes, then waves.
            rise=min(1,max(0,(t-.41)*2.13))
            rise=rise*rise*(3-2*rise)
            sweep=.63*sin(t*7.82-3.3)
            arm('R',(-.8,.44,.56+.22*rise),(.63*(1-rise)+rise*sweep,.13,1),
                (.98*(1-rise)+rise*sweep,-.18,.3+.59*rise))
            arm('L',(.07,.21,-1),(-.296,.13,-1),(-.16,0,-1))
        elif i==3:
            arm('L',(.51,.4,-.65),(.74,.4,.4+.22*s),(.61,.25,.61+.31*s))
            arm('R',(-.76,-.14,-1),(.58,.46,-.41),(.26,.41,-.54))
        else:
            # The last person turns back towards the group mid-greeting.
            rise=.5+.5*cos(t*3.21-.53)
            arm('L',(.54,.18,-1+1.23*rise),(.51*sin(phase*2),.61,-.3+1.22*rise),
                (.61*sin(phase*2+.6),.44,-.41+1.3*rise))
            arm('R',(-.71,.14,-1),(.32,.49,-.45),(.28,.23,-.8))


def headland():
    # Side banks are built in corridor coordinates and kept clear of the cast.
    turf=mat('High pasture',(.246,.224,.097),.86,'meadow-turf.jpg',.53)
    stone=mat('Fractured granite',(.227,.206,.159),.94,'rock-face.jpg',.33)
    pitch=mat('Service road',(.151,.139,.121),.83,'road-pbr/color.webp',.34)
    def bank(s,d):
        return (5.82+.069*d+.67*sin(d*.43+s*1.28)+1.61*sin(d*.194+s))
    def fall(x,d,s):
        return -.063+max(0,x-bank(s,d))*.185*(1.09+.41*sin(d*.321+s)+.31*sin(d*.49-x*.37))
    for side in (-1,1):
        v,f=[],[]
        for j in range(103):
            d=-1+j*.661
            width=bank(side,d)
            for i in range(32):
                x=width+i*.72
                k=len(v)
                v.append(site(side*x,d,fall(x,d,side)+a.uniform(-.106,.106)*min(1,.36*i)))
                if i and j:f.append((k-33,k-32,k,k-1))
        ground=a.mesh('Upland',v,f,turf)
        for p in ground.data.polygons:p.use_smooth=True
        for j in range(42):
            d=a.uniform(12,61)
            x=bank(side,d)+a.uniform(4,21)+.158*d
            a.tree(*site(side*x,d,fall(x,d,side)-.44),a.uniform(2.42,8.8))
        for j in range(121):
            d=a.uniform(2.5,43)
            x=bank(side,d)+a.uniform(.05,8.7)
            centre=site(side*x,d,fall(x,d,side))
            a.reeds(*centre,.734,1.41,a.uniform(.24,.76),44)
        # Reuse the same chipped stone meshes with varied placement.
        for k in range(5):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1)
            o=bpy.context.object
            o.data.materials.append(stone)
            for v in o.data.vertices:
                v.co*=a.uniform(.79,1.17)
                v.co.z=min(.71,v.co.z)
            o.hide_render=True
            for j in range(18):
                d=a.uniform(7,37)
                x=bank(side,d)+a.uniform(.31,7.36)
                centre=site(side*x,d,fall(x,d,side)-.19)
                size=a.uniform(.25,1.53)
                b=a.echo(o,centre,a.uniform(0,pi),size)
                b.scale.x*=1.63
                b.scale.z*=.723
                b.rotation_euler.y+=a.uniform(-.39,.39)
    slab=box(*site(.15,22,-.052),10.5,41,.144,pitch)
    slab.rotation_euler.z=atan2(right.y,right.x)
    # The verge close to the lens drops below the people in the frame.
    for side in (-1,1):
        for j in range(23):
            x=side*a.uniform(3.23,4.81)
            d=a.uniform(3.4,6.21)
            a.reeds(*site(x,d,.017),1.29,.76,a.uniform(.11,.51),54)


def bough():
    # A low branch with alternating leaflets on the camera side of the lens.
    bark=mat('Rowan bark',(.073,.046,.024),.81)
    foliage=[mat('Rowan leaf',c,.57) for c in ((.083,.107,.024),(.151,.172,.052),(.054,.081,.021))]
    v,f=[],[]
    for side,depth in [(-1,1.43),(1,2.14)]:
        def treepoint(t):
            x=side*(.808-.487*t)
            return site(x*depth,depth+.132*sin(4.31*t),eye.z+depth*(.157+.347*t+.046*sin(5.31*t+side)))
        for i in range(9 if side<0 else 7):
            p=treepoint(i/11)
            tip=treepoint((i+1)/11)
            bar(p,tip,.034-.00261*i,bark)
            delta=right*a.uniform(-.163,.135)+up*a.uniform(-.262,.138)+axis*a.uniform(-.16,.28)
            if i<2 or (side==1 and i>7):
                continue
            bar(p,p+delta,.0065,bark)
            for j in range(9):
                root=p+delta*((j+1)/9)
                s=1 if j%2 else -1
                ray=right*s*a.uniform(.059,.116)+up*a.uniform(-.069,.049)+axis*a.uniform(-.061,.025)
                edge=up*.026+axis*a.uniform(-.023,.031)
                k=len(v)
                v.extend((root,root+.36*ray-edge,root+.61*ray-edge*.81,root+ray,root+.48*ray+edge,root+.51*ray+axis*.014))
                f.extend([(k,k+1,k+5),(k+1,k+2,k+5),(k+2,k+3,k+5),(k+3,k+4,k+5),(k+4,k,k+5)])
    leaves=a.mesh('Rowan foliage',v,f,foliage[0])
    for m in foliage[1:]:leaves.data.materials.append(m)
    for j,p in enumerate(leaves.data.polygons):p.material_index=(j//5)%3


def establish():
    s=a.scene
    s.cycles.samples=2 if proof else 3
    s.cycles.denoising_prefilter='FAST'
    cam=a.cam.data
    cam.dof.use_dof=True
    cam.dof.focus_distance=14.7
    cam.dof.aperture_fstop=1.38
    s.view_settings.exposure=.25
    headland()
    bough()
    # A parked county car gives the very large drum an everyday scale.
    for o in a.glb(a.out/'uploaded-car.glb'):
        if 'Glass' in o.name:
            for slot in o.material_slots:slot.material=a.glass
        o.matrix_world=Matrix.Translation(site(-4.77,19.3,.047))@Matrix.Rotation(.572,4,'Z')@o.matrix_world
    # A handrail crossing the apron beyond the group.
    for side in (-1,1):
        for i in range(6):
            x=side*(3.3+1.46*i)
            bar(site(x,27,0),site(x,27,.96),.047,a.steel)
        for h in (.48,.95):
            bar(site(side*3.3,27,h),site(side*10.6,27,h),.047,a.steel)


def operator(t):
    # A short sidestep past a branch, with the observer kept in focus.
    p=eye+right*(t-.72)*.239+up*(.015*sin(4.72*t))
    a.frame(p,(3,2.1,15.94+.46*sin(t*1.92)),27.3)


def reuse_apron(bounds):
    # Camera and sky are fixed. Render the first frame at full width and
    # update the region enclosing every moving object and shadow thereafter.
    r=a.scene.render
    r.use_border=True
    r.use_crop_to_border=False
    r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=bounds


def assemble(src, moving, left, top, w, h):
    # Keep several pixels inside the border to avoid its JPEG edge.
    dst=moving.with_name('assembled.jpg')
    overlay=f'[1:v]crop={w}:{h}:{left}:{top}[patch];[0:v][patch]overlay={left}:{top}:format=yuv444'
    subprocess.run(['ffmpeg','-loglevel','error','-threads','1','-filter_complex_threads','1',
                    '-i',str(src),'-i',str(moving),'-filter_complex',overlay,'-q:v','1',
                    '-threads','1','-y',str(dst)],check=True)
    dst.replace(moving)


def feed_lines():
    # An old oil-filled transformer and its three porcelain bushings.
    rusty=mat('Armoured service board',(.09,.114,.096),.45,'architecture-pbr/metal-color.jpg',.37)
    ceramic=mat('Porcelain',(.43,.42,.352),.21)
    x,y=-28,51
    box(x,y,.22,8.5,5,.51,a.concrete)
    box(x,y,2.04,4,2.9,3.26,rusty)
    box(x,y,3.7,4.25,3.2,.176,a.steel)
    for k in range(14):
        box(x-1.79+k*.273,y+1.64,2.06,.093,.48,2.73,a.steel)
    for side in (-1,1):
        X=x+side*3.51
        bar((X,y,.25),(X,y,7.1),.132,a.wood)
        box(X,y,6.64,.24,3.34,.25,a.wood)
        for j in (-1,0,1):
            y0=y+1.21*j
            bar((X,y0,6.66),(X,y0,7.15),.092,ceramic)
            for k in range(4):
                bar((X,y0,6.76+.096*k),(X,y0,6.794+.096*k),.152,ceramic)
            v=x+1.32*j
            if side==1:
                bar((v,y,3.71),(v,y,4.91),.138,ceramic)
                for k in range(6):
                    bar((v,y,4.1+.114*k),(v,y,4.16+.114*k),.239,ceramic)
            def cable(t):
                return (X+t*(v-X),y0+t*(y-y0),7.18-2.32*t-2.38*t*(1-t))
            for i in range(10):
                bar(cable(i/10),cable((i+1)/10),.035,a.black)
            if side<0:
                def line(t):
                    return (X-30*t,y0+2*t,7.14-7.46*t*(1-t))
                for i in range(18):
                    bar(line(i/18),line((i+1)/18),.037,a.black)
    # Low steel fence, with clear sightlines through the unlit station.
    for i in range(8):
        X=x-5.4+1.55*i
        bar((X,y+3.5,0),(X,y+3.5,2.46),.053,a.steel)
    for z in (.31,1.94,2.21):
        bar((x-5.4,y+3.5,z),(x+5.46,y+3.5,z),.037,a.steel)
    for k in range(49):
        X=x-5.4+.226*k
        bar((X,y+3.5,.31),(X,y+3.5,2.21),.017,a.steel)


def standing_water(level):
    # A plane of water intersects aggregate with centimetre-scale variation.
    # Its irregular banks follow changes in level, including detached pools.
    from mathutils.noise import noise
    wet=mat('Worn apron',(.079,.083,.095),.44,'road-pbr/color.webp',.32)
    wet.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.22
    def z_at(x,y):
        X,Y=x-2.71,y-90.4
        pool=(X/5.76)**2+(Y/6.87)**2
        bank=min(.036,(pool-.92)*.036)
        bank+=.033*noise((x*.52,y*.28,7.9))+.016*noise((x*1.4,y*1.71,4.87))
        bank+=.008*noise((x*5.2,y*5.6,3.28))+.011*sin(y*1.7-x*.59)
        return max(.042,level+bank)
    v,f=[],[]
    nx,ny=276,357
    for j in range(ny):
        y=62+j*(38.6/(ny-1))
        for i in range(nx):
            x=-9.56+i*(19.12/(nx-1))
            k=len(v)
            v.append((x,y,z_at(x,y)))
            if i and j:
                f.append((k-nx-1,k-nx,k,k-1))
    a.mesh('Pitch and gravel',v,f,wet)
    surface=a.water(level,0,81,19.15,38.69,.036)
    shader=surface.data.materials[0].node_tree
    bump=next(n for n in shader.nodes if n.type=='BUMP')
    bump.inputs['Distance'].default_value=.00236
    bump.inputs['Strength'].default_value=.073
    b=shader.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value=.75
    b.inputs['Base Color'].default_value=(.016,.017,.018,1)
    # Chips of the same gravel collect near the catch basins.
    for idx in range(3):
        v,f=[],[]
        chip=mat('Stone',[(.073,.069,.058),(.04,.044,.048),(.12,.113,.086)][idx],.44)
        for i in range(2300):
            x=a.uniform(-9.58,9.58)
            y=a.uniform(79,100.8)
            z=z_at(x,y)
            if z<level+.0005:
                continue
            r=a.uniform(.004,.042)
            h=a.uniform(.13,.62)*r
            k=len(v)
            for t in range(5):
                u=t*tau/5+r*13
                v.append((x+cos(u)*r,y+sin(u)*r*.7,z-.003))
            v.append((x+.16*r,y-.22*r,z+h))
            for t in range(5):
                f.append((k+t,k+(t+1)%5,k+5))
        a.mesh('Scattered aggregate',v,f,chip)
    for side in (-1,1):
        for i in range(12):
            a.reeds(side*a.uniform(9.87,10.44),a.uniform(53,88),-.023,
                    a.uniform(.21,1.1),1.58,a.uniform(.17,.69),75)
        for k in range(9):
            a.reeds(side*a.uniform(13,32),a.uniform(50,56),-.023,3.6,2,.64,122)


def reflections():
    feed_lines()
    level=.084
    standing_water(level)
    # The lower west window in the supplied mesh. The added surface sits
    # behind the zinc glazing bars, visible only to glossy reflection rays.
    loc=Vector((7.392,49.396,3.66))
    reflected=Vector((loc.x,loc.y,2*level-loc.z))
    bpy.context.view_layer.update()
    pixel=world_to_camera_view(a.scene,a.cam,reflected)
    print('Reflected window UV',pixel.x,1-pixel.y,flush=True)
    warm=mat('Darkroom lamp',(.075,.044,.017))
    b=warm.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value=(1,.30,.046,1)
    # Secondary rays from the pool travel about 41 m before reaching the
    # pane. Suppress the much shorter reflections between glazed surfaces.
    nt=warm.node_tree
    path=nt.nodes.new('ShaderNodeLightPath')
    reach=nt.nodes.new('ShaderNodeMath')
    reach.operation='GREATER_THAN'
    reach.inputs[1].default_value=33
    nt.links.new(path.outputs['Ray Length'],reach.inputs[0])
    gain=nt.nodes.new('ShaderNodeMath')
    gain.operation='MULTIPLY'
    gain.inputs[1].default_value=3.38
    nt.links.new(reach.outputs[0],gain.inputs[0])
    nt.links.new(gain.outputs[0],b.inputs['Emission Strength'])
    warm.cycles.emission_sampling='NONE'
    lamp=box(*loc,2.021,.009,2.132,warm)
    lamp.visible_camera=False
    lamp.visible_diffuse=False
    lamp.visible_shadow=False
    lamp.visible_transmission=False
    lamp.visible_volume_scatter=False
    if proof:
        write('test')
    else:
        lamp.hide_render=True
        write('0000')
        lamp.hide_render=False
        a.scene.cycles.samples=9
        reuse_apron((.361,.501,.239,.386))
        write('lit')
        assemble(folder/'0000.jpg',folder/'lit.jpg',730,710,190,96)


def run():
    for token in a.shots or ('3','11'):
        if token=='3b':
            prepare(3,True)
            actors=observers(True)
            establish()
            for k in ([8] if proof else range(18)):
                operator(k/12)
                greeting(actors,k/12)
                write('test' if proof else f'{k:04d}')
            continue
        shot=int(token)
        if shot not in (3,11):
            raise ValueError('Expected shot 3, 3b or 11')
        prepare(shot)
        if shot==3:
            actors=observers()
            for k in ([10] if proof else range(18)):
                wave(actors,k/12)
                write('test' if proof else f'{k:04d}')
                if k==0:
                    reuse_apron((.217,.842,.088,.511))
                elif not proof:
                    assemble(folder/'0000.jpg',folder/f'{k:04d}.jpg',216,272,582,212)
        elif shot==11:
            reflections()


if __name__=='__main__':
    run()
