# Blender 4.3.2. Run node tools/patrol/unpack.mjs first, then
# blender -b -t 2 -P tools/patrol/plates.py -- 1 2 3 4 5 6 7 11
# Outputs stay in artifacts/archive until compressed. No geometry is loaded at run time.
import bpy, sys, random, os, math
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin,cos,pi,tau,sqrt,atan2
from bpy_extras.object_utils import world_to_camera_view
base=Path('public/assets').resolve()
out=Path('artifacts/archive').resolve()
shots=sys.argv[sys.argv.index('--')+1:]
test=bool(os.getenv('DRAFT'))
def setup(n):
 global scene,cam,old,rng,uniform,concrete,steel,glass,white,ground,wood,black,blue,trees
 old=n<5
 rng=random.Random(1978)
 uniform=rng.uniform
 trees=None
 bpy.ops.wm.read_factory_settings(use_empty=True)
 scene=bpy.context.scene
 scene.render.engine='CYCLES'
 scene.cycles.samples=2 if test else (2 if n in (1,3) else 4)
 scene.cycles.use_denoising=True
 scene.cycles.max_bounces=3
 scene.cycles.diffuse_bounces=1
 scene.cycles.transparent_max_bounces=5
 scene.cycles.sample_clamp_indirect=2
 scene.render.resolution_percentage=100
 w=720 if test else (768 if n in (1,3) else 1184)
 scene.render.resolution_x=w
 scene.render.resolution_y=w*9//16
 scene.render.image_settings.file_format='PNG'
 scene.view_settings.view_transform='AgX'
 scene.view_settings.look='AgX - Medium High Contrast'
 scene.view_settings.exposure=.44 if old else -.05
 scene.view_layers[0].use_pass_mist=True
 scene.world=bpy.data.worlds.new('County')
 scene.world.mist_settings.start=83 if n in (3,7,11) else 53
 scene.world.mist_settings.depth=393 if old else 240
 scene.world.mist_settings.falloff='LINEAR'
 scene.use_nodes=True
 nt=scene.node_tree
 src=nt.nodes['Render Layers']
 f=nt.nodes.new('CompositorNodeMixRGB')
 gain=nt.nodes.new('CompositorNodeMath');gain.operation='MULTIPLY';gain.inputs[1].default_value=.77 if old else .8
 nt.links.new(src.outputs['Mist'],gain.inputs[0])
 nt.links.new(gain.outputs[0],f.inputs[0])
 nt.links.new(src.outputs['Image'],f.inputs[1])
 f.inputs[2].default_value=(.49,.58,.69,1.) if old else (.22,.27,.34,1.)
 nt.links.new(f.outputs[0],nt.nodes['Composite'].inputs[0])

 scene.world.use_nodes=True
 t=scene.world.node_tree
 bg=t.nodes['Background']
 sky=t.nodes.new('ShaderNodeTexEnvironment')
 sky.image=bpy.data.images.load(str(base/'road-pbr/overcast.hdr'))
 hue=t.nodes.new('ShaderNodeMixRGB')
 hue.blend_type='MULTIPLY'
 hue.inputs[0].default_value=1
 hue.inputs[2].default_value=(.8,.89,1.,1.) if old else (.65,.8,1.,1.)
 t.links.new(sky.outputs[0],hue.inputs[1])
 t.links.new(hue.outputs[0],bg.inputs[0])
 bg.inputs[1].default_value=.72 if old else .52
 if old:
  sun=bpy.data.lights.new('Summer afternoon','SUN')
  sun.energy=4.6
  sun.angle=.036
  sun.color=(1.,.74,.5)
  o=link('West',sun)
  o.rotation_euler=Vector((.95,.51,-.89)).to_track_quat('-Z','Y').to_euler()
 cam=link('County archive',bpy.data.cameras.new('16 mm'))
 scene.camera=cam
 cam.data.clip_end=5000
 concrete=mat('cast',(.49,.46,.41) if old else (.32,.31,.29),.77 if old else .46,'architecture-pbr/concrete-color.jpg',.26)
 white=mat('whitewash',(.8,.79,.72) if old else (.52,.5,.45),.75,'architecture-pbr/plaster-color.jpg',.21)
 steel=mat('galvanized',(.34,.36,.35),.28,None,.32,.82)
 black=mat('tarmac',(.029,.025,.023))
 wood=mat('paint',(.26,.14,.068))
 glass=mat('old windows',(.016,.027,.033),.16,None,1,.45)
 blue=mat('municipal blue',(.12,.30,.34) if old else (.045,.097,.109),.47)
 ground=mat('quarry',(.15,.14,.12),.79 if old else .45,'road-gravel.jpg',.38)
def link(name,data):
 o=bpy.data.objects.new(name,data)
 bpy.context.collection.objects.link(o)
 return o
def frame(p,t,lens):
 cam.location=p
 cam.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
 cam.data.lens=lens
 bpy.context.view_layer.update()
def render(n,k=0):
 scene.render.filepath=str(out/(('proof' if test else 'shot')+f'{n}-{k:02}.png'))
 bpy.ops.render.render(write_still=True)
def mat(name,c,r=.65,photo=None,scale=1,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 t=m.node_tree;b=t.nodes['Principled BSDF']
 b.inputs['Base Color'].default_value=(*c,1)
 b.inputs['Roughness'].default_value=r
 b.inputs['Metallic'].default_value=metal
 if photo:
  n=t.nodes.new
  geo=n('ShaderNodeNewGeometry')
  uv=n('ShaderNodeVectorMath');uv.operation='SCALE';uv.inputs['Scale'].default_value=scale
  t.links.new(geo.outputs['Position'],uv.inputs[0])
  a=n('ShaderNodeTexImage');a.projection='BOX';a.projection_blend=.12
  a.image=bpy.data.images.load(str(base/photo),check_existing=True)
  t.links.new(uv.outputs[0],a.inputs[0])
  mix=n('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.86
  mix.inputs[1].default_value=(*[i*1.72 for i in c],1)
  t.links.new(a.outputs[0],mix.inputs[2]);t.links.new(mix.outputs[0],b.inputs['Base Color'])
  bump=n('ShaderNodeBump');bump.inputs['Strength'].default_value=.47;bump.inputs['Distance'].default_value=.025
  t.links.new(a.outputs[0],bump.inputs['Height']);t.links.new(bump.outputs[0],b.inputs['Normal'])
 return m
def mesh(name,v,f,m):
 g=bpy.data.meshes.new(name);g.from_pydata(v,[],f);g.materials.append(m)
 return link(name,g)
def box(x,y,z,w,d,h,m,bevel=0):
 v=[(a*w/2,b*d/2,c*h/2) for c in (-1,1) for a,b in ((1,1),(-1,1),(-1,-1),(1,-1))]
 o=mesh('Cast',v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
 o.location=(x,y,z)
 if bevel:
  mod=o.modifiers.new('worn edges','BEVEL');mod.width=bevel;mod.segments=2
 return o
def tube(a,b,r,m,k=8):
 a,b=Vector(a),Vector(b)
 h=(a-b).length
 v=[(cos(i*tau/k)*r,sin(i*tau/k)*r,z) for z in (-h/2,h/2) for i in range(k)]
 f=[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]+[tuple(range(k-1,-1,-1)),tuple(range(k,k*2))]
 o=mesh('Rail',v,f,m);o.location=(a+b)*.5;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
 return o
def glb(path):
 previous=set(bpy.context.scene.objects)
 bpy.ops.import_scene.gltf(filepath=str(path))
 return sorted(set(bpy.context.scene.objects)-previous,key=lambda o:o.name)
def echo(o,at,r=0,s=1):
 q=o.copy()
 bpy.context.collection.objects.link(q);q.hide_render=False
 q.matrix_world=Matrix.Translation(at)@Matrix.Rotation(r,4,'Z')@Matrix.Scale(s,4)@o.matrix_world
 return q
def tree(x,y,z,h):
 global trees
 if trees is None:
  trees=glb(out/'living-pine.glb')
  for o in trees:
   o.hide_render=True
   if 'canopy' in o.name:
    t=o.data.materials[0].node_tree;b=t.nodes['Principled BSDF']
    for port in ('Alpha','Base Color','Emission Color'):
     for conn in b.inputs[port].links:t.links.remove(conn)
    b.inputs['Alpha'].default_value=1
    b.inputs['Base Color'].default_value=(.037,.066,.019,1.)
    b.inputs['Emission Strength'].default_value=0.
 r=uniform(0,tau)
 for o in trees:
  if 'medium' in o.name:echo(o,(x,y,z),r,h/9.55)
def reeds(x,y,z,w,d,h,n):
 v=[];f=[]
 for _ in range(n):
  a=x+uniform(-w,w)*.5;b=y+uniform(-d,d)*.5;l=uniform(.4,1.)*h
  for k in range(4):
   E=len(v);u=uniform(-.67,.72)*l
   v.extend([(a-.009,b,z),(a+.009,b,z),(a+.006+u*.16,b,z+l*.6),(a+u,b+u*.42,z+l),(a-.006+u*.16,b,z+l*.6)])
   f.extend([(E,E+1,E+2,E+4),(E+4,E+2,E+3)])
 m=mat('Marsh grass',(.19,.186,.08) if old else (.085,.085,.042))
 return mesh('Wet grasses',v,f,m)
def hills(coast=False,front=1):
 # An uninterrupted backdrop beyond the property, increasingly pale with distance.
 for i in (2,1,0):
  col=(.072+i*.085,.097+i*.08,.093+i*.1)
  ridge=mat('haze',col,.96,'rock-face.jpg',.024)
  v=[];f=[]
  for j in range(241):
   x=(j-120)*6
   high=31+i*29+18*sin(x*.026+i*3)+17*cos(x*.022-i*4)+13*cos(x*.014-3*i)+uniform(-3,3)
   if coast and x<0:high-=max(0,-x*.53)
   for k in range(6):
    y=front*(162+125*i+k*9+sin(x*.049)*12+uniform(-5,5))
    v.append((x,y,(-45 if k==0 else high*k/5)))
    a=len(v)-1
    if j and k:f.append((a-7,a-1,a,a-6))
  o=mesh('Fell',v,f,ridge)
  for p in o.data.polygons:p.use_smooth=True
def water(h,x,y,w,d,depth=.15,shore=False):
 m=mat('water',(.026,.155,.167) if old else (.037,.045,.05),depth,None,1,.33)
 t=m.node_tree
 b=t.nodes['Principled BSDF']
 b.inputs['IOR'].default_value=1.33
 b.inputs['Coat Weight'].default_value=.5
 b.inputs['Coat Roughness'].default_value=depth
 geo=t.nodes.new('ShaderNodeNewGeometry')
 noise=t.nodes.new('ShaderNodeTexNoise')
 noise.inputs['Scale'].default_value=2.2 if old else 4.4
 noise.inputs['Detail'].default_value=4
 t.links.new(geo.outputs['Position'],noise.inputs[0])
 bump=t.nodes.new('ShaderNodeBump')
 bump.inputs['Strength'].default_value=.87 if old else .09
 bump.inputs['Distance'].default_value=.107 if old else .003
 t.links.new(noise.outputs[0],bump.inputs['Height']);t.links.new(bump.outputs[0],b.inputs['Normal'])
 if not shore:return box(x,y,h-.005,w,d,.01,m)
 v=[(x,y,h)];f=[]
 for i in range(176):
  a=i*tau/176
  r=.88+.078*sin(5*a)+.053*cos(9*a)+.047*sin(17*a)+uniform(-.066,.066)
  v.append((x+cos(a)*w*r,y+sin(a)*d*r,h))
  f.append((0,1+i,1+(i+1)%176))
 return mesh('Shallows',v,f,m)

def person(kind='june',recolour=None):
 female=kind=='june'
 objects=glb(base/kind/'model.glb')
 a=next(o for o in objects if o.type=='ARMATURE')
 a.animation_data_clear()
 for o in objects:
  if o.type!='ARMATURE' and not o.name.startswith(('June_Clothed_Human','Driver_Body','Driver_Head')):o.hide_render=True
  if recolour and o.name.startswith(('June_Clothed_Human','Driver_Body')):
   # Preserve the authored grain, seams and normals of the clothed Rocketbox bodies.
   t=o.material_slots[0].material.node_tree
   b=t.nodes['Principled BSDF']
   if b.inputs[0].links:
    col=b.inputs[0].links[0].from_socket
    tint=t.nodes.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=.9
    tint.inputs[2].default_value=(*recolour,1)
    t.links.new(col,tint.inputs[1]);t.links.new(tint.outputs[0],b.inputs[0])
 a['female']=female
 bpy.context.view_layer.update()
 return a
def point(a,bone):
 return a.matrix_world@a.pose.bones['Bip01 '+bone].head
def aim(a,name,child,d):
 bone=a.pose.bones['Bip01 '+name];matrix=a.matrix_world@bone.matrix;p=matrix.translation.copy()
 delta=(point(a,child)-p).rotation_difference(Vector(d))
 matrix=delta.to_matrix().to_4x4()@matrix;matrix.translation=p
 bone.matrix=a.matrix_world.inverted()@matrix;bpy.context.view_layer.update()
def stand(a,sitting=False):
 s= -1 if a['female'] else 1
 for side,sign in [('L ',-s),('R ',s)]:
  aim(a,side+'Thigh',side+'Calf',(sign*.045,s*(1 if sitting else .035),-.12 if sitting else -1))
  aim(a,side+'Calf',side+'Foot',(sign*.025,-.055*s,-1))
  aim(a,side+'Foot',side+'Toe0',(sign*.08,s,-.2))
  aim(a,side+'UpperArm',side+'Forearm',(sign*.17,.1*s,-1))
  aim(a,side+'Forearm',side+'Hand',(-sign*.08,s*(1 if sitting else .31),-.27 if sitting else -1))
def bake(a):
 bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
 ready=[];p=point(a,'Pelvis')
 for o in bpy.context.scene.objects:
  if o.type!='MESH' or o.hide_render or not any(m.type=='ARMATURE' and m.object==a for m in o.modifiers):continue
  me=bpy.data.meshes.new_from_object(o.evaluated_get(deps))
  me.transform(Matrix.Translation(-p)@o.matrix_world)
  o.hide_render=True
  b=link('Family',me);b.hide_render=True;ready.append(b)
 return ready
def cast(sitting=False):
 people=[]
 for path,tint in [('anonymous-driver',(7,2,.7)),('june',(1.,2.,3.)),('june',(4,2,1))]:
  a=person(path,tint);stand(a,sitting);people.append(bake(a))
 return people
def place(people,i,x,y,z,ang=0,s=1):
 for o in people[i%len(people)]:echo(o,(x,y,z),ang+(0 if i%len(people)==0 else pi),s)
def pool():
 # Same view and fixed measurements for the operating and decommissioned baths.
 frame((0,-13.05,2.96),(0,35,3.6),37)
 hills()
 for i in range(114):tree(uniform(-110,110),uniform(84,126),-1,uniform(12,33))
 box(0,13,-.08,174,122,.16,concrete)
 wet=mat('Tile',(.3,.36,.37),.43,'architecture-pbr/concrete-color.jpg',.42)
 box(0,16,.04,86,.08+54,.08,wet)
 for side in (-1,1):
  box(side*44,16,.68,1.5,57,1.36,white)
  for k in range(7):box(side*(49+k*2.7),16,.45+k*.32,2.55,52,.9+k*.64,concrete)
 for z in (-12.5,44.5):box(0,z,.68,89,1.5,1.36,white)
 # Deep recessed eleven-bay arcade, doors in shade. Positive Y faces the rear wall.
 box(0,70,7.2,142,24,14.4,concrete)
 box(0,70,14.7,146,28,.42,ground)
 box(0,56,12.4,142,1.4,4.6,white)
 for i in range(-5,6):
  x=i*12.4
  box(x,57.7,2.15,2.4,.43,4.3,blue)
  for side in (-1,1):
   box(x+side*5.48,56,5.05,1.47,1.3,10.1,white)
   for j in range(11):
    a,b=[(j+k)*pi/22 for k in (0,1)]
    v=[(x+side*4.75*cos(u),y,z) for y in (55.35,56.65) for u in (a,b) for z in (5.35+4.75*sin(u),10.1)]
    mesh('Cast arch',v,[(0,2,3,1),(4,5,7,6),(0,4,6,2)],white)
  for q in (-2.7,2.7):box(x+q,57.8,3.45,1.39,.23,2.1,glass)
 for z in (10.21,13.82,14.16):box(0,55.21,z,142,.32,.152,concrete)
 # Jump tower, two platforms with guardrails and ladder.
 box(0,45,4.68,2.2,2.4,9.36,concrete,.055)
 for w,d,y,z in ((5.2,6.4,43,9.36),(10.4,5.4,43.5,5.36)):
  box(0,y,z-.22,w,d,.44,white,.06)
  for side in (-1,1):
   x=side*(w/2-.11)
   for j in range(6):
    Y=y+d*(j/5-.5)
    tube((x,Y,z),(x,Y,z+1.05),.044,steel)
   for k in (.35,.7,1.05):tube((x,y-d/2,z+k),(x,y+d/2,z+k),.039,steel)
 for i in range(27):tube((.83,42.95,i*.34),(1.7,42.95,i*.34),.038,steel)
 for x in (.83,1.7):tube((x,42.95,0),(x,42.95,9.2),.046,steel)
 for x in (-28,28):
  for s in (-1,1):
   X=x+s*.48
   tube((X,-11.6,.1),(X,-11.6,2.1),.05,steel)
 for x in (-7,7):
  for s in (-.32,.32):
   X=x+s
   tube((X,-12.45,1.38),(X,-12.45,2.02),.044,steel)
   tube((X,-12.45,2.02),(X,-11.47,2.02),.044,steel)
   tube((X,-11.47,2.02),(X,-11.47,.24),.044,steel)
  for i in range(4):tube((x-.32,-11.47,.28+i*.32),(x+.32,-11.47,.28+i*.32),.036,steel)
 if old:
  water(1.21,0,16,86.6,56,.1)
  people=cast(True)
  for i in range(41):
   x=uniform(5.7,40)*rng.choice([-1,1])
   place(people,i,x,43.73,1.51,pi+uniform(-.3,.3),uniform(.64,1.06))
  for i in range(48):
   x=uniform(4,33)*rng.choice([-1,1])
   box(x,44.4,1.371,uniform(.55,1.51),.66,.018,rng.choice([blue,wood,white,black]))
  for i in range(19):
   x=uniform(2.2,26)*rng.choice([-1,1]);y=uniform(2,40)
   place(people,i,x,y,.61,uniform(-pi,pi),1.)
  for i,(x,y) in enumerate([(-2.4,-2.2),(2.1,-1),(-3.8,11),(4.1,-.5),(1.,10),(8,5)]):
   place(people,i,x,y,.54,(-.26,.16,2.,1.3,.47,-.2)[i],1.0)
   for j in range(3):
    bpy.ops.mesh.primitive_torus_add(major_segments=42,minor_segments=4,major_radius=.23+j*.16,minor_radius=.009,location=(x,y,1.214))
    torus=bpy.context.object;torus.scale=(1.08,.89,.66);torus.data.materials.append(white)
  for x in (-8,8):
   for j in range(82):
    box(x,-10.8+j*.65,1.25,.142,.56,.103,white if j%8<3 else blue)
 else:
  # Fractured concrete with residual rain pools, shortened in places by a few millimetres of grade.
  for x in range(-35,36,7):
   box(x,16,.085,.23,50,.01,blue)
   for y in (-9,41):box(x,y,.085,1.75,.23,.01,blue)
  for x,y,w,d in [(-27,24,13,8),(-22,9,6,3.6),(3,14,16,9),(8,34,9,3),(27,29,12,6),(30,1,8,4),(-8,-4,9,2)]:
   water(.113,x,y,w,d,.058,True)
  for j in range(105):
   x=uniform(-36,36);y=uniform(-11,42)
   if j%5==0:reeds(x,y,.09,1,.3,uniform(.13,.41),18)
   for k in range(8):
    n,m=x+uniform(-.4,.4),y+uniform(.15,.87)
    tube((x,y,.081),(n,m,.081),.024 if k<3 else .012,black,3)
    x,y=n,m
  for j in range(46):
   reeds(uniform(-40,40),uniform(43,45),1.36,2,1,.68,32)
  for x in (-16.5,6.5,-6.9,18.7,1.2):
   reeds(x,-12.06,1.36,.91,.22,.34,33)
def observatory(low=False):
 model=glb(out/'observatory.glb')[0]
 if low:
  frame((2.5,96.3,.81),(0,0,6.84),23)
 else:
  frame((42,91,1.13),(0,0,21.2),28)
 if old:
  for m in model.data.materials[:2]:
   t=m.node_tree
   b=t.nodes['Principled BSDF']
   color=t.nodes.new('ShaderNodeMixRGB');color.blend_type='SCREEN'
   color.inputs[0].default_value=.6
   color.inputs[2].default_value=(.47,.52,.53,1.)
   t.links.new(b.inputs[0].links[0].from_socket,color.inputs[1])
   t.links.new(color.outputs[0],b.inputs[0])
 hills(front=-1)
 box(0,0,-.13,360,370,.252,ground)
 box(0,79,.008,20,36,.062,concrete)
 box(0,49.51,5.32,8.7,.11,1.65,blue)
 sign=bpy.data.curves.new('Works','FONT')
 sign.body='N O R T H   M E R I D I A N'
 sign.size=.57;sign.align_x='CENTER';sign.align_y='CENTER'
 sign.materials.append(white)
 panel=link('Intake',sign);panel.rotation_euler=(pi/2,0,pi);panel.location=(0,49.58,5.32)
 box(60,63,1.91,4,2.6,3.82,blue)
 box(60,63,3.81,4.32,2.84,.18,steel)
 for side in (-1,1):
  x=side*9.71
  box(x,79,.041,.26,36,.015,black)
  for i in range(59):box(x,61.4+i*.6,.056,.282,.072,.012,steel)
  pole=60+side*4.48
  tube((pole,63,0),(pole,63,6.6),.131,steel)
  box(pole,63,6.18,.21,3.58,.25,black)
  for k in (-1,0,1):
   x=60+k*1.21
   tube((x,63,3.7),(x,63,4.92),.135,steel)
   tube((pole,63+k,6.19),(pole,63+k,6.85),.14,white)
   tube((pole,63+k,6.85),(x+side*.4,63+k*.25,5.35),.036,black)
 for i in range(15):box(60+(i-7)*.25,64.35,1.93,.11,.35,2.66,steel)
 for x in range(-43,45,6):
  if abs(x)<13:continue
  box(x,62,.01,.113,6,.014,white)
 if low:
  water(.052,.3,88.7,7.5,8,.052,True)
  for x in (-7.392,7.392):
   p=world_to_camera_view(scene,cam,Vector((x,49.4,-3.66+.104)))
   print('Light at',x,p.x,1-p.y)
  for i in range(85):
   x=uniform(-5,9);y=uniform(81,97)
   for k in range(6):
    u,v=x+uniform(-.25,.37),y+uniform(-.2,.2)
    tube((x,y,.039),(u,v,.039),.006,black,5)
    x,y=u,v
  for i in range(320):
   x=uniform(-4,9);y=uniform(88,97)
   box(x,y,.044,.032,.028,.021,ground)
 for i in range(83):
  x=uniform(35,77)*rng.choice([-1,1])
  y=uniform(-20,91)
  if abs(x-42)<4 and y>80:continue
  reeds(x,y,-.02,8,7,.21 if old else uniform(.23,1.4),63)
 for k in range(58):
  x=uniform(10.3,38)*rng.choice([-1,1])
  y=uniform(48,66)
  reeds(x,y,-.02,5,2,.14 if old else uniform(.36,.71),57)
def road_x(y):
 return -8*(1-cos(.064*y))
def road():
 box(0,0,-17.23,2300,2400,.1,mat('Sea',(.047,.178,.205),.31,None,1,.24))
 hills(True)
 # Atlantic stacks off the eroding headland.
 for i in range(45):
  x=uniform(-131,-40);y=uniform(44,143)
  bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,-19.1))
  o=bpy.context.object;o.scale=(uniform(3,14),uniform(2,11),uniform(1,10))
  for v in o.data.vertices:v.co*=uniform(.71,1.32)
  o.data.materials.append(ground)
 surface=mat('Aggregate',(.102,.094,.085),.78,'road-pbr/color.webp',.21)
 bank=mat('Verge',(.24,.22,.10),.98,'meadow-turf.jpg',.39)
 granite=mat('Cliff',(.27,.23,.157),.97,'rock-face.jpg',.21)
 for a,b,h,m in [(-3.75,3.75,0,surface),(-3.52,-3.431,.005,white),(3.45,3.55,.005,white),(-4.12,-3.75,-.01,ground),(3.75,4.6,-.01,ground)]:
  v=[];f=[]
  for j in range(-12,161):
   X=road_x(j)
   for k in (a,b):v.append((X+k,j,h))
   g=len(v)-1
   if j>-12:f.append((g-3,g-2,g,g-1))
  mesh('Tarmac',v,f,m)
 for side in (-1,1):
  v=[];f=[]
  for j in range(-26,320):
   y=j*.5
   for i in range(29):
    x=road_x(y)+side*(4.04+i*(.32 if side<0 else .76))
    u=0 if i==0 else .12*i**.55
    noise=u*(uniform(-.45,.45)+sin(y*.47+i)*.3+sin(y*.261)*1.4)
    h=noise+(i**1.2)*(.16 if side>0 else -.38)
    v.append((x,y,h-.14))
    g=len(v)-1
    if i and j>-26:f.append((g-30,g-29,g,g-1))
  o=mesh('Cliffs',v,f,bank)
  o.data.materials.append(granite)
  for p in o.data.polygons:
   p.use_smooth=True
   if p.normal.z<.3:p.material_index=1
 for i in range(78):
  y=uniform(-5,46)
  x=road_x(y)+uniform(4.9,15)
  bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,max(.05,(x-road_x(y)-4)*.34)))
  rock=bpy.context.object
  rock.scale=(uniform(.3,1.65),uniform(.4,1.81),uniform(.36,1.15));rock.rotation_euler=(uniform(-.73,.52),.3,uniform(0,4))
  for v in rock.data.vertices:v.co*=uniform(.82,1.12)
  for p in rock.data.polygons:p.use_smooth=True
  rock.data.materials.append(granite)
 for j in range(-8,135,6):
  a,b=road_x(j),road_x(j+2.3)
  box((a+b)/2,j+1.15,.01,.11,2.3,.01,white).rotation_euler.z=-atan2(b-a,2.3)
 for j in range(-10,119,2):
  x=road_x(j)-3.99
  box(x,j,.317,.114,.135,.79,steel)
  tube((x,j,.62),(road_x(j+2)-3.99,j+2,.62),.093,steel)
  for side in (-1,1):
   if j<44 and side>0:reeds(road_x(j)+side*4.77,j,-.07,1.3,2,uniform(.27,.6),60)
  if j%18==0:
   X=road_x(j)+5
   tube((X,j,0),(X,j,7),.095,wood)
   box(X,j,6.7,1.6,.08,.109,wood)
   for i in range(8):
    a=i/8;b=(i+1)/8
    for k in (-.61,.61):
     def cable(t):return (X+k+(road_x(j+18)-road_x(j))*t,j+18*t,6.81-2.35*t*(1-t))
     tube(cable(a),cable(b),.014,black,5)
 for j in range(35):
  y=uniform(31,118);x=road_x(y)+uniform(7,31)
  tree(x,y,1.8,uniform(6,16))
def bike(i):
 # Drivers are re-rigged to bicycle scale. Pedals and feet share a single crank.
 root=link('Freewheel',None)
 start=set(scene.objects)
 red=mat('Enamel',(.41,.025,.011) if i==0 else (.015,.075,.21),.2)
 tyre=mat('Tyre',(.012,.009,.007))
 wheel=[]
 for y in (-.465,.554):
  hub=link('Spokes',None);hub.location=(0,y,.317)
  wheel.append(hub)
  for r,w,m in ((.294,.023,tyre),(.268,.008,steel)):
   bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=8,major_radius=r,minor_radius=w,location=(0,y,.317),rotation=(0,pi/2,0))
   bpy.context.object.data.materials.append(m)
  for j in range(18):
   a=j*tau/18
   sp=tube(((-1)**j*.037,0,0),(0,.27*cos(a),.27*sin(a)),.0013,steel,4);sp.parent=hub
  tube((-.06,y,.317),(.06,y,.317),.023,steel)
 for x in (-.041,.041):
  for p,q in [((x,-.465,.317),(0,-.15,.729)),((x,-.465,.317),(x,0,.27)),((x,.554,.317),(0,.348,.807))]:tube(p,q,.013,red)
 for p,q in [((0,0,.27),(0,.385,.699)),((0,.385,.699),(0,-.15,.729)),((0,-.15,.729),(0,0,.27))]:tube(p,q,.022,red)
 tube((0,-.14,.718),(0,-.16,.799),.019,steel)
 box(0,-.16,.781,.164,.236,.057,tyre,.026)
 tube((0,.35,.753),(0,.338,.917),.017,steel)
 tube((-.269,.338,.917),(.269,.338,.917),.013,steel)
 for sign in (-1,1):tube((sign*.245,.35,.917),(sign*.245,.21,.892),.023,tyre)
 box(0,-.244,.76,.086,.027,.052,red,.012)
 crank=link('Pedals',None);crank.location=(0,0,.278)
 for side in (-1,1):
  tube((0,0,0),(side*.109,0,side*.15),.017,steel).parent=crank
  box(side*.109,0,side*.15,.084,.065,.017,black).parent=crank
 tube((0,-.465,.32),(0,0,.37),.012,steel)
 tube((0,-.465,.302),(0,0,.186),.009,steel)
 for o in set(scene.objects)-start:
  if not o.parent:o.parent=root
 a=person('anonymous-driver',(8,.68,.23) if not i else (.45,1.8,6.4))
 a.parent=root
 a.scale*=.815
 a.location=(0,-.136,.836)
 # Separate textured jackets from the denim below the hem.
 body=next(o for o in scene.objects if o.name.startswith('Driver_Body') and o.parent==a)
 t=body.material_slots[0].material.node_tree
 bs=t.nodes['Principled BSDF']
 basecolour=bs.inputs[0].links[0].from_socket
 pos=t.nodes.new('ShaderNodeNewGeometry')
 split=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(pos.outputs['Position'],split.inputs[0])
 testz=t.nodes.new('ShaderNodeMath');testz.operation='GREATER_THAN';testz.inputs[1].default_value=.674 if i==0 else .711
 t.links.new(split.outputs['Z'],testz.inputs[0])
 denim=t.nodes.new('ShaderNodeMixRGB')
 denim.inputs[1].default_value=(.044,.053,.076,1.) if i==0 else (.07,.053,.033,1.)
 t.links.new(testz.outputs[0],denim.inputs[0]);t.links.new(basecolour,denim.inputs[2]);t.links.new(denim.outputs[0],bs.inputs[0])
 bpy.context.view_layer.update()
 aim(a,'Spine','Spine1',(0,.585,.93))
 aim(a,'Neck','Head',(0,.33,1))
 for side,s in [('L ',-1),('R ',1)]:
  p=point(a,side+'UpperArm')
  hand=Vector((s*.245,.222,.933))
  elbow=(hand+p)*.5+Vector((s*.063,-.083,-.049))
  aim(a,side+'UpperArm',side+'Forearm',elbow-p)
  aim(a,side+'Forearm',side+'Hand',hand-point(a,side+'Forearm'))
  aim(a,side+'Hand',side+'Finger1',(0,1,-.43))
 centre=point(a,'Head')
 hair=mat('Windswept',(.24,.122,.036) if i==0 else (.071,.035,.013))
 for j in range(14):
  angle=tau*j/14
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=centre+Vector((.052*cos(angle),-.02+.058*sin(angle),.073+.01*sin(j*31))))
  tuft=bpy.context.object;tuft.scale=(.039,.049,.093+.011*sin(j*31));tuft.parent=root;tuft.data.materials.append(hair)
  for p in tuft.data.polygons:p.use_smooth=True
 return root,a,crank,wheel
def pedal(bike,t,i):
 root,a,crank,wheel=bike
 root.matrix_world=Matrix.Identity(4);bpy.context.view_layer.update()
 phase=t*6.45+i*2.7
 for wh in wheel:wh.rotation_euler.x=-t*4.3/.317
 crank.rotation_euler.x=-phase
 for side,s in [('L ',-1),('R ',1)]:
  hip=point(a,side+'Thigh')
  foot=Vector((s*.109,s*.15*sin(phase)-.067,.278+s*.15*cos(phase)+.071))
  d=foot-hip;perp=Vector((0,-d.z,d.y)).normalized()
  length=(point(a,side+'Calf')-hip).length
  reach=(point(a,side+'Foot')-point(a,side+'Calf')).length
  k=(length**2-reach**2+d.length_squared)/(2*d.length)
  knee=hip+d.normalized()*k+perp*sqrt(max(.002,length**2-k*k))
  aim(a,side+'Thigh',side+'Calf',knee-hip)
  aim(a,side+'Calf',side+'Foot',foot-point(a,side+'Calf'))
  aim(a,side+'Foot',side+'Toe0',(0,1,-.28+.13*s*sin(phase)))
 y=t*4.3+i*.68
 x=road_x(y)-2.62+i*1.48+.055*sin(t*4+i)
 yaw=-atan2(road_x(y+.14)-road_x(y),.14)
 root.matrix_world=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(.026*sin(phase)-.038,4,'Y')@Matrix.Scale(.85 if i==0 else .91,4)
def cyclists():
 road()
 group=[bike(i) for i in range(2)]
 scene.render.use_persistent_data=True
 for k in ([0,16] if test else range(20)):
  t=k/10
  for i,c in enumerate(group):pedal(c,t,i)
  y=t*3.72-4.23
  frame((road_x(y)-1.26,y,1.61),(road_x(y+6)-2.88,y+6,.81),31)
  render(1,k)


def orchard():
 # The fixed sight line looks past the original western speaker grid.
 frame((-27,-43.9,1.26),(-6,72,11.4),30.5)
 hills()
 for i in range(91):tree(uniform(-110,110),uniform(103,143),-1,uniform(11,34))
 for i in range(60):tree(-uniform(95,106),uniform(-40,108),-1,uniform(9,32))
 matgrass=mat('Orchard land',(.19,.24,.072) if old else (.147,.16,.066),.944,'grass.jpg',.26)
 box(0,0,-.08,302,310,.16,matgrass)
 box(0,17,.006,8,158,.01,ground)
 screen=mat('Projection enamel',(.76,.747,.69) if old else (.425,.42,.37),.88)
 box(0,82,22,82,1.2,42,screen,.12)
 for i in range(17):
  box(-40.95+i*5.114,81.371,22,.072,.048,42,white if old else concrete)
 box(0,82,1.1,86,2.0,2.2,concrete)
 for z in (1.4,42.5):box(0,81.24,z,82,.33,.6,steel)
 for x in [-38,-19,0,19,38]:tube((x,94,.5),(x,82.7,42.5),.69,steel)
 for x in [-88,-72,-56,-40,-24,24,40,56,72,94]:
  for y in range(-36,65,20):
   tube((x,y,0),(x,y,1.37),.066,steel)
   box(x,y,1.35,.34,.2,.42,blue,.026)
   box(x,y-.11,1.36,.23,.025,.28,black)
   for j in range(6):box(x,y-.132,1.26+j*.036,.23,.02,.008,steel)
   for z in (.56,1.):tube((x+.15,y,z),(x,y,.47),.014,black)
 box(-67,-43,3,19,14,6,white)
 if old:
  cars=glb(out/'uploaded-car.glb')
  for o in cars:o.hide_render=True
  palette=[(1.08,.89,.72),(.63,.46,.17),(.61,.14,.046),(.15,.34,.4),(.26,.35,.21)]
  paints=[]
  for tint in palette:
   m=next(o for o in cars if o.name.startswith('Vehicle_Body')).data.materials[0].copy()
   t=m.node_tree;b=t.nodes['Principled BSDF']
   c=t.nodes.new('ShaderNodeMixRGB');c.blend_type='MULTIPLY';c.inputs[0].default_value=1
   c.inputs[2].default_value=(*tint,1)
   t.links.new(b.inputs[0].links[0].from_socket,c.inputs[1]);t.links.new(c.outputs[0],b.inputs[0]);paints.append(m)
  family=cast(True)
  standing=cast()
  for i,(x,y) in enumerate([(-29,-34),(-22,-31),(-34,-27)]+[(x,y) for y in (-16,2,20,44) for x in (-47,-38,-32,-21,-16,-11,10,18,27,42)]):
   if i>3 and rng.random()>.64:continue
   yaw=uniform(-.15,.15)
   for o in cars:
    q=echo(o,(x,y,0),yaw)
    if q.name.startswith('Vehicle_Body'):q.material_slots[0].link='OBJECT';q.material_slots[0].material=paints[i%5]
   for j in range(2 if i>1 else 1):place(standing,j+i,x-1.4-j*.5,y+.8*j,.86 if (j+i)%3==0 else .95,uniform(-1.5,1.5))
   if i in (0,1,3,6):
    for k in (-.42,.42):place(family,1 if k>0 else 0,x+k,y-2.3,.85,pi+.23*k,.65)
  blanket=mat('Check linen',(.71,.39,.13))
  box(-26.13,-35,.066,2.11,2.26,.078,blanket)
  for i,(x,y) in enumerate([(-26.8,-35.2),(-26.28,-35.55),(-25.7,-35.37)]):
   place(family,i,x,y,.175,(-.7,.2,.5)[i],1 if i==0 else .61+i*.06)
  reeds(-26,-31,.01,28,24,.062,2087)
 else:
  for i in range(24):
   reeds(uniform(-36,-18),uniform(-41,-3),.0,8,8,uniform(.29,.72),338)
  for i in range(17):
   reeds(uniform(-62,31),uniform(0,75),.0,36,24,uniform(.22,.73),519)
  for j in range(390):
   x=uniform(-40.8,40.8);h=uniform(.23,6.6)
   box(x,81.387,42.5-h*.5,uniform(.05,.41),.027,h,concrete)
def staff():
 observatory()
 castlist=[]
 for i,(x,y,angle,tint) in enumerate([(39.1,86,-.7,(5.6,3.1,1.2)),(39.76,86.23,-.39,(3,2,1)),(40.5,85.98,-.19,(5,6,7)),(41.15,86.2,.06,(1.21,1.3,1.16)),(41.8,85.85,.27,(6,3,1.41))]):
  female=i in (1,3)
  a=person('june' if female else 'anonymous-driver',tint);stand(a)
  p=point(a,'Pelvis')
  root=link('Observer',None);a.parent=root
  height=.94 if female else .86
  root.matrix_world=Matrix.Translation((x,y,height))@Matrix.Rotation(angle+(pi if female else 0),4,'Z')@Matrix.Scale([1.,.95,1.12,1.02,1.05][i],4)@Matrix.Translation(-p)
  bpy.context.view_layer.update();castlist.append(a)
  body=next(o for o in scene.objects if o.name.startswith(('Driver_Body','June_Clothed_Human')) and o.parent==a)
  t=body.material_slots[0].material.node_tree
  bs=t.nodes['Principled BSDF'];basecol=bs.inputs[0].links[0].from_socket
  split=t.nodes.new('ShaderNodeSeparateXYZ');pos=t.nodes.new('ShaderNodeNewGeometry');t.links.new(pos.outputs['Position'],split.inputs[0])
  hem=t.nodes.new('ShaderNodeMath');hem.operation='GREATER_THAN';hem.inputs[1].default_value=.74
  t.links.new(split.outputs['Z'],hem.inputs[0])
  tone=t.nodes.new('ShaderNodeMixRGB');tone.blend_type='MIX';tone.inputs[0].default_value=.84 if i in (2,3) else .42
  tone.inputs[2].default_value=([(.29,.16,.061),(.21,.129,.049),(.82,.82,.78),(.61,.66,.7),(.21,.25,.16)][i]+(1.,))
  t.links.new(basecol,tone.inputs[1])
  hem_mix=t.nodes.new('ShaderNodeMixRGB');hem_mix.inputs[1].default_value=(.055,.063,.075,1.)
  t.links.new(hem.outputs[0],hem_mix.inputs[0]);t.links.new(tone.outputs[0],hem_mix.inputs[2]);t.links.new(hem_mix.outputs[0],bs.inputs[0])
  head=point(a,'Head')
  if i in (0,1,4):
   hair=mat('Hair',[(.27,.22,.17),(.11,.063,.022),(.14,.11,.049),(.035,.023,.021),(.057,.035,.022)][i])
   for j in range(13):
    angle=tau*j/13
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=head+Vector((.071*cos(angle),-.03+.081*sin(angle),.143+.063*sin(angle))))
    tuft=bpy.context.object;tuft.scale=(.054,.057,.072+.016*sin(j*31));tuft.data.materials.append(hair)
    for p in tuft.data.polygons:p.use_smooth=True
  if i in (0,2):
   for eye in ['LEye','REye']:
    bpy.ops.mesh.primitive_torus_add(major_segments=24,minor_segments=6,major_radius=.034,minor_radius=.004,location=point(a,eye)+Vector((.003,.03,0)),rotation=(pi/2,0,0))
    bpy.context.object.data.materials.append(black)
 frame((42,91,1.13),(0,0,21.2),28)
 a=castlist[1]
 scene.render.use_persistent_data=True
 aim(a,'L UpperArm','L Forearm',(-.73,.35,.55))
 for k in ([0] if test else range(12)):
  swing=sin(k*.69+.2)
  aim(a,'L Forearm','L Hand',(.55*swing,.26,1))
  aim(a,'L Hand','L Finger1',(.67*swing,.08,1.))
  render(3,k)

def main():
 for token in shots:
  n=int(token);setup(n)
  if n==1:cyclists();continue
  if n==3:staff();continue
  if n in (4,5):pool()
  if n in (2,6):orchard()
  if n in (7,11):observatory(n==11)
  render(n)
if __name__=='__main__':main()
