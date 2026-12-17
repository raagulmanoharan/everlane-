"""Blender 4.3.2, run from the game root. Original metric architectural models.
blender -b -t 4 -P tools/headlands/build.py -- [absolute path to overcast HDRI]
+Y faces the road, +Z up. glTF maps these to -Z and +Y in the county.
"""
import bpy, sys, math, random, gzip
import numpy as np
from math import sin, cos, pi, tau
from mathutils import Vector
from pathlib import Path

out = Path('public/assets/headlands').resolve()
proof = Path('artifacts/headlands/blender').resolve()
for d in (out, proof):
    d.mkdir(parents=True, exist_ok=True)
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.resolution_x, scene.render.resolution_y = 1200,1080
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('North Atlantic skylight')
scene.world.use_nodes=True
wn=scene.world.node_tree
bg=wn.nodes['Background']
if args:
    env=wn.nodes.new('ShaderNodeTexEnvironment')
    env.image=bpy.data.images.load(args[0])
    wn.links.new(env.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value=1.1
else:
    bg.inputs[0].default_value=(.7,.79,.88,1)
    bg.inputs[1].default_value=.72
rng=random.Random(701)
rand=rng.random

# Tileable erosion field. Long, fine channels are concentrated at the coping.
def weather():
    n=672
    r=np.random.default_rng(932)
    def field(w,h):
        grid=r.normal(size=(h,w)).astype(np.float32)
        y,x=np.mgrid[0:n,0:n].astype(np.float32)
        x*=w/n
        y*=h/n
        i,j=x.astype(int),y.astype(int)
        u,v=x-i,y-j
        u*=u*(3-2*u)
        v*=v*(3-2*v)
        return ((1-u)*grid[j,i]+u*grid[j,(i+1)%w])*(1-v)+((1-u)*grid[(j+1)%h,i]+u*grid[(j+1)%h,(i+1)%w])*v
    cloud=sum(field(k,k)*k**(-.35) for k in [4,12,32,72,147,286,512])
    flake=np.clip((cloud+field(290,290)*.24-1.05)*4,0,1)
    drip=np.maximum(0,field(118,4)+.67*field(365,10)-.42)
    patina=np.clip(.91-.093*cloud-.18*flake-.118*drip+.05*field(650,650),.22,1)
    img=bpy.data.images.new('Mineral runoff',width=n,height=n,alpha=False)
    px=np.ones((n,n,4),np.float32)
    for i in range(3):
        px[:,:,i]=(patina*(1-i*.04*flake))**2.2
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw=str(proof/'runoff.jpg')
    img.file_format='JPEG'
    img.save()
    return bpy.data.images.load(img.filepath_raw)

stain=weather()
def material(label,rough,metal,emission=None):
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    n=m.node_tree.nodes
    link=m.node_tree.links.new
    bs=n['Principled BSDF']
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    col=n.new('ShaderNodeVertexColor')
    col.layer_name='Finish'
    if emission:
        bs.inputs['Emission Color'].default_value=(*emission,1)
        bs.inputs['Emission Strength'].default_value=1.8
        link(col.outputs['Color'],bs.inputs['Base Color'])
    else:
        tex=n.new('ShaderNodeTexImage')
        tex.image=stain
        mix=n.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        link(tex.outputs[0],mix.inputs[1])
        link(col.outputs[0],mix.inputs[2])
        link(mix.outputs[0],bs.inputs['Base Color'])
        bump=n.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.24
        bump.inputs['Distance'].default_value=.025
        link(tex.outputs[0],bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])
    m.use_backface_culling=True
    return m
mats=[material('Limewashed masonry',.79,0),material('Pitted zinc and wrought iron',.45,.48),
      material('Dark wired glass',.22,.32),material('Fresnel optic',.22,.05,(1,.69,.29))]
# Colours in scene-linear space. Per-corner occlusion avoids a runtime AO pass.
lime=(0,(.78,.755,.68))
concrete=(0,(.45,.425,.37))
stone=(0,(.18,.174,.155))
zinc=(1,(.44,.51,.51))
copper=(1,(.255,.313,.30))
rust=(1,(.23,.125,.073))
steel=(1,(.102,.114,.117))
black=(1,(.033,.039,.041))
glass=(2,(.054,.084,.11))
light=(3,(.86,.63,.26))
def tint(mat,amount):
    return mat[0],tuple(min(1,c*amount) for c in mat[1])

class Shell:
    def __init__(self):
        self.verts=[];self.faces=[];self.uv=[];self.color=[];self.slots=[]
    def face(self,points,m,uv=None,ao=None):
        start=len(self.verts)
        count=len(points)
        self.verts.extend(points)
        self.faces.append(tuple(range(start,start+count)))
        self.slots.append(m[0])
        if uv is None:
            w=(Vector(points[1])-Vector(points[0])).length/9
            h=(Vector(points[-1])-Vector(points[0])).length/11
            u,v=rand(),rand()
            uv=[(u,v),(u+w,v),(u+w,v+h),(u,v+h)][:count]
        self.uv.extend(uv)
        for i in range(count):
            self.color.extend((*[c*(ao[i] if ao else 1) for c in m[1]],1))
    def finish(self,name):
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.verts,[],self.faces)
        for m in mats:data.materials.append(m)
        data.polygons.foreach_set('material_index',np.array(self.slots,dtype=np.int32))
        data.uv_layers.new(name='Rain').data.foreach_set('uv',np.array(self.uv,dtype=np.float32).ravel())
        colors=data.color_attributes.new('Finish','FLOAT_COLOR','CORNER')
        colors.data.foreach_set('color',np.array(self.color,dtype=np.float32))
        data.color_attributes.active_color=colors
        data.update()
        ob=bpy.data.objects.new(name,data)
        scene.collection.objects.link(ob)
        return ob

def radial(a,r,h,t=0):
    return Vector((cos(a)*r-sin(a)*t,sin(a)*r+cos(a)*t,h))

def box(center,size,mat,a=0):
    u,v,w=[Vector(k)*l*.5 for k,l in zip(((cos(a),sin(a),0),(-sin(a),cos(a),0),(0,0,1)),size)]
    c=Vector(center)
    for x,y,z in [(u,v,w),(v,w,u),(w,u,v)]:
        for sign in (-1,1):
            d=c+sign*z
            mesh.face([d-x-sign*y,d+x-sign*y,d+x+sign*y,d-x+sign*y],mat)

def rod(p,q,r,m,sides=5):
    a,b=Vector(p),Vector(q)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    last=u
    for i in range(1,sides+1):
        t=i*tau/sides
        nxt=u*cos(t)+v*sin(t)
        mesh.face([a+last,a+nxt,b+nxt,b+last],m)
        last=nxt

def course(z0,r0,z1,r1,mat,n=64,shade=(1,1),variation=0,offset=0):
    for i in range(n):
        a,b=(i+offset)*tau/n,(i+offset+1)*tau/n
        uv=[(t*r*.115,h*.067) for t,h,r in [(a,z0,r0),(b,z0,r0),(b,z1,r0),(a,z1,r0)]]
        mesh.face([radial(a,r0,z0),radial(b,r0,z0),radial(b,r1,z1),radial(a,r1,z1)],
                  tint(mat,1-rand()*variation),uv,[shade[0]]*2+[shade[1]]*2)
def band(h,r,depth,m,n=64,width=.23):
    course(h,r-width,h,r,m,n)
    course(h,r,h+depth,r,m,n,(.62,1))
    course(h+depth,r,h+depth,r-width,m,n)
def row(z,r,width,height,n):
    for i in range(n):
        a=(i+.5)*tau/n
        def block(d,y,w,h,m,t=0):
            box(radial(a,r+d,z+y,t),(.17,w,h),m,a)
        block(.024,0,width+.36,height+.4,stone)
        block(.127,0,width,height,glass)
        block(.18,-height*.5-.09,width+.45,.16,concrete)
        block(.19,height*.5+.1,width+.32,.17,concrete)
        for side in (-1,1):
            block(.17,0,.10,height,steel,width*.49*side)
        block(.16,0,.056,height,black)
        for y in [-.20,.19]:block(.17,y*height,width,.054,steel)
        # Iron oxide carried by rain from one or both ends of the ledge.
        for t in [-.43,.35]:
            length=.6+rand()*1.9
            h=z-height*.5-.13
            points=[radial(a,r+.025,h,t*width+.073),radial(a,r+.025,h,t*width-.073),
                    radial(a,r+.025,h-length,t*width)]
            mesh.face(points,tint(rust,1.38))
def walk(h,r,wall,n):
    band(h-.24,r,.24,steel,64,r-wall+.22)
    for z in [h+.56,h+1.14]:band(z,r-.1,.062,black,64,.067)
    for i in range(n):
        a=tau*i/n
        box(radial(a,r-.14,h+.55),(.083,.085,1.22),black,a)
        box(radial(a,wall,h-1.02),(.33,.28,2.12),steel,a)
        rod(radial(a,wall+.05,h-1.85),radial(a,r-.21,h-.15),.117,steel)
        box(radial(a,(wall+r)*.5,h-.26),(r-wall,.17,.22),steel,a)
        box(radial(a,wall+.03,h-1.9),(.36,.41,.25),rust,a)

def wing(x,y,w,d,h,rise,keeper=False):
    # Same footprints as the game. Street is in +Y in this work file.
    mat=tint(concrete,.64) if keeper else concrete
    face=y+d/2
    box((x,y,h/2),(w,d,h),mat)
    box((x,y,.61),(w+.23,d+.21,1.16),stone)
    box((x,y,h-.25),(w+.21,d+.20,.3),tint(stone,1.56))
    peak=h+rise
    for sign in (-1,1):
        end=y+sign*d/2
        mesh.face([(x+sign*w/2,end,h),(x-sign*w/2,end,h),(x,end,peak)],mat)
        eave=x+sign*(w/2+.47)
        top=[(eave,y-sign*(d/2+.44),h-.05),(eave,y+sign*(d/2+.44),h-.05),
             (x,y+sign*(d/2+.44),peak+.22),(x,y-sign*(d/2+.44),peak+.22)]
        mesh.face(top,tint(steel,.72))
        rod(top[0],top[1],.16,black)
        for i in (0,1):
            rod(top[i],top[3-i],.154,copper)
        for n in range(1,10):
            v=(y-d/2)+d*n/10
            rod((x,v,peak+.27),(eave,v,h-.03),.055,copper,4)
        rod((eave,face-.31,h),(eave,face-.31,.63),.09,steel)
    rod((x,y-d/2-.55,peak+.2),(x,face+.55,peak+.2),.2,steel)
    # Recessed staff door, lintel, cast steps and rails.
    f=face+.16
    box((x,f,2.32),(3.04,.36,3.86),stone)
    box((x,f+.19,2.34),(2.58,.15,3.31),black)
    box((x,f+.28,2.31),(2.34,.07,3.09),tint(copper,.44))
    box((x,f+.36,2.31),(.06,.1,3.12),steel)
    box((x,f+.23,4.24),(3.5,.74,.22),concrete)
    for sign in (-1,1):
        box((x+sign*.17,f+.45,2.19),(.06,.09,.54),zinc)
        rod((x+sign*1.49,f+.26,1.94),(x+sign*1.49,f+2.42,1.15),.057,steel)
        for at,z in ((.65,1.8),(2.28,1.21)):
            rod((x+sign*1.49,f+at,z),(x+sign*1.49,f+at,z-1.14),.056,steel)
    for n in range(5):
        box((x,f+.45+n*.42,.46-n*.086),(3.13,.56,.88-n*.172),tint(stone,1+n*.094))
    # Thick stone reveals, painted mullions and deep zinc sills.
    for level in ([3.02] if keeper else [3.66,7.52]):
        for sign in (-1,1):
            u=x+sign*w*.308
            for dep,width,height,m in ((0,2.38,2.49,stone),(.13,2.03,2.14,glass),(.22,.083,2.16,zinc),(.23,2.1,.085,zinc)):
                box((u,f+dep,level),(width,.15,height),m)
            box((u,f+.07,level-1.25),(2.54,.61,.15),concrete)
    if keeper:
        box((x+4,y-1,6.8),(1.26,1.32,6.9),stone)
        box((x+4,y-1,10.26),(1.54,1.57,.31),concrete)
    else:
        for n in range(9):
            box((x,f,h+.18+n*.186),(2.43,.25,.094),steel)

def observatory():
    course(-.18,33,1.2,33,stone,64,(.26,.86))
    course(1.2,33,1.2,27.95,concrete)
    for j,(a,b) in enumerate([(1.19,7),(7,14),(14,21.3),(21.3,23.72)]):
        course(a,28,b,28,lime,96,(.60 if not j else .98,.83 if j<2 else .54),.12)
        band(b-.1,28.23,.17,concrete,96,.35)
    for z in (4.12,10.72,17.6):row(z,28,1.65,2.75,32)
    for i in range(16):
        a=i*tau/16
        rod(radial(a,28.24,1.2),radial(a,28.24,22.8),.123,steel,7)
        for h in (2.1,7.31,14.25,20):box(radial(a,28.24,h),(.34,.28,.10),rust,a)
    walk(23.55,30.26,28,48)
    band(23.5,28.6,.68,steel,96,.78)
    # Spin the zinc gores. Standing seams meet the separately capped shutter.
    for i in range(24):
        a,b=pi*i/48,pi*(i+1)/48
        r,h=28*cos(a),23.70+29*sin(a)
        course(h,r,23.7+29*sin(b),max(.001,28*cos(b)),zinc,96,(.82,.99),.12)
        if i and i%4==0:band(h,r+.08,.068,copper,96,.24)
        for j in range(32):
            t=j*tau/32
            if r*abs(cos(t))<3.45:continue
            p=radial(t,r+.038,h)
            q=radial(t,28*cos(b)+.038,23.7+29*sin(b))
            rod(p,q,.091,copper,4)
    def shutter(x,t,lift):
        d=math.sqrt(1-(x/28)**2)
        return Vector((x,(28*d+lift)*cos(t),23.7+(29*d+lift)*sin(t)))
    for j in range(48):
        a,b=pi*j/48,pi*(j+1)/48
        for x,w,r,m in [(-3,6,.22,black),(-3.8,.8,.48,copper),(3,.8,.48,copper)]:
            mesh.face([shutter(x+w,a,r),shutter(x,a,r),shutter(x,b,r),shutter(x+w,b,r)],tint(m,.83+rand()*.26))
        for x in [-3.78,-3,3,3.78]:
            rod(shutter(x,a,.43),shutter(x,b,.43),.19,zinc,6)
        if j%2==0:
            rod(shutter(-3,a,.23),shutter(3,a,.23),.085,steel,4)
            for x in [-3.4,3.4]:
                rod(shutter(x-.45,a,.55),shutter(x+.45,a,.55),.095,rust)
    # Slender anemometer mast, horizontal conduits, vents on the service wall.
    rod((19,20,23),(19,20,35),.085,steel)
    for z in (32.7,34.7):
        rod((18,20,z),(20,20,z),.048,steel)
    for x in (-16.2,16.2):
        box((x,22.9,3.1),(3.2,1,3.5),steel)
        for j in range(10):box((x,23.47,1.62+j*.32),(3.15,.23,.083),zinc)

    wing(0,38,24,22,9.8,3)

def beacon():
    course(-.6,8.35,3.85,8.1,stone,64,(.18,.96),.22)
    course(3.85,8.1,4.55,7.1,concrete,64)
    for h in (.72,1.63,2.52,3.42):band(h,8.43-h*.055,.074,stone,64)
    radius=lambda z:7.32-(z-.5)*2.52/55
    for j,(a,b) in enumerate([(4.54,12),(12,22),(22,32),(32,42),(42,52),(52,56.1)]):
        course(a,radius(a),b,radius(b),lime,64,(.48 if not j else .98,.53 if j==5 else 1),.058)
        band(b-.1,radius(b)+.083,.108,concrete,64)
        if j<5:row((a+b)/2,radius((a+b)/2),1.12,2.45,4)
    band(53.21,5.29,.3,steel,64,.52)
    walk(56.65,6.74,4.95,20)
    course(56.65,5,56.65,.01,black)
    band(56.62,4.39,.56,black,48,.66)
    for i in range(16):
        a=tau*i/16
        box(radial(a,4.05,59.33),(.13,.14,4.56),black,a)
    for h in (57.18,59.04,61.42):band(h,4.14,.117,black,48)
    for j in range(13):
        h=57.29+j*.303
        r=2.33+sin((j+.4)*pi/13)*.43
        course(h,r,h+.235,r+.07,light if 2<=j<11 else zinc,36)
        band(h+.235,r+.12,.066,copper,36)
    course(61.42,.01,61.42,5.24,black)
    band(61.38,5.28,.36,black)
    course(61.74,5.23,64.78,.29,copper,48,(.65,1),.22)
    for i in range(16):
        a=tau*i/16
        rod(radial(a,5.23,61.7),radial(a,.29,64.8),.067,steel)
    course(64.69,.34,65.7,.33,steel,12)
    course(65.7,.33,67.9,.028,black,12)
    # Buttressed gritstone foundation and stepped waterline staining.
    for i in range(20):
        a=i*tau/20
        box(radial(a,8.05,1.37),(.89,.66,2.42),tint(stone,.57+rand()*.64),a)

    # Tilted slate strata emerge below the island's concrete perimeter.
    # Local front is +Y. Keep the full jetty approach at X=-14 clear.
    for i in range(44):
        a=i*tau/44
        x,y=cos(a)*(25+rand()*6),sin(a)*(22+rand()*5)+3
        if y>0 and abs(x+14)<10:continue
        width=2+rand()*3
        high=-1.5+rand()*1.46
        for j in range(3):
            z=high-j*.65
            side=width*(.78+j*.16)
            shade=tint(stone,.45+rand()*.59)
            points=[]
            for k in range(7):
                d=tau*k/7
                dx=side*cos(d)*(1+rand()*.32)
                dy=side*sin(d)*(.54+rand()*.31)
                points.append(Vector((x+dx+j*.24,y+dy+j*.46,z+.15*dx+.12*rand())))
            for k,t in enumerate(points):
                u=points[(k+1)%7]
                fall=Vector((.33,-.15,-1.5))
                mesh.face([t+fall,u+fall,u,t],shade,ao=(.32,.32,.84,.78))
                mesh.face([Vector((x,y,z+.14)),t,u],tint(shade,1.19))

    wing(-15,12,14,11,5.6,3.4,True)

def export(ob,name):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active=ob
    # glTF normal textures cannot store scalar height. Keep the geometry
    # normals and colour map in-game, retain the direct bump link for Cycles.
    links=[]
    for mat in mats:
        normal=mat.node_tree.nodes['Principled BSDF'].inputs['Normal']
        if normal.is_linked:
            links.append((mat,normal.links[0].from_socket,normal))
            mat.node_tree.links.remove(normal.links[0])
    bpy.ops.export_scene.gltf(filepath=str(proof/(name+'.glb')), use_selection=True,
         export_format='GLB',export_image_format='JPEG',export_jpeg_quality=87,
         export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_animations=False,
         export_yup=True,export_cameras=False,export_lights=False)
    for mat,source,target in links:mat.node_tree.links.new(source,target)
    raw=(proof/(name+'.glb')).read_bytes()
    (out/(name+'.glb.gz')).write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
    ob.select_set(False)

models=[]
for name,build in [('north_observatory',observatory),('keeper_pier',beacon)]:
    mesh=Shell()
    build()
    ob=mesh.finish(name)
    export(ob,name)
    models.append(ob)
    print(name, len(mesh.verts), 'corners',flush=True)
for ob in models:ob.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=760,location=(0,0,-.1))
plane=bpy.context.object
rock=bpy.data.materials.new('Damp apron')
rock.use_nodes=True
bs=rock.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value=(.078,.084,.084,1)
bs.inputs['Roughness'].default_value=.47
plane.data.materials.append(rock)
# In the level the existing collision-bearing quay owns this concrete pad.
# Recreate it for the Cycles plate only. Never export a second overlapping deck.
mesh=Shell()
box((0,3,-1.13),(46,42,2.86),tint(stone,.57))
for k in range(23):
    box((-22+k*2,24.06,-.71),(1.97,.21,1.98),tint(stone,.6+.3*rand()))
for k in range(21):
    box((23.07,-17+k*2,-.71),(.23,1.97,1.98),tint(stone,.6+.3*rand()))
pad=mesh.finish('Review only - Lantern Quay')
pad.hide_render=True
sea=rock.copy()
sea.name='Wind ripples'
bs=sea.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value=(.013,.023,.028,1)
bs.inputs['Roughness'].default_value=.245
nodes=sea.node_tree.nodes
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=1.8
noise.inputs['Detail'].default_value=5
coord=nodes.new('ShaderNodeTexCoord')
bump=nodes.new('ShaderNodeBump')
bump.inputs['Distance'].default_value=.094
bump.inputs['Strength'].default_value=.62
for a,b in [(coord.outputs['Object'],noise.inputs['Vector']),(noise.outputs['Fac'],bump.inputs['Height']),(bump.outputs['Normal'],bs.inputs['Normal'])]:
    sea.node_tree.links.new(a,b)
bpy.ops.object.camera_add()
camera=scene.camera=bpy.context.object
for ob,eye,target,focal in zip(models,[(55,126,12),(47,113,14)],[(-3,0,24),(-4,0,32)],[52,49]):
    pad.hide_render=ob!=models[1]
    plane.location.z=-1.47 if ob==models[1] else -.1
    plane.data.materials[0]=sea if ob==models[1] else rock
    camera.location=eye
    camera.rotation_euler=(Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    camera.data.lens=focal
    ob.hide_render=False
    if 'camera' not in ob:
        ob['camera']=list(eye)
    scene.render.filepath=str(proof/(ob.name+'.png'))
    bpy.ops.render.render(write_still=True)
    ob.hide_render=True
for i,ob in enumerate(models):
    ob.location.x=i*71
    ob.hide_render=False
pad.location.x=71
plane.data.materials[0]=rock
plane.location.z=-.1
camera.location=(74,173,27)
camera.data.lens=40
camera.rotation_euler=(Vector((28,0,30))-camera.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(proof/'Headlands.blend'),compress=True)
