"""blender -b -t 3 --python-exit-code 1 -P tools/world/rainshadow/basalt.py"""
import bpy, math, gzip, random
from pathlib import Path
from mathutils import Vector, noise

bpy.ops.wm.read_factory_settings(use_empty=True)
project=Path.cwd()
out=project/'artifacts/rainshadow/basalt'
out.mkdir(parents=True,exist_ok=True)
rng=random.Random(108)
vertices,faces,colours=[],[],[]
def block(x,y,h,w,d,n,layers,tilt):
    start=len(vertices)
    phase=rng.uniform(0,6.28)
    ridge=rng.uniform(-.18,.22)
    for row in range(layers):
        u=row/(layers-1)
        for i in range(n):
            a=i*math.tau/n
            cs,sn=math.cos(a),math.sin(a)
            cx=math.copysign(abs(cs)**.69,cs)
            cy=math.copysign(abs(sn)**.69,sn)
            seam=math.sin(phase+u*39+cx*1.6)
            # Slabs lean together along a common bedding plane. Erode
            # horizontal margins and cut a notch at the water line.
            flake=noise.fractal(Vector((cx*1.77+phase,cy*1.8,u*4)),.9,2,4)
            split=noise.noise(Vector((cx*5+phase,cy*5,u*.6)))
            rough=1+flake*.18+split*.16+seam*.032
            radius=(1-.32*u-.19*u**5+.33*math.exp(-u*10))*rough
            radius*=1-.19*math.exp(-((u*h-4)/1.8)**2)
            if row==layers-1:radius*=.52
            px=x+w*cx*radius+tilt*u*h
            py=y+d*cy*radius+ridge*h*u
            pz=-3+u*h*(1+cx*.105+cy*.061+.055*flake)+.04*h*flake
            vertices.append((px,py,pz))
            wet=max(.3,min(1,.25+pz*.086))
            value=wet*max(.16,.69+split*.2+flake*.15+.063*seam)
            moss=max(0,min(1,(u-.73+flake*.23)*4))
            colours.append((value*(.89-.08*moss),value*(.88+.1*moss),value*(.86-.36*moss),1))
            if row:
                k=start+row*n+i
                q=start+row*n+(i+1)%n
                faces.append((k-n,q-n,q,k))
    top=len(vertices)-n
    faces.append(tuple(range(top,top+n)))
    faces.append(tuple(reversed(range(start,start+n))))
# This mesh is a single reusable stack group in metres. The base extends
# through the swell and the sea floor so no float line shows at low water.
for x,y,h,w,d,lean in [(-8,0,58,13,13,.15),(3,-4,46,10,9,.13),
  (-17,-6,34,10,13,.18),(-22,9,20,9,6,.13),(9,7,35,7,10,.06),
  (16,8,26,8,7,.1),(18,-5,16,8,7,.12),(36,18,28,8,8,.22),
  (46,20,17,6,5,.1),(-51,-17,14,8,7,.08)]:
    block(x,y,h,w,d,20,21,lean)
for i in range(39):
    a=rng.uniform(0,math.tau)
    r=rng.uniform(16,52)
    w=rng.uniform(2,9)
    block(math.cos(a)*r,math.sin(a)*r*.6,w*rng.uniform(.8,1.8),w,w*.8,9,6,.1)
mesh=bpy.data.meshes.new('Intertidal basalt')
mesh.from_pydata(vertices,[],faces)
mesh.update()
obj=bpy.data.objects.new('Windward stacks',mesh)
bpy.context.collection.objects.link(obj)
obj.select_set(True)
bpy.context.view_layer.objects.active=obj
attr=mesh.color_attributes.new(name='Bedrock',type='BYTE_COLOR',domain='POINT')
for item,c in zip(attr.data,colours):item.color=c
mesh.update()
uv=mesh.uv_layers.new(name='Face projection')
for face in mesh.polygons:
    face.use_smooth=True
    axis=max(range(3),key=lambda i: abs(face.normal[i]))
    for i in face.loop_indices:
        v=mesh.vertices[mesh.loops[i].vertex_index].co
        uv.data[i].uv=(v[(axis+1)%3]/9.5,v[(axis+2)%3]/9.5)
material=bpy.data.materials.new('Salt, manganese and lichen')
material.use_nodes=True
nodes=material.node_tree.nodes
shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.78
tone=nodes.new('ShaderNodeVertexColor')
tone.layer_name='Bedrock'
material.node_tree.links.new(tone.outputs['Color'],shader.inputs['Base Color'])
mesh.materials.append(material)
# Colours are exported as glTF vertex attributes, applied once by Three.
dest=out/'stacks.glb'
bpy.ops.export_scene.gltf(filepath=str(dest),use_selection=True,export_format='GLB',export_vertex_color='ACTIVE',export_normals=True,export_animations=False)
(project/'public/assets/headlands/stacks.glb.gz').write_bytes(gzip.compress(dest.read_bytes(),compresslevel=9,mtime=0))
# The WebGPU runtime binds this existing CC0 texture to the exported UVs.
tex=nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(str(project/'public/assets/rock-face.jpg'))
tex.image.pack()
mix=nodes.new('ShaderNodeMixRGB')
mix.blend_type='MULTIPLY'
mix.inputs[0].default_value=1
material.node_tree.links.new(tex.outputs[0],mix.inputs[1])
material.node_tree.links.new(tone.outputs[0],mix.inputs[2])
material.node_tree.links.new(mix.outputs[0],shader.inputs['Base Color'])
bump=nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value=.53
bump.inputs['Distance'].default_value=.35
material.node_tree.links.new(tex.outputs[0],bump.inputs['Height'])
material.node_tree.links.new(bump.outputs[0],shader.inputs['Normal'])
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.cycles.use_denoising=True
scene.render.resolution_x=840
scene.render.resolution_y=510
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Overcast')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.46,.55,.62,1)
bpy.ops.object.light_add(type='AREA',location=(-52,-42,82))
bpy.context.object.data.energy=94000
bpy.context.object.data.size=76
bpy.ops.mesh.primitive_plane_add(size=450)
water=bpy.data.materials.new('Tidal datum')
water.diffuse_color=(.06,.1,.11,1)
water.roughness=.39
bpy.context.object.data.materials.append(water)
bpy.ops.object.camera_add(location=(46,-139,40))
scene.camera=bpy.context.object
scene.camera.data.lens=39
scene.camera.rotation_euler=(Vector((0,0,26))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(out/'cycles.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Windward.blend'))
bpy.ops.render.render(write_still=True)
