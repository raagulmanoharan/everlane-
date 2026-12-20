"""Original Saw Creek crossing, Blender 4.3.2. Run after saw-creek.mjs.
blender -b -t 3 -P tools/headlands/saw_creek.py
Keep the existing drivable deck, white lines, moving lights and traffic rails.
Only the steelwork, supporting bents and maintenance path belong in this file.
"""
import bpy, sys, gzip, json, math, random
from pathlib import Path
from mathutils import Vector
from math import sin, cos, tau
sys.path.insert(0, str(Path(__file__).resolve().parent))
from creek_portal import portal

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path("artifacts/creek").resolve()
survey = json.loads((out/"survey.json").read_text())
datum, rows = survey["origin"], survey["rows"]
rng = random.Random(1012)
assert survey["width"] == 7.6
# Course stations are indexed at five nominal metres. Interpolate the exact
# Float32 atlas samples instead of deriving the curve from a straight chord.
def position(s, lateral=0., height=0.):
    u = (s+30)/5
    i = min(len(rows)-2, math.floor(u))
    assert i >= 0 and u-i <= 1.00001
    def sample(k):
        return rows[i][k] + (u-i)*(rows[i+1][k]-rows[i][k])
    return Vector((sample('x')-datum['x']+sample('dz')*lateral,
                   datum['z']-sample('z')+sample('dx')*lateral, sample('y')+height))


def linear(col):
    return tuple(((int(col[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))


X, Y, Z = (Vector(v) for v in ((1,0,0), (0,1,0), (0,0,1)))
# Ordering the index buffer from structural to fine detail lets a single
# mesh keep the same silhouette at all distances, with no swapping/fetch.
class Works:
    def __init__(self):
        self.points, self.faces = [], []
        self.level = 0
        self.frame = None

    def point(self, p):
        if self.frame is None:
            return position(*p)
        # Portal stays vertical even on a rising abutment.
        centre = position(self.frame)
        across = position(self.frame, 1)-centre
        return centre+across*p[1]+across.cross(Z)*(p[0]-self.frame)+Z*p[2]

    def prism(self, a, b, ring, color, level, radius=0., cap=True, concrete=False):
        d = (b-a).normalized()
        axis = X if abs(d.x) < .85 else Y
        v = (axis-d*axis.dot(d)).normalized()
        w = d.cross(v)
        self.extrude(a, b, [v*x+w*y for x,y in ring], color, level, radius, cap, concrete)

    def extrude(self, a, b, ring, color, level, radius=0., cap=True, concrete=False):
        base = len(self.points)
        self.points.extend(p+r for p in (a,b) for r in ring)
        n = len(ring)
        paint = linear(color)
        def face(indices, shade):
            v = [base+i for i in indices]
            self.faces.append((level,v,[c*shade for c in paint],radius,concrete))
        for i in range(n):
            j = (i+1)%n
            face([i,j,j+n,i+n], .91+rng.random()*.16)
        if cap:
            face(range(n-1,-1,-1),.85)
            face(range(n,2*n),.98)

    def beam(self, a, b, thickness, width, color, stone=False, level=None):
        # Extrusion axes in the deck frame, including the inclined webs.
        line = (Vector(b)-Vector(a)).normalized()
        basis = Y if abs(line.x)>.9 else X
        v = (basis-basis.dot(line)*line).normalized()
        w = line.cross(v)
        def delta(p):
            if self.frame is not None:
                return self.point(p)-self.point((0,0,0))
            mid = (a[0]+b[0])*.5
            across = (position(mid,1)-position(mid)).normalized()
            return across.cross(Z)*p.x+across*p.y+Z*p.z
        delta_v, delta_w = delta(v)*(thickness/2),delta(w)*(width/2)
        ring = [-delta_v-delta_w,delta_v-delta_w,delta_v+delta_w,-delta_v+delta_w]
        tier = self.level if level is None else level
        if self.frame is not None and not stone:
            if min(thickness,width) < .12: tier = max(tier, 2)
            elif max(thickness,width)<.8 and abs(a[0]-b[0])>.01: tier=max(tier,1)
        self.extrude(self.point(a),self.point(b),ring,color,tier,concrete=stone)

    def box(self, p, size, color, stone=False, level=None):
        s,l,h = p
        half = size[0]/2
        self.beam((s-half,l,h),(s+half,l,h),*size[1:],color,
                  stone=stone or (self.frame is not None and h<2.22),level=level)

    def rod(self, a, b, radius, color, sides=6, cable=False, cap=True):
        tier = 2 if self.frame is not None and radius<.10 else self.level
        ring = [(radius*cos(i*tau/sides),radius*sin(i*tau/sides)) for i in range(sides)]
        self.prism(self.point(a),self.point(b),ring,color,tier,radius if cable else 0,cap)


bridge = Works()
slate, oxide, shadow = "53665e","755442","363d3b"
for s in (55,215):
    bridge.frame = s
    portal(bridge,s)
    for side in (-1,1):
        l = 6.46*side
        # Feet with a submerged toe cut into both sloping banks.
        bridge.box((s,l,-9.25),(2.72,2.16,14.9),"76776a",True)
        bridge.box((s,l,-15.53),(3.5,2.91,3.04),"494f45",True)
        bridge.box((s,l,-1.87),(3.13,2.45,1.38),"8b887c",True)
        for h in (-5.75,-10.75):
            bridge.box((s,l,h),(2.78,2.22,.102),"5b6156",True,1)
    bridge.box((s,0,-2.12),(2.12,12.44,1.84),"777668",True)
    bridge.frame = None

# Outside the carriageway. Break the path into jointed rectangular slabs.
# An expansion break, edge restraint, open pipe rail and smaller right-side
# girder are repeated by road station, never by the streamed tile origin.
for i in range(-4,58):
    s = i*5
    bridge.box((s+2.5,4.59,-.124),(5.003,1.75,.39),"73756c",True)
    for j in range(3):
        mid = s+(j+.5)*5/3
        tile = rng.choice(("999583","8a897e","8f8d80","92907f","949188"))
        bridge.box((mid,4.6,.112),(5/3-.012,1.49,.113),tile,True,1)
    bridge.box((s+2.5,5.405,.137),(4.99,.145,.18),"858477",True,1)
    for h in (.72,1.19):
        bridge.rod((s,5.41,h),(s+5,5.41,h),.045,slate,6,False,False)
    for t in (s,s+2.5):
        bridge.box((t,5.41,.703),(.092,.09,1.05),slate,level=1)
        bridge.box((t,5.41,.24),(.21,.17,.084),oxide,level=2)
    if not 0 <= s < 270:
        bridge.box((s+2.5,4.64,-1.35),(5.005,1.50,2.13),"727064",True)
        continue
    bridge.box((s+2.5,-4.9,-.208),(5,2.29,.30),"626b65",True)
    bridge.box((s+2.5,-5.45,.02),(4.995,.18,.23),"828377",True,1)
    for l in (-5.45,5.45):
        bridge.box((s+2.5,l,-.812),(5.008,.19,1.17),slate)
        for h in (-1.416,-.294):
            bridge.box((s+2.5,l,h),(5,.315,.084),shadow,level=1)
        bridge.box((s,l,-.85),(.14,.36,1.16),slate,level=1)
    bridge.box((s,0,-.92),(.29,11.32,.66),"526257")
    if i%4 == 1:
        # Iron scuppers between the white edge strip and the concrete face.
        for sign in (-1,1):
            bridge.box((s+1.5,3.256*sign,.045),(.62,.15,.026),"242a27",level=1)
            for j in range(7):
                bridge.box((s+1.24+.085*j,3.256*sign,.062),(.03,.15,.015),"747569",level=2)
bridge.box((290,5.41,.703),(.092,.09,1.05),slate,level=1)

# Backstays terminate in separate buried anchorage blocks. Distinct saddles
# carry two ropes on each flank. The loaded centre span has parabolic sag.
for sign in (-1,1):
    for s in (0,270):
        footing=sign*6.24
        bridge.box((s,footing,-.77),(5.8,1.50,3.98),"77786c",True)
        bridge.box((s,footing,1.23),(5.94,1.6,.18),"8b897c",True)
        bridge.box((s,footing,1.40),(1.8,.96,.26),shadow)
        for d in (-.44,.44):
            bridge.box((s,footing+d,1.58),(1.51,.106,.44),oxide,level=1)
        bridge.rod((s,footing-.64,1.66),(s,footing+.64,1.66),.126,"6d7268",8)

    for start,end,lo,hi,sag in ((0,55,1.66,19.6,1.42),(55,215,19.6,19.6,15.75),(215,270,19.6,1.66,1.42)):
        # Main ropes stay planar between towers. Hangers have slight
        # transverse rake where the curved survey moves under that plane.
        a=position(start,sign*(6.24 if start==0 else 6.12),lo)
        b=position(end,sign*(6.24 if end==270 else 6.12),hi)
        for s in range(start,end+1,5):
            t=(s-start)/(end-start)
            centre=a.lerp(b,t)-Z*(4*sag*t*(1-t))
            across=(position(s,1)-position(s)).normalized()
            if s>start:
                for spacing in (-.13,.13):
                    u,v=prior+prior_across*spacing,centre+across*spacing
                    ring=[(.102*cos(j*tau/7),.102*sin(j*tau/7)) for j in range(7)]
                    bridge.prism(u,v,ring,"646962",0,.102,False)
            prior,prior_across=centre,across
            if s in (start,end):
                continue
            base=position(s,sign*5.48,-.55)
            # A steel stirrup embraces the pair, with a bolted lower socket.
            for l in (-.23,.23):
                anchor=centre+across*l-Z*.025
                bridge.prism(anchor,anchor-Z*.29,[(.058*cos(j*tau/5),.058*sin(j*tau/5)) for j in range(5)],oxide,2)
            bridge.prism(centre-across*.298-Z*.13,centre+across*.298-Z*.13,
                         [(-.14,-.131),(.14,-.131),(.14,.131),(-.14,.131)],"51594e",1)
            bridge.prism(base,centre-Z*.095,[(.052*cos(j*tau/5),.052*sin(j*tau/5)) for j in range(5)],shadow,0,.052,False)
            bridge.box((s,sign*5.48,-.4),(.255,.36,.98),oxide,level=1)

# A single material and texture-free mesh. TEXCOORD_0 contains the radius
# used for thin wire coverage and a mineral surface flag. Weather uses the
# same architecture sampler as the rest of the county in the live renderer.
faces=sorted(bridge.faces,key=lambda f:f[0])
mesh=bpy.data.meshes.new("Saw Creek engineering survey")
mesh.from_pydata(bridge.points,[],[f[1] for f in faces])
mesh.update()
assert not mesh.validate()
colour=mesh.color_attributes.new(name="Finish", type='BYTE_COLOR',domain='CORNER')
uv=mesh.uv_layers.new(name="Gauge")
for poly,(_,ids,rgb,radius,stone) in zip(mesh.polygons,faces):
    # Expansion in the vertex shader needs the same radial direction on
    # both sides of every edge. Split face normals opened holes in ropes.
    poly.use_smooth = radius > 0
    for k in poly.loop_indices:
        colour.data[k].color=(*rgb,1.)
        uv.data[k].uv=(radius,0. if stone else 1.)
ob=bpy.data.objects.new("Saw Creek",mesh)
bpy.context.collection.objects.link(ob)
mat=bpy.data.materials.new("Galvanised steel and concrete")
mat.use_nodes=True
node=mat.node_tree.nodes.new('ShaderNodeVertexColor')
node.layer_name="Finish"
mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
mat.use_backface_culling=True
mesh.materials.append(mat)
bpy.context.view_layer.objects.active=ob
ob.select_set(True)
ob['origin']=[datum[k] for k in ('x','y','z')]
ob['drawEnds']=[sum(3*(len(f[1])-2) for f in faces if f[0]<=limit) for limit in (0,1,2)]
print('Index ends',list(ob['drawEnds']),flush=True)
target=out/'saw-creek.glb'
bpy.ops.export_scene.gltf(filepath=str(target),use_selection=True,export_format='GLB',
    export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_animations=False,
    export_yup=True,export_extras=True,export_cameras=False,export_lights=False)
data=gzip.compress(target.read_bytes(),compresslevel=8,mtime=0)
Path("public/assets/headlands/saw-creek.glb.gz").write_bytes(data)
print('Compressed size',len(data),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Saw-Creek.blend'),compress=True)
