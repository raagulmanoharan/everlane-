"""West Reach wardrobe. Called in Blender, from man.py.
Bake the suit's weave once into its original UV layout. No game shaders or
extra texture lookups. All measurements are in the unscaled FBX metre frame.
"""
from math import pi, sin, cos
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def bake_suit(body, src):
    # The bake target only contains the clothing and hands. Face and hair
    # have independent atlases using the same UV range.
    original=body.data.materials[0]
    cloth=body.copy()
    cloth.data=body.data.copy()
    bpy.context.collection.objects.link(cloth)
    cloth.modifiers.clear()
    bm=bmesh.new()
    bm.from_mesh(cloth.data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=0],context='FACES')
    bm.to_mesh(cloth.data)
    bm.free()
    cloth.data.materials.clear()
    canvas=bpy.data.images.new('Sunday coat',width=1536,height=1536,alpha=False)
    weave=original.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].links[0].from_node
    for part in ('coat','shirt','pants','hands','shoes'):
        mat=bpy.data.materials.new(part)
        mat.use_nodes=True
        cloth.data.materials.append(mat)
        tree=mat.node_tree
        def node(kind):
            return tree.nodes.new('ShaderNode'+kind)
        def connect(target,v):
            if isinstance(v,bpy.types.NodeSocket):tree.links.new(v,target)
            else:target.default_value=v
        def mathnode(op,a,b):
            m=node('Math')
            m.operation=op
            connect(m.inputs[0],a)
            connect(m.inputs[1],b)
            return m.outputs[0]
        def dye(col,lum):
            n=node('VectorMath')
            n.operation='SCALE'
            connect(n.inputs[0],col)
            connect(n.inputs['Scale'],lum)
            return n.outputs[0]
        def mix(a,b,f):
            n=node('MixRGB')
            for s,v in zip(n.inputs,[f,a,b]):connect(s,v)
            return n.outputs[0]
        source=node('TexImage')
        source.image=weave.image
        base=source.outputs[0]
        bw=node('RGBToBW')
        connect(bw.inputs[0],base)
        lum=bw.outputs[0]
        uv=node('SeparateXYZ')
        connect(uv.inputs[0],node('TexCoord').outputs['UV'])
        u,v=uv.outputs[0],uv.outputs[1]
        def stripe(c,shift,repeat,width):
            distance=mathnode('PINGPONG',mathnode('ADD',mathnode('MULTIPLY',c,1536),shift),repeat*.5)
            return mathnode('LESS_THAN',distance,width)
        def grid(shift,width):
            return mathnode('MAXIMUM',stripe(u,shift-11,98,width),stripe(v,shift+14,116,width))
        if part=='coat':
            # Large threads over the smaller, irregular yarn of the original
            # wool. Both layers deform with the cloth, including at the elbows.
            nap=mathnode('POWER',lum,.405)
            color=dye((2.038,.824,.068),nap)
            color=mix(color,dye((.86,.19,.045),nap),grid(41,1.29))
            color=mix(color,dye((2.85,2.19,1.17),nap),grid(0,1.5))
            # The shirt front shares a continuous island with the lapels.
            rgb=node('SeparateColor')
            connect(rgb.inputs[0],base)
            red=mathnode('LESS_THAN',rgb.outputs[1],mathnode('MULTIPLY',rgb.outputs[0],.425))
            color=mix(color,dye((.05,.61,.68),mathnode('POWER',lum,.51)),red)
        elif part=='shirt':
            color=dye((.062,.78,.86),mathnode('POWER',lum,.51))
        elif part=='pants':
            color=dye((.78,.167,.355),mathnode('POWER',lum,.48))
        elif part=='shoes':
            color=dye((.461,.082,.051),mathnode('POWER',lum,.438))
        else:
            color=mix(base,dye((.064,.83,.85),mathnode('POWER',lum,.48)),mathnode('GREATER_THAN',v,.139))
        emit=node('Emission')
        connect(emit.inputs[0],color)
        connect(tree.nodes.get('Material Output').inputs['Surface'],emit.outputs[0])
        target=node('TexImage')
        target.image=canvas
        tree.nodes.active=target
    # Use the FBX's islands to keep the player's skin and any cuff lining intact.
    uv=cloth.data.uv_layers.active.data
    for f in cloth.data.polygons:
        u,v=[sum(uv[i].uv[k] for i in f.loop_indices)/len(f.loop_indices)*1536 for k in (0,1)]
        y=1536-v
        x=min(u,1536-u)
        z=(cloth.matrix_world @ f.center).z
        f.material_index=(3 if y>1290 and x<375 and z>.6 else
                          4 if z<.094 and y>1050 else
                          2 if y<665 and x<445 else
                          1 if 390<u<531 and z>1.45 or y>1445 and x>676 else 0)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=2
    scene.cycles.use_denoising=False
    bpy.ops.object.select_all(action='DESELECT')
    cloth.select_set(True)
    bpy.context.view_layer.objects.active=cloth
    bpy.ops.object.bake(type='EMIT',margin=11,margin_type='EXTEND')
    canvas.filepath_raw=str(src/'sunday.jpg')
    canvas.file_format='JPEG'
    canvas.save(quality=94)
    weave.image=canvas
    bpy.data.objects.remove(cloth,do_unlink=True)

def finery(body):
    # One skinned primitive for all the tailoring. Sample weights from the
    # cloth beneath each fold instead of rigidly attaching it to a joint.
    from mathutils.interpolate import poly_3d_calc
    base=body.data
    coords=[body.matrix_world@v.co for v in base.vertices]
    tree=BVHTree.FromPolygons(coords,[p.vertices[:] for p in base.polygons])
    points,colors,faces,weights=[],[],[],[]
    def hit(x,z):
        p,_,i,_=tree.ray_cast((x,-.4,z),(0,1,0))
        ids=base.polygons[i].vertices
        blend=poly_3d_calc([coords[j] for j in ids],p)
        w={}
        for j,b in zip(ids,blend):
            for g in base.vertices[j].groups:
                w[g.group]=w.get(g.group,0)+g.weight*max(0,b)
        return p,w
    def vert(p,rgb,w):
        points.append(p)
        weights.append(w)
        colors.append((*rgb,1))
        return len(points)-1
    def stitch(x,z,depth,col):
        p,w=hit(x,z)
        return vert(p+Vector((0,-depth,0)),col,w)
    def strip(rows):
        for r,s in zip(rows,rows[1:]):
            for a,b,c,d in zip(r,r[1:],s,s[1:]):
                faces.append((a,b,d,c))
    def tint(color,t):
        return tuple(c*t for c in color)
    def spot(x,z,r,depth,col):
        # A small domed button or dot following the local fabric.
        a=stitch(x,z,depth+.13*r,col)
        e=[stitch(x+r*cos(t*pi/4),z+r*sin(t*pi/4),depth,tint(col,.71))for t in range(8)]
        for i in range(8):faces.append((a,e[i-1],e[i]))
    amber=(.76,.254,.019)
    cream=(.91,.781,.53)
    teal=(.008,.082,.088)
    silk=(.006,.031,.039)
    for side in [-1,1]:
        # Notched velvet facings, with a ridge of light along the rolled edge.
        strip([[stitch(side*(a+(b-a)*t),z+dz*t,h,tint(amber,f))
                for t,h,f in [(0,.004,.66),(.08,.009,1.34),(.26,.009,1.03),(.94,.006,.92),(1,.003,.5)]]
               for z,a,b,dz in [(1.25,.002,.007,.009),(1.278,.015,.031,.017),
                  (1.314,.027,.052,.02),(1.36,.044,.082,.029),(1.39,.058,.107,.029),
                  (1.424,.074,.128,.027),(1.44,.078,.099,.004),
                  (1.449,.079,.118,.02),(1.474,.084,.09,.003)]])
        # The shirt collar sits over the knot.
        strip([[stitch(side*(a+(b-a)*t),h+dz*t,d,tint(teal,s))
                for t,d,s in [(0,.016,.65),(.28,.019,1.6),(.88,.016,1.1),(1,.006,.7)]]
               for a,b,h,dz in [(.033,.066,1.494,.005),(.028,.076,1.469,.009),
                                 (.036,.077,1.443,.009),(.052,.066,1.414,.013),(.061,.062,1.402,.001)]])
    # Gathered silk ascot, with an ivory seed pattern and a fold under the chin.
    h,widths=1.35,[.008,.02,.027,.023,.018,.033,.037]
    def bulge(x,z):
        return .008+.013*max(0,1-abs(x)*20)+.003*cos(x*183+(z-h)*10)
    strip([[stitch(w*t,h+k*.022,bulge(w*t,h+k*.022),tint(silk,c)) for t,c in
          [(-1,.46),(-.65,1.31),(-.4,.78),(0,1.55),(.3,.75),(.61,1.25),(1,.5)]]
          for k,w in enumerate(widths)])
    for row in range(7):
        z=h+.012+row*.018
        for i in range(-2,3):
            x=(i+.5*(row%2))*.017
            if abs(x)<widths[row]-.003:spot(x,z,.00235,bulge(x,z)+.0025,cream)
    # The wedding carnation is pinned on the driver's side of the coat.
    # All petals inherit the single pin's weights so they can't come apart.
    cx,cz=-.093,1.406
    anchor,w=hit(cx,cz)
    normal=Vector((-.46,-.84,.29)).normalized()
    ex=Vector((.86,-.47,0)).normalized()
    ey=normal.cross(ex).normalized()
    for dx,dz in [(.029,-.069),(-.018,-.05),(-.036,.015)]:
        strip([[stitch(cx+dx*t+i*.006*sin(t*pi),cz+dz*t,.012+.008*(1-t),
                tint((.022,.072,.019),1.22-.24*i))for i in [-1,0,1]] for t in [0,.54,.99]])
    for ring,(r,n) in enumerate([(.042,11),(.032,10),(.023,8),(.012,6)]):
        for i in range(n):
            rows=[]
            for k in [0,.6,1]:
                row=[]
                for j in range(6):
                    t=(i+.41*ring+.84*(j/5-.5))*2*pi/n
                    radius=r*(.18+.82*k)*(1+.06*sin(7*i+18*j))
                    height=.017+ring*.006+.017*k+.004*sin(j*3+i*5)*k
                    p=anchor+radius*(ex*cos(t)+ey*sin(t))+height*normal
                    c=tint((.68,.011,.027),(.17+.71*k+.08*cos(i))*(1+.21*cos(j*3+i*7)))
                    row.append(vert(p,c,w))
                rows.append(row)
            strip(rows)
    # An unpressed folded pocket square. Three peaks of slightly different height.
    for i in range(3):
        x=-.139+i*.019
        strip([[stitch(x+.019*t+.006*f,1.295+f*(.042+.007*sin(i*4)-.013*abs(t)),.008+i*.003+.004*cos(t*pi),tint(cream,v))
              for t,v in [(-1,.58),(-.44,.8),(.16,1),(.8,.79),(1,.45)]]for f in [0,.49,1]])
    strip([[stitch(x,z-.09*(x+.12),.019,tint(amber,f)) for x in [-.163,-.14,-.115,-.09,-.079]]
           for z,f in [(1.286,.57),(1.293,1.17),(1.305,.94)]])
    for z in [1.231,1.139,1.05,.96]:
        spot(.001,z,.0104,.003,(.31,.15,.027))
        spot(-.002,z+.003,.003,.0045,(.81,.51,.18))
    mesh=bpy.data.meshes.new('Windowpane · tailoring')
    mesh.from_pydata([body.matrix_world.inverted()@v for v in points],[],faces)
    cloth=body.copy()
    cloth.data=mesh
    cloth.name='Cravat · carnation · facings'
    bpy.context.collection.objects.link(cloth)
    for g in body.vertex_groups:cloth.vertex_groups.new(name=g.name)
    for k,blend in enumerate(weights):
        for i,n in blend.items():
            if n>.0001:cloth.vertex_groups[i].add([k],n,'REPLACE')
    color=mesh.color_attributes.new(name='Dyes',type='FLOAT_COLOR',domain='POINT')
    for d,c in zip(color.data,colors):d.color=c
    mat=bpy.data.materials.new('The wedding guest')
    mat.use_nodes=True
    n=mat.node_tree.nodes
    pigment=n.new('ShaderNodeVertexColor')
    pigment.layer_name='Dyes'
    shader=n.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.67
    mat.node_tree.links.new(pigment.outputs[0],shader.inputs['Base Color'])
    mesh.materials.append(mat)
    mesh.update()
