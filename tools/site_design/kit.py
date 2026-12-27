"""Blender construction helpers. Input coordinates use the county's Y-up convention."""
from contextlib import contextmanager
from math import cos, sin, tau
import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

_vertices, _faces, _finishes = [], [], []
_frame = Matrix.Rotation(tau / 4, 4, 'X')


@contextmanager
def group(x, y, z, yaw=0):
    global _frame
    previous = _frame
    _frame = previous @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y')
    try:
        yield
    finally:
        _frame = previous


def _part(points, faces, color, metal=0, rough=.8):
    offset = len(_vertices)
    _vertices.extend(_frame @ Vector(p) for p in points)
    _faces.extend(tuple(offset+i for i in f) for f in faces)
    _finishes.extend([(color, metal, rough)]*len(faces))


def _join(a, b, color, **kw):
    n = len(a)
    faces = [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)]
    _part(a+b, faces+[tuple(reversed(range(n))), tuple(range(n,2*n))], color, **kw)


def box(x, y, z, w, h, d, color, yaw=0, bevel=0, **kw):
    with group(x, y, z, yaw):
        if bevel:
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1)
            bmesh.ops.scale(bm, vec=(w,h,d), verts=bm.verts[:])
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, .48*min(w,h,d)), segments=1)
            bm.verts.index_update()
            _part([v.co for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], color, **kw)
            bm.free()
        else:
            loop = [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]
            _join(*[[(i,j,k) for i,j in loop] for k in (-d/2,d/2)], color, **kw)


def _basis(v):
    a = Vector((0,1,0) if abs(v.y)<.999 else (0,0,1)).cross(v).normalized()
    return a, v.cross(a)


def beam(a,b,width,depth,color,**kw):
    a,b=Vector(a),Vector(b)
    i,j=_basis((b-a).normalized())
    u,v=i*(width/2),j*(depth/2)
    _join(*[[p-u-v,p+u-v,p+u+v,p-u+v] for p in (a,b)],color,**kw)


def rod(a,b,r,color,n=8,top=None,**kw):
    a,b=Vector(a),Vector(b)
    i,j=_basis((b-a).normalized())
    unit=[i*cos(tau*k/n)+j*sin(tau*k/n) for k in range(n)]
    if top==0:
        _part([a+v*r for v in unit]+[b],[(k,(k+1)%n,n) for k in range(n)]+[tuple(reversed(range(n)))],color,**kw)
    else:
        _join([a+v*r for v in unit],[b+v*(r if top is None else top) for v in unit],color,**kw)


def cyl(x,y,z,r,h,color,n=12,top=None,**kw):
    rod((x,y-h/2,z),(x,y+h/2,z),r,color,n,top,**kw)


def path(points,r,color,n=6,**kw):
    for a,b in zip(points,points[1:]):
        rod(a,b,r,color,n,**kw)


def panel(points,color,thickness=0,**kw):
    a=list(map(Vector,points))
    if thickness:
        v=(a[1]-a[0]).cross(a[2]-a[0]).normalized()*(thickness/2)
        _join([p-v for p in a],[p+v for p in a],color,**kw)
    else:
        _part(a,[tuple(range(len(a)))],color,**kw)


def ring(x,y,z,r,tube,color,n=18,axis='y',sides=5,**kw):
    v=Vector({'x':(1,0,0),'y':(0,1,0),'z':(0,0,1)}[axis])
    a,b=_basis(v)
    points,faces=[],[]
    for i in range(n):
        u=a*cos(tau*i/n)+b*sin(tau*i/n)
        for j in range(sides):
            t=tau*j/sides
            points.append(Vector((x,y,z))+u*(r+tube*cos(t))+v*(tube*sin(t)))
            q=(i+1)%n
            k=(j+1)%sides
            faces.append((i*sides+j,q*sides+j,q*sides+k,i*sides+k))
    _part(points,faces,color,**kw)


def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(_vertices, [], _faces)
    mesh.update()
    assert len(mesh.polygons)==len(_finishes)
    # Short contact rays keep the feet of rails, reveals and joints dark even
    # on render tiers with shadows disabled. No runtime screen-space AO pass.
    tree=BVHTree.FromPolygons(_vertices,_faces)
    rays=[Vector((cos(i*2.4),sin(i*2.4),.2+(i%4)*.48)).normalized() for i in range(8)]
    light=[]
    for p in mesh.vertices:
        pos=p.co+p.normal*.018
        occlusion=sum(1-distance/1.45 for v in rays if (distance:=tree.ray_cast(pos,v,1.45)[3]) is not None)
        light.append(1-.053*occlusion)
    rgb=mesh.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='CORNER')
    mesh.color_attributes.active_color=rgb
    uv=mesh.uv_layers.new(name='Metal_Roughness')
    for f,(code,m,r) in zip(mesh.polygons,_finishes):
        values=[((code>>s)&255)/255 for s in (16,8,0)]
        for idx in f.loop_indices:
            k=light[mesh.loops[idx].vertex_index]
            rgb.data[idx].color_srgb=(*(v*k for v in values),1)
            uv.data[idx].uv=(m,1-r)
    _vertices.clear()
    _faces.clear()
    _finishes.clear()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    return obj
