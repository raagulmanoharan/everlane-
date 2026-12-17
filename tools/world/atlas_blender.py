"""Compose and light the entire county at once. Blender 4.3 Cycles.
blender -b -t 4 -P tools/world/atlas_blender.py -- county 2 5 [save]
"""
import bpy, math, sys, json
import numpy as np
from pathlib import Path
from mathutils import Vector

directory=Path('artifacts/map/terrain').absolute()
args=sys.argv[sys.argv.index('--')+1:]
name=args[0]
res=float(args[1])
samples=int(args[2])
config=json.loads((directory/(name+'-scene.json')).read_text())
W,H,tilt,shear=[config[k] for k in ('w','h','tilt','shear')]
angle=config.get('angle',0)
sn,cs=math.sin(angle),math.cos(angle)
extent=abs(sn)+abs(cs)
rng=np.random.default_rng(904)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene

def material(name,c):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*c,1)
    shader.inputs['Roughness'].default_value=.89
    shader.inputs['Specular IOR Level'].default_value=.12
    return m

def surface(name,verts,faces,materials,indices=None):
    verts=np.asarray(verts,dtype='f').reshape(-1,3)
    faces=np.asarray(faces,dtype=np.int32)
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set('co',verts.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index',faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,faces.shape[1],dtype=np.int32))
    mesh.update()
    for mat in materials:
        mesh.materials.append(mat)
    if indices is not None:
        mesh.polygons.foreach_set('material_index',np.array(indices,dtype=np.int32).ravel())
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    return obj

def relief(v):
    # All textures address the surveyed coordinates prior to the oblique cut.
    rows,cols,_=v.shape
    k=np.arange(rows*cols,dtype=np.int32).reshape(rows,cols)[:-1,:-1].ravel()
    faces=np.stack([k,k+cols,k+cols+1,k+1],axis=1)
    mat=material('Moss, scree and etched ink',(.11,.13,.1))
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    img=nodes.new('ShaderNodeTexImage')
    img.image=bpy.data.images.load(str(directory/(name+'-paint.png')))
    img.extension='EXTEND'
    shader=nodes.get('Principled BSDF')
    links.new(img.outputs['Color'],shader.inputs['Base Color'])
    # A little sky return keeps engraved contours visible inside the cuts.
    links.new(img.outputs['Color'],shader.inputs['Emission Color'])
    shader.inputs['Emission Strength'].default_value=.10
    shader.inputs['Specular IOR Level'].default_value=.045
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.44
    bump.inputs['Distance'].default_value=2.1
    links.new(img.outputs['Color'],bump.inputs['Height'])
    links.new(bump.outputs[0],shader.inputs['Normal'])
    obj=surface('Mere County • surveyed topography',v,faces,[mat])
    mesh=obj.data
    uv=mesh.uv_layers.new(name='Survey')
    uv.data.foreach_set('uv',np.column_stack([(faces.ravel()%cols)/(cols-1),1-(faces.ravel()//cols)/(rows-1)]).astype('f').ravel())
    if name in ('county','meridian'):
        # Orthographic projection of the art-directed scree and canopy onto
        # the physical relief. Freeze UVs on the mesh, so the material stays
        # registered in the editable file even if the camera is moved.
        xyz=v.reshape(-1,3)
        u,vv=xyz[:,0],xyz[:,1]+xyz[:,2]*shear
        if name=='county':
            st=np.column_stack([u/W+.5,vv/H+.5])
            weight=np.full(len(st),.944,dtype='f')
        else:
            # Registered to the 530 by 390 cell close camera. Keep the
            # measured forest, road cuttings and cloud detail off the edges.
            st=np.column_stack([(u+45)/530+.5,(vv+45)/390+.5])
            edge=np.clip((.5-np.abs(st-.5).max(axis=1))/.064,0,1)
            weight=.977*edge*edge*(3-2*edge)
        mask=mesh.attributes.new('Engraving','FLOAT','POINT')
        mask.data.foreach_set('value',weight.astype('f'))
        projected=mesh.uv_layers.new(name='Rock and canopy')
        projected.data.foreach_set('uv',st[faces.reshape(-1)].astype('f').ravel())
        mesh.uv_layers['Survey'].active_render=True
        tile=nodes.new('ShaderNodeTexImage')
        tile.image=bpy.data.images.load(str((Path('tools/world/relief')/(name.title()+'.png')).resolve()))
        tile.extension='EXTEND'
        uvnode=nodes.new('ShaderNodeUVMap')
        uvnode.uv_map=projected.name
        links.new(uvnode.outputs['UV'],tile.inputs['Vector'])
        # Illuminate the painted fine detail evenly. The underlying shader
        # contributes the occlusion, survey colour and directional shading.
        mask_node=nodes.new('ShaderNodeAttribute')
        mask_node.attribute_name='Engraving'
        ink=nodes.new('ShaderNodeEmission')
        links.new(tile.outputs['Color'],ink.inputs['Color'])
        blend=nodes.new('ShaderNodeMixShader')
        links.new(mask_node.outputs['Fac'],blend.inputs[0])
        links.new(shader.outputs[0],blend.inputs[1])
        links.new(ink.outputs[0],blend.inputs[2])
        output=nodes.get('Material Output')
        links.new(blend.outputs[0],output.inputs['Surface'])
        # Do not sample the map's printed ink as millions of light sources.
        mat.cycles.emission_sampling='NONE'
        for node,x,y in [(uvnode,-780,400),(tile,-570,450),(img,-570,-10),(bump,-180,-300),
                         (mask_node,60,530),(ink,-210,420),(blend,310,280),(shader,0,140),(output,580,180)]:
            node.location=(x,y)
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))

def forest(roots,title,scale=1):
    # Group individual crowns in one mesh. Two irregular, overlapping whorls
    # keep the silhouettes broken at the treeline. A mix of ages and species.
    count=len(roots)
    if not count:
        return
    mats=[material('Forest %d'%i,v) for i,v in enumerate([
        (.024,.034,.014),(.044,.055,.028),(.051,.064,.029),(.025,.048,.028),(.065,.071,.032)])]
    heights=scale*rng.uniform(1.6,6.4,(count,1))
    base=rng.uniform(0,6.28,(count,1))
    angle=base+np.arange(5)*math.tau/5
    width=heights*rng.uniform(.19,.39,(count,1))
    verts,faces=[],[]
    for i in range(2):
        a=angle+i
        r=width*rng.uniform(.69,1.19,(count,5))*(1-.26*i)
        x,y=r*np.sin(a),r*np.cos(a)
        v=np.stack([x,y,heights*(i*.48+rng.uniform(-.21,.06,(count,5)))],axis=-1)
        tip=np.zeros((count,1,3))
        tip[:,:,2]=heights*(.66+i*.34)
        verts.append(np.concatenate([v,tip],axis=1))
        faces.extend([[i*6+k,i*6+(k+1)%5,i*6+5] for k in range(5)])
    v=np.concatenate(verts,axis=1)+roots[:,None,:]
    f=np.array(faces)[None,:,:]+(np.arange(count)*12)[:,None,None]
    surface(title,v,f.reshape(-1,3),mats,np.repeat(rng.integers(len(mats),size=count),10))

def towns(lots):
    if not len(lots):
        return
    mats=[material('Slate %d'%i,c) for i,c in enumerate([
        (.10,.099,.077),(.17,.156,.125),(.088,.096,.09),(.219,.199,.165)])]
    x,y,z,w,d,h,a=lots.T
    count=len(lots)
    c,s=np.cos(a),np.sin(a)
    # Small streets get a restrained width exaggeration at county scale.
    multiple=1.5 if name=='county' else 1
    vs=[]
    for i in range(8):
        u=w*multiple*(.5 if i%4 in [1,2] else -.5)
        v=d*multiple*(.5 if i%4 in [2,3] else -.5)
        vs.append(np.stack([x+u*c-v*s,y+v*c+u*s,z+(np.minimum(4,h*multiple)+.6 if i>=4 else -1.2)],axis=1))
    f=np.array([[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]])
    faces=f[None,:,:]+8*np.arange(count)[:,None,None]
    surface('Towns • lot survey',np.stack(vs,axis=1),faces.reshape(-1,4),mats,np.repeat(rng.integers(len(mats),size=count),5))

def landmark(label,u,v,z,diameter):
    X,Y=u-W*.5,H*.5-v
    p=Vector((X*cs+Y*sn,Y*cs-X*sn-(0 if name=='county' else z*shear),z))
    if label in ('north_observatory','keeper_pier'):
        # The packed originals retain their copper cladding and glazing.
        with bpy.data.libraries.load(str(Path('tools/headlands/Headlands.blend').absolute())) as (_,out):
            out.objects=[label]
        ob=out.objects[0]
        scene.collection.objects.link(ob)
        ob.hide_render=False
        ob.location=Vector((0,0,0))
        ob.rotation_euler.z=math.radians(152)
        bpy.context.view_layer.update()
        bounds=[ob.matrix_world@Vector(c) for c in ob.bound_box]
        ctr=sum(bounds,Vector())/8
        ctr.z=0
        factor=diameter/max(ob.dimensions)
        ob.scale*=factor
        ob.location=p-ctr*factor
        return
    if label=='hollow_grove':
        data=json.loads((directory/'trees.json').read_text())
        points=np.array([[t['x']*.27,-t['z']*.27,0] for t in data if math.hypot(t['x'],t['z'])<76])
        forest(points+np.array(p),'Old growth • specimen trees',2.4)
        return
    # The other campuses are exported from the game's real mesh batches.
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(directory/(label+'.glb')))
    objects=set(bpy.data.objects)-before
    root=bpy.data.objects.new(label,None)
    scene.collection.objects.link(root)
    # Thousands of linked headstones in Sad Hill share just a few meshes.
    # Grade each material once, even when other objects instance that mesh.
    coloured=set()
    for ob in objects:
        if not ob.parent:
            ob.parent=root
        if ob.type=='MESH':
            for m in ob.data.materials:
                if not m or not m.use_nodes or m in coloured:
                    continue
                coloured.add(m)
                shader=m.node_tree.nodes.get('Principled BSDF')
                if shader:
                    color=shader.inputs['Base Color'].default_value
                    if label=='sad_hill':
                        color[:]=(.27,.25,.21,1)
                    elif ob.dimensions.z<.6 and max(ob.dimensions) > 20:
                        color[:]=(.084,.077,.058,1)
                    elif color[0]>.65 and color[1]<.18:
                        color[:]=(.17,.115,.064,1)
                    else:
                        color[0]*=.84
                        color[1]*=.73
                        color[2]*=.62
    root.location=p
    factor=diameter/(263 if label=='sad_hill' else 189)
    root.scale=(factor,factor,factor*(1.75 if name=='county' else 1))
    root.rotation_euler.z=math.radians(160)

for args_pad in config['pads']:
    landmark(*args_pad)
if 'landmarks' not in args:
    grid=np.load(directory/(name+'-relief.npz'))
    relief(grid['vertices'])
    forest(grid['trees'],'Wet forest',.31 if name=='county' else .32 if name=='meridian' else 1)
    towns(grid['lots'][::3] if name=='county' else grid['lots'])

scene.render.engine='CYCLES'
scene.cycles.samples=samples
scene.cycles.use_denoising=False
scene.cycles.max_bounces=1
scene.cycles.use_adaptive_sampling=True
scene.cycles.filter_width=1.02
scene.render.resolution_percentage=100
scene.render.resolution_x=round(W*res*extent)
scene.render.resolution_y=round(H*tilt*res*extent)
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new('Cool overcast')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes['Background']
bg.inputs[0].default_value=(.60,.69,.82,1)
bg.inputs[1].default_value=.58
scene.render.film_transparent=False
bpy.ops.object.light_add(type='SUN',location=(-100,28,74))
sun=bpy.context.object
sun.data.energy=3.9
sun.data.angle=.124
sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.color=(1,.9,.74)
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.location=(0,-2600*math.sqrt(1-tilt**2),2600*tilt)
cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.clip_end=10000
cam.data.ortho_scale=W*extent
scene.render.filepath=str(directory/(name+'-unified.png'))
if 'landmarks' in args:
    # Hold out the terrain and draw the same 12 lit models over the thin
    # road ink. A road behind a dome must never be drawn across its roof.
    scene.render.film_transparent=True
    scene.render.image_settings.color_mode='RGBA'
    if name=='county':
        scene.render.filepath=str(directory/'landmarks.png')
    else:
        cam.data.ortho_scale/=4
        scene.render.resolution_x=round(scene.render.resolution_x/4)
        scene.render.resolution_y=round(scene.render.resolution_y/4)
        scene.render.filepath=str(directory/(name+'-roof.png'))
if 'save' in args:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(directory/(name+'-relief.blend')),compress=True)
bpy.ops.render.render(write_still=True)
