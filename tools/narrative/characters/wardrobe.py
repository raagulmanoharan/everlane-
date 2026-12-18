"""UV-preserving Blender materials and tailoring for the passenger rig.

The body and face share 0..1, so bake in isolation. All extras borrow the
four largest barycentric skin weights of the cloth underneath them.
"""
from math import cos, sin, pi
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc


def material(name, roughness, metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = roughness
    p.inputs['Metallic'].default_value = metal
    return m


def image_node(mat, img):
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = img
    return node


def textile(body, slot, folder, method, part):
    """Replace a single FBX texture set while retaining the hand/face seams."""
    alpha = part == 'opacity'
    mat = material(['Field coat', 'Skin and eyes', 'Grey hair'][slot], [.81, .61, .86][slot])
    body.data.materials[slot] = mat
    links = mat.node_tree.links
    shader = mat.node_tree.nodes.get('Principled BSDF')
    for kind in (['color'] if alpha else ['normal', 'color']):
        im = method(part,kind)
        if kind == 'normal':
            im.colorspace_settings.name = 'Non-Color'
        side = 512 if alpha else 1024
        im.scale(side,side)
        im.filepath_raw = str(folder / (part+'-'+kind+('.png' if alpha else '.jpg')))
        im.file_format = 'PNG' if alpha else 'JPEG'
        im.save(quality=88)
        tex = image_node(mat,im)
        if kind == 'normal':
            norm = mat.node_tree.nodes.new('ShaderNodeNormalMap')
            norm.inputs['Strength'].default_value = .47
            links.new(tex.outputs['Color'],norm.inputs['Color'])
            links.new(norm.outputs['Normal'],shader.inputs['Normal'])
        else:
            links.new(tex.outputs['Color'],shader.inputs['Base Color'])
            if alpha:
                mat.blend_method = 'CLIP'
                mat.alpha_threshold = .31
                links.new(tex.outputs['Alpha'],shader.inputs['Alpha'])
    return tex


def bake(body, slot, base, path, palette, parts=None,reference=None):
    cloth = body.copy()
    cloth.data = body.data.copy()
    bpy.context.collection.objects.link(cloth)
    cloth.modifiers.clear()
    bm = bmesh.new()
    bm.from_mesh(cloth.data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index != slot],context='FACES')
    bm.to_mesh(cloth.data)
    bm.free()
    cloth.data.materials.clear()
    canvas = bpy.data.images.new('Passenger atlas',width=1024,height=1024,alpha=False)
    for part in (parts or ['coat','shirt','pants','hands','shoes']):
        mat=material(part,.8)
        cloth.data.materials.append(mat)
        tree=mat.node_tree

        def node(typ):
            return tree.nodes.new('ShaderNode'+typ)

        def connect(target,v):
            if isinstance(v,bpy.types.NodeSocket):
                tree.links.new(v,target)
            else:
                target.default_value=v

        def op(mode,a,b):
            n=node('Math')
            n.operation=mode
            connect(n.inputs[0],a)
            connect(n.inputs[1],b)
            return n.outputs[0]

        def mix(a,b,amount):
            n=node('MixRGB')
            for x,y in zip(n.inputs,[amount,a,b]):
                connect(x,y)
            return n.outputs[0]

        def dye(color,scale):
            n=node('VectorMath')
            n.operation='SCALE'
            connect(n.inputs[0],color)
            connect(n.inputs['Scale'],scale)
            return n.outputs[0]

        def mul(x,y):return op('MULTIPLY',x,y)
        def add(x,y):return op('ADD',x,y)
        def power(x,y):return op('POWER',x,y)
        def less(x,y):return op('LESS_THAN',x,y)
        def more(x,y):return op('GREATER_THAN',x,y)
        def diff(x,y):return op('SUBTRACT',x,y)

        source = image_node(mat,base.image).outputs[0]
        grey = node('RGBToBW')
        connect(grey.inputs[0],source)
        lum=grey.outputs[0]
        uv=node('TexCoord').outputs['UV']
        split=node('SeparateXYZ')
        connect(split.inputs[0],uv)
        u=mul(split.outputs[0],1536)
        y=mul(diff(1,split.outputs[1]),1536)

        def noise(freq):
            n=node('TexNoise')
            n.inputs['Scale'].default_value=freq
            n.inputs['Detail'].default_value=3
            connect(n.inputs[0],uv)
            return n.outputs[0]

        def oval(center_x,center_y,rx,ry):
            dx=mul(diff(u,center_x),1/rx)
            dy=mul(diff(y,center_y),1/ry)
            return mul(3,op('MINIMUM',.333,op('MAXIMUM',0,diff(add(1.08,mul(.13,noise(59))),add(mul(dx,dx),mul(dy,dy))))))

        if part in ('skin','fisherman','teacher','reluctant','hitchhiker'):
            # Dark roots on the crown and lighter whiskers around the mouth.
            # Sparse broken pigment keeps the original pores and lip line.
            hair=mul(less(y,add(457,mul(.17,op('ABSOLUTE',diff(768,u),0)))),
                     diff(1,oval(765,493,312,317)))
            face=mix(source,dye((.32,.35,.37),power(lum,.60)),mul(.63,hair))
            whiskers=mul(oval(767,694,247,145),diff(1,oval(766,619,107,34)))
            whiskers=mul(whiskers,diff(1,oval(766,540,89,32)))
            beard=dye((.68,.71,.68),power(lum,.60))
            grain=mul(noise(471),add(.41,mul(.87,noise(93))))
            color=mix(face,beard,mul(1.13,mul(whiskers,grain)))
            if part=='skin':color=dye(color,1.10)
            if part=='fisherman':
                # Following the lip and jaw UVs keeps the bristles attached
                # as the jaw opens and closes, even in a three-quarter view.
                rim=mul(oval(765,712,301,189),diff(1,oval(765,625,93,29)))
                rim=mul(rim,diff(1,oval(765,518,99,58)))
                ruffle=node('VectorMath')
                ruffle.operation='MULTIPLY'
                connect(ruffle.inputs[0],uv)
                connect(ruffle.inputs[1],(530,107,1))
                hairs=node('TexNoise')
                hairs.inputs['Scale'].default_value=1
                connect(hairs.inputs[0],ruffle.outputs[0])
                hair_lum=mul(add(.31,mul(1.49,hairs.outputs[0])),power(lum,.62))
                color=mix(face,dye((.52,.535,.51),hair_lum),mul(rim,.92))
            elif reference:
                # Keep fine lines and nasolabial shadows in the same
                # homologous facial layout as the reference skin.
                worn=image_node(mat,reference).outputs[0]
                age={'teacher':.50,'reluctant':.41,'hitchhiker':.18}[part]
                skin_mask=oval(768,459,272,301)
                worn_mask=mul(age,mul(skin_mask,diff(1,oval(769,619,93,29))))
                color=mix(source,worn,worn_mask)
                eyes=add(oval(655,460,79,40),oval(881,460,79,40))
                color=dye(color,diff(1,mul(age,mul(.32,eyes))))
                if part=='teacher':
                    old=dye((.59,.53,.50),power(lum,.52))
                    color=mix(color,old,mul(hair,.65))
                else:
                    shadow=dye((.46,.442,.428),power(lum,.76))
                    color=mix(color,shadow,mul(mul(whiskers,grain),1 if part=='reluctant' else 1.38))
                    color=mix(color,worn,mul(hair,.22 if part=='reluctant' else .024))
        elif part=='coat':
            # A low-contrast worn cotton facing over the source wool normals.
            folds=add(.34,add(mul(.76,noise(13)),mul(.54,noise(456))))
            color=dye(palette[0],mul(folds,power(lum,.32)))
            rgb=node('SeparateColor')
            connect(rgb.inputs[0],source)
            red=less(rgb.outputs[1],mul(rgb.outputs[0],.43))
            knit=dye(palette[1],power(lum,.43))
            color=mix(color,knit,red)
        elif part=='shirt':
            color=dye(palette[1],power(lum,.43))
        elif part=='pants':
            color=dye(palette[2],power(lum,.56))
        elif part=='shoes':
            color=dye((.17,.096,.058),power(lum,.53))
        elif part=='hands':
            color=mix(source,dye(palette[1],power(lum,.47)),less(y,1324))
        else:
            color=dye(palette[0],power(lum,.60))
        emit=node('Emission')
        connect(emit.inputs[0],color)
        connect(tree.nodes.get('Material Output').inputs['Surface'],emit.outputs[0])
        tree.nodes.active=image_node(mat,canvas)
    if not parts:
        # Original 1536 px atlas coordinates in homecoming/sunday.py.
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
    bpy.ops.object.bake(type='EMIT',margin=10,margin_type='EXTEND')
    canvas.filepath_raw=str(path)
    canvas.file_format='JPEG'
    canvas.save(quality=92)
    base.image=canvas
    bpy.data.objects.remove(cloth,do_unlink=True)


def tinted(name, rough=.78, metal=0):
    mat=material(name,rough,metal)
    ink=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    ink.layer_name='Pigment'
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    mat.node_tree.links.new(ink.outputs[0],bsdf.inputs['Base Color'])
    return mat


def pigment(mesh,colors):
    attr=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    for d,c in zip(attr.data,colors):
        d.color=(*c,1)


def tint(color,amount):
    return tuple(c*amount for c in color)


def details(body, palette, person):
    # The extra canvas, corduroy and hair use a single skinned draw.
    base=body.data
    coords=[body.matrix_world@v.co for v in base.vertices]
    tree=BVHTree.FromPolygons(coords,[p.vertices[:] for p in base.polygons])
    points,colors,faces,weights=[],[],[],[]

    def vert(p,rgb,w):
        points.append(p)
        weights.append(w)
        colors.append(rgb)
        return len(points)-1

    def stitch(x,z,depth,col):
        p,_,i,_=tree.ray_cast((x,-.4,z),(0,1,0))
        if p is None: raise ValueError((person,'off seam',x,z))
        ids=base.polygons[i].vertices[:]
        blend=poly_3d_calc([coords[j] for j in ids],p)
        w={}
        for j,b in zip(ids,blend):
            for g in base.vertices[j].groups:
                w[g.group]=w.get(g.group,0)+g.weight*max(0,b)
        return vert(p+Vector((0,-depth,0)),col,w)

    def stitch_rows(rows):
        for r,s in zip(rows,rows[1:]):
            for a,b,c,d in zip(r,r[1:],s,s[1:]):
                faces.append((a,b,d,c))

    def button(x,z,r,depth,col):
        a=stitch(x,z,depth+.21*r,col)
        e=[stitch(x+r*cos(t*pi/5),z+r*sin(t*pi/5),depth,tint(col,.47))for t in range(10)]
        for i in range(10):
            faces.append((a,e[i-1],e[i]))

    brown=tint(palette[0],.46)
    knit=tint(palette[1],.315)
    cord=tint(brown,.365)
    brass=(.24,.16,.079)
    for side in (-1,1):
        # Folds around the raised back of the collar narrow where they
        # meet the shoulders. The alternating height casts small ribs.
        stitch_rows([[stitch(side*(a+(b-a)*t),z+dz*t,.011+(.0012 if i%2 else 0),
                             tint(cord,(.70 if i%2==0 else 1.4)*shade))
                      for i in range(29) for t in [i/28]]
                     for a,b,z,dz,shade in [
                      (.087,.089,1.407,.002,.54),(.081,.119,1.421,.010,.81),
                      (.053,.138,1.451,.010,1.13),(.046,.122,1.48,.015,1.08),
                      (.050,.098,1.509,.011,1),(.068,.092,1.534,.006,.91),
                      (.070,.071,1.55,.001,.65)]])
        # A curled zipper placket bordering an exposed charcoal jumper.
        stitch_rows([[stitch(side*(width-.006+i*.002),z,d,tint(brown,f))
                      for i,d,f in [(0,.006,.46),(2,.009,.94),(4,.011,1.33),(8,.004,.75)]]
                     for z,width in [(.962,.055),(1.03,.049),(1.13,.045),(1.20,.047),
                                     (1.28,.056),(1.35,.068),(1.434,.075),(1.473,.061),(1.497,.043)]])
        stitch_rows([[stitch(side*(width-.006)*t,z,.006+.0018*sin(t*16+z*10),tint(knit,f))
                      for t,f in [(0,.92),(.36,1.07),(.74,.87),(.91,1.25),(1,.58)]]
                     for z,width in [(.962,.055),(1.03,.049),(1.13,.045),(1.20,.047),
                                     (1.28,.056),(1.35,.068),(1.434,.075),(1.473,.061),(1.497,.043)]])
        if person not in ('photographer','fisherman'):continue
        # Gusseted upper patch pockets, shuttered flaps, faded edge tape.
        rows=[(1.209,.086,.139,.004,.36),(1.217,.075,.158,.009,.85),
              (1.242,.074,.166,.011,1.08),(1.278,.073,.165,.010,.82),
              (1.315,.072,.165,.009,.81),(1.32,.073,.164,.006,.58),
              (1.29,.072,.166,.014,.65),(1.293,.072,.166,.017,1.26),
              (1.317,.073,.165,.016,.93),(1.325,.073,.162,.006,1.13)]
        stitch_rows([[stitch(side*(a+(b-a)*t),z+.014*t+.005*abs(2*t-1),
                             d*factor,tint(brown,f*shade))
                      for t,shade,factor in [(0,.54,.57),(.06,1.24,.91),(.22,1,1),(.51,.93,1.08),(.88,1,1),(.95,1.24,.94),(1,.53,.6)]]
                     for z,a,b,d,f in rows])
        button(side*.118,1.308,.005,.019,brass)
    for i in range(4):
        button(-(.051+.003*i),1.01+i*.10,.006,.012,brass)
    hair_start=len(points)
    if person!='fisherman':
        # Lay curved locks along the actual head contour. The roots are
        # tucked under each temple and the ends meet at the nape.
        scalp=BVHTree.FromPolygons(coords,[p.vertices[:] for p in base.polygons if p.material_index==1])
        head={body.vertex_groups['Bip01 Head'].index:1}
        hair={'photographer':(.262,.259,.256),'teacher':(.139,.106,.076),
              'reluctant':(.066,.044,.031),'hitchhiker':(.036,.026,.022)}[person]
        for side in (-1,1):
            for j in range(26):
                a=j/25
                lock=[]
                for i in range(13):
                    t=i/12
                    theta=-.34-.41*a*a+(.13*sin(19*j))*(1-t)+t*(2.11+.35*a*a)
                    z=1.693+.084*a+.014*sin(t*pi*1.55)-.034*t*t+.003*sin(29*j+9*t)
                    if person=='photographer':
                        z+=.0031*sin(t*14+j*2.918)+.0037*sin(j*3.834+5*t)
                        theta+=.106*sin(.71*j+t*8)+.063*sin(j*2.1)
                    if person=='teacher':
                        theta-=.17*(1-t)
                        z+=.008*sin(14*t+2*a)-.018*(1-a)
                    elif person=='reluctant':
                        z+=.007*sin(15*t+8*j)
                        theta+=.13*sin(t*14+2*j)
                    elif person=='hitchhiker':
                        theta-=.23*(1-t)
                        z+=.006*sin(7*t+4*a)
                    normal=Vector((side*cos(theta),sin(theta),0))
                    middle=Vector((0,-.016,z))
                    point=scalp.ray_cast(middle+.18*normal,-normal)[0]
                    if point is None:continue
                    fullness=(sin(t*pi)**.65)*(.0084+.0028*cos(4*j+8*t))-.0012
                    if t>.76:fullness+=.004*sin((t-.76)*14)
                    if person=='photographer':fullness+=.0017*sin(j*1.06+t*17)+.0025*sin(t*8+.9*j)
                    if person=='teacher':fullness+=.007+.010*sin(t*11+a*5)
                    elif person=='reluctant':fullness+=.003+.004*sin(9*t+j)
                    elif person=='hitchhiker':fullness+=.004+.006*sin(t*8+6*a)
                    radius=.0046*(1.21+.35*sin(37*j))*(.38+.84*sin(t*pi))
                    strength=(.76+.09*sin(24*j)+.09*cos(t*8+j)+.12*t)
                    row=[]
                    for across,light in [(-1,.73),(-.36,1.08),(.24,1.25),(1,.81)]:
                        v=point+normal*(fullness+radius*(.23-.36*across*across))
                        v.z+=radius*across
                        row.append(vert(v,tint(hair,(.47+.53*light)*strength),head))
                    lock.append(row if side<0 else row[::-1])
                stitch_rows(lock)
    def group(key):return {body.vertex_groups['Bip01 '+key].index:1}

    def ring(rx,ry,z,dy,base,weight,sides=32,tilt=0):
        loop=[]
        for i in range(sides):
            a=2*pi*i/sides
            waviness=.003*sin(7*a+.68*z*100)+.002*sin(13*a)
            p=Vector((rx*cos(a),ry*sin(a)+dy,z+tilt*sin(a)+waviness))
            loop.append(vert(p,tint(base,.88+.14*cos(5*a)),weight))
        return loop+[loop[0]]

    if person in ('hitchhiker','teacher','reluctant'):
        # Arc over the actual brow. The part starts off-centre and
        # sweeps back, exposing different amounts of forehead per person.
        for j in range(24):
            lock=[]
            arc=.85+.043*j+.049*sin(j*17)
            if person=='teacher':arc-=.05
            if person=='reluctant':arc+=.115
            side=-1 if person=='teacher' else 1
            for i in range(13):
                t=i/12
                a=arc+.072*sin(7*t+j*4)+.069*cos(9*t+j*.22)
                theta=side*((1.8*t-.62)+.13*sin(t*4+j*.3))
                n=Vector((sin(theta),-cos(theta)*cos(a),cos(theta)*sin(a)))
                p=scalp.ray_cast(Vector((0,-.012,1.681))+.205*n,-n)[0]
                if p is None:continue
                radius=.0057*(.21+.93*sin(t*pi))
                vol=.015 if person=='hitchhiker' else .008 if person=='teacher' else .004
                h=vol*sin(t*pi)**.68+.003*cos(14*t+2*j)-.0018
                row=[]
                for k in (-1,-.25,.31,1):
                    v=p+n*(h-radius*k*k*.33)+Vector((0,sin(a),cos(a)))*k*radius
                    row.append(vert(v,tint(hair,.98+.23*sin(3*j+9*t)-.16*k*k),head))
                lock.append(row if side<0 else row[::-1])
            stitch_rows(lock)
    hair_end=len(points)
    if person=='teacher':
        wool=(.182,.136,.094)
        stitch_rows([ring(x,y,z-.017,-.008,tint(wool,c),group('Spine2'),32,tilt+.021)
                     for x,y,z,c,tilt in [
                      (.082,.098,1.465,.63,.04),(.117,.117,1.478,1.08,.036),
                      (.128,.135,1.501,.91,.024),(.119,.129,1.518,.67,.016),
                      (.125,.128,1.529,1.17,.01),(.116,.126,1.546,1,.003),
                      (.094,.116,1.557,1.27,-.004),(.065,.081,1.553,.54,-.008)]])
        for i in range(2):
            cloth=[]
            for j in range(15):
                t=j/14
                z=1.515-t*(.464+i*.079)
                x=(.045-.087*i)*(.67-.68*t)+.015*sin(7*t)
                cloth.append([stitch(x+k*.044,z+.012*k,.024+.013*i+.005*cos(k*11+2*t),tint(wool,.91+.28*cos(k*11+2*t)))
                              for k in [a/7 for a in range(-7,8)]])
            stitch_rows(cloth)
            for a in range(-6,7):
                k=a/7
                stitch_rows([[stitch(x+k*.044+d,z+.012*k-h,.026+.013*i,tint(wool,f))
                              for d,f in [(-.002,.8),(.002,1.12)]]
                              for h in (0,.018+.006*cos(a*9))])
    if person=='fisherman':
        # Gathered hood over a thick black knit, with a faded storm strip.
        stitch_rows([ring(x,y,z,d,tint(brown,c),group('Spine2'),34,tilt)
                     for x,y,d,z,c,tilt in [
                         (.116,.108,.01,1.458,.58,.034),(.161,.128,.011,1.48,.95,.047),
                         (.157,.131,.011,1.516,1.17,.061),(.148,.119,.012,1.525,.55,.052),
                         (.129,.112,.014,1.513,.48,.044),(.086,.098,.013,1.499,.4,.046)]])
        for s in (-1,1):
            # The boot lip is wider than the wrinkled rubber below it.
            rings=[]
            for z,r,c in [(.120,.059,.4),(.171,.068,.76),(.213,.075,.85),
                          (.242,.074,.57),(.27,.078,.77),(.341,.081,.93),
                          (.368,.083,.52),(.374,.086,1.17),(.387,.087,.86),
                          (.391,.080,.68)]:
                loop=[]
                for j in range(23):
                    a=2*pi*j/22
                    pt=Vector((s*.114+r*cos(a),-.003+r*sin(a),z+.002*sin(4*a)))
                    loop.append(vert(pt,tint((.048,.047,.036),c),group(('L' if s>0 else 'R')+' Calf')))
                rings.append(loop)
            stitch_rows(rings)
    if person in ('hitchhiker','reluctant'):
        # The ribbing finishes at the waistband on the blouson and
        # continues up to the neck of the charcoal crewneck.
        if person=='reluctant':
            stitch_rows([ring(.081,.088,z,-.018,tint(knit,.74+.40*(i%2)),group('Spine2'),42,.011)
                         for i,z in enumerate([1.499,1.507,1.511,1.517,1.52,1.528,1.532,1.536])])
        else:
            stitch_rows([ring(.218,.149,.908+i*.011,.004,tint(brown,.51+.28*(i%2)),group('Pelvis'),42)
                         for i in range(6)])
            for i in range(19):
                z=1.012+i*.019
                button(.051+.015*(z-1.01),z,.0028,.012,brass)
    mesh=bpy.data.meshes.new('Tailoring')
    inv=body.matrix_world.inverted()
    mesh.from_pydata([inv@v for v in points],[],faces)
    cloth=body.copy()
    cloth.data=mesh
    cloth.name='Details'
    bpy.context.collection.objects.link(cloth)
    for group in body.vertex_groups:
        cloth.vertex_groups.new(name=group.name)
    for k,w in enumerate(weights):
        for index,strength in w.items():
            if strength>.0001:
                cloth.vertex_groups[index].add([k],strength,'REPLACE')
    pigment(mesh,colors)
    mesh.materials.append(tinted('Cord and brushed wool'))
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.reverse_faces(bm,faces=[f for f in bm.faces if f.normal.y>.08 and f.calc_center_median().z<160])
    bm.to_mesh(mesh)
    bm.free()
    for f in mesh.polygons:
        f.use_smooth=True
    mesh.update()
    if hair_end>hair_start:
        # Treat the hair as a single soft mass under overcast light.
        # Independent card normals would leave bands of black at the part.
        normals=[v.normal.copy() for v in mesh.vertices]
        for i in range(hair_start,hair_end):
            radial=(points[i]-Vector((0,-.018,1.684))).normalized()
            n=normals[i]
            if n.dot(radial)<0:n.negate()
            normals[i]=n.lerp(radial,.82).normalized()
        mesh.normals_split_custom_set_from_vertices(normals)
        mesh.update()
