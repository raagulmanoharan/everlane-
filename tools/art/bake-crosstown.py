"""Blender 4.3. Run from the repo root with -b -t 2 --python tools/art/bake-crosstown.py.
Unlit vertex paint is stored in linear space. Assets face local -Z after export.
"""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
iron, enamel, zinc, rust, soot = '414445','30554e','95988e','843c28','242524'
timber, ochre, porcelain, paint = '79523d','d8943a','d4c9ab','afaa96'
bm = bmesh.new()
layer = bm.loops.layers.float_color.new('Color')

def color(verts, tint):
    rgba = [pow(int(tint[i:i+2],16)/255, 2.2) for i in range(0,6,2)]+[1]
    for v in verts:
        for loop in v.link_loops:
            loop[layer] = rgba

def box(x,y,z,w,h,d,tint,tilt=0):
    # Right-handed game coordinates. Rotate the complete mesh into Blender at the end.
    m = Matrix.Translation((x,y,z)) @ Matrix.Rotation(tilt,4,'X') @ Matrix.Diagonal((w,h,d,1))
    color(bmesh.ops.create_cube(bm,size=1,matrix=m)['verts'],tint)

def rod(a,b,r,tint,n=6,r2=None):
    a,b=Vector(a),Vector(b)
    m=Matrix.Translation((a+b)/2) @ (b-a).to_track_quat('Z','Y').to_matrix().to_4x4()
    color(bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=(b-a).length,matrix=m)['verts'],tint)

def part(name):
    global bm, layer
    mesh=bpy.data.meshes.new(name)
    bm.transform(Matrix.Rotation(math.pi/2,4,'X'))
    bm.normal_update()
    bm.to_mesh(mesh)
    mesh.update()
    mesh.color_attributes.active_color=mesh.color_attributes[0]
    ob=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(ob)
    bm.free()
    bm=bmesh.new()
    layer=bm.loops.layers.float_color.new('Color')

# Riveted municipal tank with a maintenance walkway, tapered frame, ladder and standpipe.
def ring(radius,h,bar,tint):
    for i in range(24):
        pt=lambda j:(radius*math.cos(j*math.pi/12),h,radius*math.sin(j*math.pi/12))
        rod(pt(i),pt(i+1),bar,tint,4)
for i in range(6):
    def leg(j,y):
        t=(j+.5)*math.pi/3
        return ((5.4-.102*y)*math.cos(t),y,(5.4-.102*y)*math.sin(t))
    rod(leg(i,-1),leg(i,18),.25,rust,8,.17)
    rod(leg(i,-1),leg(i,.86),.54,zinc,8,.39)
    for h in [1,6.5,12]:
        rod(leg(i,h),leg(i+1,h),.116,iron)
        rod(leg(i,h),leg(i+1,h+5.5),.065,rust,4)
        rod(leg(i+1,h),leg(i,h+5.5),.065,iron,4)
for y,h,r,r2,tint in [(0,16,.64,.64,iron),(14,17.7,.64,4.45,rust),(17.5,17.8,5.23,5.23,iron),(17.8,19,4.52,4.52,rust),(19,23.4,4.52,4.52,paint),(23.4,23.7,4.72,4.72,rust),(23.7,25.3,4.82,.31,'66564e'),(25,25.8,.31,.31,iron)]:
    rod((0,y,0),(0,h,0),r,tint,24,r2)
for h in [18.4,18.94,20.45,21.93,23.2]:
    ring(4.53,h,.043,rust)
for h in [18.3,18.9]:
    ring(5.17,h,.032,iron)
for i in range(24):
    x,z=math.cos(i*math.pi/12),math.sin(i*math.pi/12)
    rod((x*5.17,17.65,z*5.17),(x*5.17,18.9,z*5.17),.038,iron,4)
    rod((x*4.54,19,z*4.54),(x*4.54,23.5,z*4.54),.021,'835947',4)
for x in [-.31,.31]:
    rod((x,2,-5.18),(x,18.9,-5.18),.043,rust)
for i in range(48):
    rod((-.31,2+i*.34,-5.18),(.31,2+i*.34,-5.18),.026,iron,4)
part('Standpipe')

# A 1950s transit stop. Frames, bench and weathered noticeboard. Open ends.
for x in [-1.92,0,1.92]:
    box(x,1.16,.57,.078,2.7,.095,enamel)
    rod((x,1.96,.57),(x,2.54,-.52),.036,iron)
    box(x,2.5,0,.071,.09,1.68,iron,.049)
    box(x,.24,.21,.084,.5,.39,iron)
for z in [-.7,.68]:
    box(0,2.54,z,4.13,.16,.08,enamel)
box(0,2.57,0,4.22,.065,1.59,zinc,.049)
for i in range(5):
    box(0,.48,-.055+i*.106,3.94,.067,.099,timber)
for i in range(3):
    box(0,.68+i*.122,.49,3.94,.11,.052,timber)
box(1.18,1.58,.52,.89,1.13,.08,iron)
box(1.18,1.58,.474,.78,1.04,.04,paint)
for i in range(10):
    box(1.18,1.92-i*.071,.449,.51 if i else .68,.03 if i else .095,.009,enamel)
part('Shelter')

for tint,name in [(enamel,'Awning'),('7c3431','Burgundy')]:
    for i in range(12):
        x=(i-5.5)*.5
        box(x,-.25,-.71,.502,.061,1.51, tint if i%4 else '65594a',-.34)
        box(x,-.57,-1.42,.5,.19,.055,tint)
        box(x,-.68,-1.42,.393,.055,.04,tint)
    for x in [-2.87,2.87]:
        rod((x,-1,0),(x,-.49,-1.41),.023,zinc)
    part(name)
box(0,0,-.29,.82,.44,.58,zinc)
box(0,0,-.596,.71,.33,.034,iron)
for i in range(6):
    box(0,i*.053-.13,-.62,.73,.025,.036,paint)
for x in [-.29,.29]:
    rod((x,-.48,0),(x,-.19,-.46),.03,rust,4)
part('Cooler')

# Industrial dock, two pallets and a ribbed street litter basket.
box(0,.22,0,13,1.49,3.72,'747369')
for x in [-5.84,5.84]:
    box(x,3.51,-1.5,.136,5.33,.13,iron)
    rod((x,4.73,-1.5),(x,6,.12),.064,iron)
    for i in range(3):
        box(x,1.12+i*.23,-1.5,.144,.117,.14,ochre)
box(0,6.07,0,14,.178,4.34,iron,-.10)
for i in range(36):
    box(-6.8+i*.39,6.18,0,.05,.053,4.35,zinc,-.10)
for x in [-4,4]:
    rod((x,4.9,0),(x,5.98,0),.028,soot)
    rod((x,4.88,0),(x,5.09,0),.32,enamel,12,.05)
    rod((x,4.78,0),(x,4.9,0),.13,porcelain,8)
part('Dock')
for z in [-.535,0,.535]:
    box(0,.092,z,1.24,.119,.084,timber)
for i in range(8):
    box(-.55+i*.157,.161,0,.131,.042,1.17,'957257')
part('Pallet')
rod((0,0,0),(0,.88,0),.26,soot,10,.32)
for i in range(12):
    x,z=math.cos(i*math.pi/6),math.sin(i*math.pi/6)
    rod((x*.263,0,z*.263),(x*.325,.89,z*.325),.024,iron,4)
rod((0,.87,0),(0,.93,0),.34,enamel,12)
rod((0,.928,0),(0,.94,0),.26,'161816',12)
part('Basket')
for x in [-1.5,1.5]:
    rod((x,-.4,0),(x,2.09,0),.045,zinc)
for h in [.18,1.86]:
    rod((-1.5,h,0),(1.5,h,0),.034,iron)
part('Fence')

bpy.ops.export_scene.gltf(filepath=str(Path('public/assets/crosstown/fixtures.glb').resolve()),
    export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',
    export_active_vertex_color_when_no_material=True,export_animations=False,export_yup=True)
