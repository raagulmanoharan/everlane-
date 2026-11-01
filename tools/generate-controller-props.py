"""Original controller props. Blender 4.3+, CPU-only, deterministic, no downloads.

blender -b -t 4 --python tools/generate-controller-props.py
Models/textures: assets/source/phone-controller; renders: artifacts/phone-controller-art.
The phone uses compressed renders, never a live Blender/Three.js scene.
"""
import bpy, math, json, pathlib, hashlib
import numpy as np
from mathutils import Vector

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/source/phone-controller'
RENDER = ROOT / 'artifacts/phone-controller-art'
SOURCE.mkdir(parents=True, exist_ok=True)
RENDER.mkdir(parents=True, exist_ok=True)
(RENDER / 'textures').mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 96
scene.cycles.use_denoising = False
scene.cycles.seed = 413
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = .35
scene.world.color = (.19, .21, .20)

def image(name, values, color=False):
    n = values.shape[0]
    im = bpy.data.images.new(name, width=n, height=n, alpha=True)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    im.pixels.foreach_set(values.astype(np.float32).ravel())
    im.filepath_raw = str(RENDER / 'textures' / (name + '.png'))
    im.file_format = 'PNG'
    im.save()
    return im

def material(name, base, metallic=0, rough=.8, seed=1):
    rng = np.random.default_rng(seed)
    n = 256
    # Periodic multi-scale grain; seams agree when repeated on adjacent faces.
    yy, xx = np.mgrid[:n, :n] / n
    broad = np.zeros((n,n))
    for i in range(12):
        k, l = rng.integers(1, 14, 2)
        broad += np.sin(2*math.pi*(xx*k+yy*l)+rng.random()*6.28) / 12
    grain = rng.random((n,n))
    pits = (grain < .032).astype(float)
    scratches = np.zeros((n,n))
    for i in range(85):
        x, y = rng.integers(0,n,2)
        length = int(rng.integers(3,30))
        for t in range(length):
            scratches[(y+t//5)%n,(x+t)%n] = rng.uniform(.15,.65)
    tone = .9 + broad*.65 + (grain-.5)*.5 - pits*.3
    rgba = np.ones((n,n,4)); rgba[:,:,:3] = np.clip(np.array(base)[None,None,:]*tone[:,:,None]+scratches[:,:,None]*.16,0,1)
    albedo = image(name+'-color',rgba,True)
    height = broad*.1+(grain-.5)*.025-pits*.05+scratches*.025
    dy, dx = np.gradient(height)
    normals = np.stack((-dx*5,-dy*5,np.ones_like(dx)),axis=-1)
    normals /= np.linalg.norm(normals,axis=-1,keepdims=True)
    rgba[:,:,:3] = normals*.5+.5
    normal = image(name+'-normal',rgba)
    rgba[:,:,:3] = np.clip(rough + broad[:,:,None]*.12-scratches[:,:,None]*.12,.35,1)
    roughness = image(name+'-roughness',rgba)
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*base,1)
    bsdf.inputs['Metallic'].default_value = metallic
    for texture, target in [(albedo,'Base Color'),(roughness,'Roughness')]:
        node = nodes.new('ShaderNodeTexImage'); node.image=texture
        links.new(node.outputs['Color'],bsdf.inputs[target])
    node = nodes.new('ShaderNodeTexImage'); node.image=normal
    bump = nodes.new('ShaderNodeNormalMap'); bump.inputs['Strength'].default_value=.35
    links.new(node.outputs['Color'],bump.inputs['Color']);links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    return mat

rubber = material('rubber',(.115,.125,.112),rough=.86,seed=10)
metal = material('pewter',(.31,.30,.255),metallic=.65,rough=.66,seed=20)
edge = material('rubbed-rubber',(.18,.18,.155),rough=.72,seed=30)
horn_mat = material('olive-horn',(.17,.18,.135),rough=.74,seed=40)
dirt = bpy.data.materials.new('settled-dust');dirt.diffuse_color=(.14,.11,.065,1)
objects=[]

def finish(obj, name, mat):
    obj.name=name;obj.data.materials.append(mat);objects.append(obj)
    for p in obj.data.polygons:p.use_smooth=True
    return obj

def box(name, size, loc, mat, radius=.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj=bpy.context.object;obj.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=obj.modifiers.new('Soft used edges','BEVEL');mod.width=radius;mod.segments=4
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(obj,name,mat)

def cylinder(name, radius, depth, z, mat, bevel=.018):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=radius,depth=depth,location=(0,0,z))
    obj=bpy.context.object
    mod=obj.modifiers.new('Rounded rim','BEVEL');mod.width=bevel;mod.segments=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(obj,name,mat)

def screw(x,y,z):
    obj=cylinder('Slotted fastener',.035,.018,z,metal,.007);obj.location.x=x;obj.location.y=y
    slot=box('Screw slot',(.047,.008,.005),(x,y,z+.01),rubber,.002);slot.rotation_euler.z=.3

def pedal(kind):
    w,h=(2.20,1.55) if kind=='brake' else (.90,2.12)
    box('Oxidized backing plate',(w+.12,h+.12,.075),(0,0,.045),metal,.06)
    box('Rubbed perimeter',(w,h,.115),(0,0,.12),edge,.065)
    box('Rubber face',(w-.065,h-.065,.11),(0,0,.17),rubber,.06)
    box('Recessed label plaque',(.97 if kind=='brake' else .74,.34,.028),(0,0,.255),rubber,.018)
    if kind=='brake':
        for y in [-.59,-.42,-.25,.25,.42,.59]:
            box('Horizontal tread',(w-.17,.10,.065),(0,y,.25),edge,.028)
        for x in [-.81,.81]:
            box('Split centre tread',(.44,.10,.065),(x,0,.25),edge,.028)
    else:
        for x in [-.30,-.15,0,.15,.30]:
            for y in [-.60,.60]:
                box('Vertical tread',(.075,.72,.065),(x,y,.25),edge,.025)
    for x in [-w*.46,w*.46]:
        for y in [-h*.46,h*.46]:screw(x,y,.09)
    # Small chips and specks sit in selected grooves, not across the clean label.
    rng=np.random.default_rng(41 if kind=='brake' else 42)
    for i in range(55):
        x,y=rng.uniform(-w*.44,w*.44),rng.uniform(-h*.43,h*.43)
        if abs(y)<.20:continue
        box('Groove wear',tuple(rng.uniform(.003,.012,2)) + (.002,), (x,y,.229),metal if i%5==0 else dirt,.001)

def horn():
    cylinder('Horn socket',.67,.10,.06,rubber)
    cylinder('Oxidized horn bezel',.63,.11,.13,metal,.025)
    cylinder('Inner shadow groove',.56,.08,.20,rubber)
    cylinder('Rounded horn push',.535,.16,.245,horn_mat,.065)
    # A narrow witness ring catches soft light, without glossy chrome.
    bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=8,location=(0,0,.20),major_radius=.596,minor_radius=.012)
    finish(bpy.context.object,'Bezel edge',edge)

def area(name, loc, energy, size, color):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=color
    obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);obj.location=loc
    obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()

area('Overcast window',(-3,4,6),650,4.5,(.91,.95,1))
area('Muted cabin bounce',(3,-1,4),130,5,(.91,.88,.73))
cam_data=bpy.data.cameras.new('Controller orthographic camera')
cam=bpy.data.objects.new('Controller orthographic camera',cam_data);scene.collection.objects.link(cam);scene.camera=cam
cam.location=(0,-.68,8);cam.rotation_euler=(Vector((0,0,.1))-cam.location).to_track_quat('-Z','Y').to_euler();cam_data.type='ORTHO'
manifest={'generator':'tools/generate-controller-props.py','blender':bpy.app.version_string,'seed':413,'source':'Original authored meshes and procedural textures; no external model or texture inputs.','assets':[]}
for kind, resolution, scale in [('brake',(768,576),2.65),('drive',(360,768),2.50),('horn',(512,512),1.57)]:
    for obj in objects:bpy.data.objects.remove(obj,do_unlink=True)
    objects=[]
    if kind=='horn':horn()
    else:pedal(kind)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    model=SOURCE / (kind+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(model),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_yup=True)
    tris=sum(len(p.vertices)-2 for obj in objects for p in obj.data.polygons)
    manifest['assets'].append({'name':kind,'model':model.name,'triangles':tris,'sha256':hashlib.sha256(model.read_bytes()).hexdigest(),'render':kind+'.png','resolution':resolution})
    scene.render.resolution_x,scene.render.resolution_y=resolution
    scene.render.resolution_percentage=100;cam_data.ortho_scale=scale
    scene.render.filepath=str(RENDER / (kind+'.png'))
    bpy.ops.render.render(write_still=True)
(SOURCE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps(manifest,indent=2))
