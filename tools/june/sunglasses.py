"""Small rigid head accessory, authored after the ImageGen glasses reference."""
import bpy,math
from mathutils import Vector

def create_sunglasses(arm):
    eyes=[arm.matrix_world@arm.pose.bones['Bip01 '+name].head for name in ['LEye','REye']]
    front=sum(e.y for e in eyes)/2-.022;level=sum(e.z for e in eyes)/2+.001
    vertices=[];faces=[];materials=[]
    def tube(path,r=.0015,closed=False):
        path=[Vector(p) for p in path];start=len(vertices);sides=6
        for i,p in enumerate(path):
            tangent=(path[(i+1)%len(path)]-path[(i-1)%len(path)]).normalized() if closed else (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            ref=Vector((0,1,0)) if abs(tangent.y)<.85 else Vector((0,0,1));normal=tangent.cross(ref).normalized();binormal=tangent.cross(normal).normalized()
            for j in range(sides):vertices.append(p+r*(normal*math.cos(j*math.tau/sides)+binormal*math.sin(j*math.tau/sides)))
        for i in range(len(path) if closed else len(path)-1):
            for j in range(sides):
                faces.append((start+i*sides+j,start+i*sides+(j+1)%sides,start+((i+1)%len(path))*sides+(j+1)%sides,start+((i+1)%len(path))*sides+j));materials.append(0)
    for e in eyes:
        sign=1 if e.x>0 else -1
        oval=[(e.x+.028*math.cos(i*math.tau/32),front+.004*math.cos(i*math.tau/32)**2,level+.017*math.sin(i*math.tau/32)) for i in range(32)]
        tube(oval,closed=True)
        center=len(vertices);vertices.append(Vector((e.x,front-.0015,level)))
        for p in oval:vertices.append(Vector(p))
        for i in range(32):faces.append((center,center+1+i,center+1+(i+1)%32));materials.append(1)
        outer=e.x+sign*.028
        tube([(outer,front+.004,level+.002),(sign*.071,front+.028,level+.004),(sign*.073,front+.075,level+.002),(sign*.070,front+.125,level-.006),(sign*.067,front+.140,level-.019)],.0016)
    inner=abs(eyes[0].x)-.028
    tube([(-inner,front,level+.002),(0,front-.003,level+.008),(inner,front,level+.002)],.0014)
    mesh=bpy.data.meshes.new('June oval sunglasses fitted to nose and ears');mesh.from_pydata(vertices,[],faces);mesh.update()
    obj=bpy.data.objects.new('June_Sunglasses',mesh);bpy.context.collection.objects.link(obj)
    for name,color,rough,metal in [('Worn black eyewear frame',(.009,.009,.010),.36,.70),('Dark smoke sunglass lenses',(.004,.005,.006),.20,.12)]:
        m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;m.use_backface_culling=False;obj.data.materials.append(m)
    for face,material in zip(mesh.polygons,materials):face.material_index=material;face.use_smooth=True
    group=obj.vertex_groups.new(name='Bip01 Head');group.add(list(range(len(vertices))),1,'REPLACE')
    modifier=obj.modifiers.new('Rigid glasses on original head rig','ARMATURE');modifier.object=arm
    world=obj.matrix_world.copy();obj.parent=arm;obj.matrix_world=world
    return obj
