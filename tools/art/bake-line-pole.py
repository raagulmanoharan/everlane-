"""Greywater rural 8.8m line hardware. Run with Blender 4.3 --background.
Bake local Y-up vertices and linear material colours for the streamed road batch.
"""
import bpy, math, json, os, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
wood=(.19,.106,.061)
dark=(.054,.038,.026)
zinc=(.29,.32,.31)
steel=(.075,.094,.11)
ceramic=(.44,.51,.48)
def finish(color):
    ob=bpy.context.object
    ob.color=(*color,1)
def rod(a,b,r,color,taper=None,n=6):
    d=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=taper or r,depth=d.length,location=(Vector(a)+Vector(b))/2)
    bpy.context.object.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    finish(color)
def box(pos,size,color):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    bpy.context.object.dimensions=size
    finish(color)
# Pressure-treated timber, creosote at the foot, galvanized bands and braces.
rod((0,0,-.5),(0,0,1.1),.17,dark,.15,9)
rod((0,0,1.1),(0,0,8.82),.15,wood,.101,9)
box((0,.088,8.35),(2.58,.17,.16),wood)
box((0,-.13,7.93),(1.85,.11,.10),dark)
for k in [-1,1]:
    rod((0,.13,7.4),(k*.93,.13,8.36),.034,steel,n=4)
    box((k*.95,.18,8.35),(.08,.03,.08),zinc)
for h in [1.2,6.33,7.4,7.94,8.35]:
    rod((0,0,h),(0,0,h+.075),.156-h*.004,steel,n=9)
for x in [-.97,0,.97]:
    rod((x,.13,8.41),(x,.13,8.65),.041,steel)
    for h in [8.46,8.525,8.59]:
        rod((x,.13,h),(x,.13,h+.055),.099,ceramic,.059)
# Oil can and its mounting bracket.
box((.26,0,6.5),(.57,.19,.105),steel)
rod((.375,0,6.54),(.375,0,7.31),.218,zinc,n=10)
rod((.375,0,7.31),(.375,0,7.365),.246,steel,n=10)
for x in [.295,.455]:
    rod((x,0,7.365),(x,0,7.52),.043,ceramic)
    rod((x,0,7.52),(x+.2,0,7.95),.016,dark,n=4)
for side in [-1,1]:
    box((side*.16,0,1.65),(.028,.14,.29),(.95,.48,.06))
    box((side*.16,0,1.88),(.028,.14,.09),ceramic)
bpy.context.view_layer.update()
data=dict(position=[],color=[],index=[])
for ob in bpy.context.scene.objects:
    base=len(data['position'])//3
    for vertex in ob.data.vertices:
        x,y,z=ob.matrix_world @ vertex.co
        data['position'].extend([round(q,4) for q in (x,z,-y)])
        data['color'].extend([round(q*255) for q in ob.color[:3]])
    ob.data.calc_loop_triangles()
    for tri in ob.data.loop_triangles:
        data['index'].extend([base+i for i in tri.vertices])
with open(sys.argv[-1],'w') as f:
    json.dump(data,f,separators=(',',':'))
