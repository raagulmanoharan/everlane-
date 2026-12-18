"""Bake Rocketbox movement into points and angles for the sedan rig.
blender -b -t 2 -P tools/homecoming/performance.py -- SOURCE_DIR OUTPUT_JSON
Download the four files from motion-sources.json as <key>.fbx first.
"""
import bpy, hashlib, json, sys, math
from pathlib import Path
from mathutils import Vector

folder, dest = map(Path, sys.argv[sys.argv.index('--')+1:])
sources = json.loads(Path(__file__).with_name('motion-sources.json').read_text())
out = {}
for name, spec in sources.items():
    source = folder / (name+'.fbx')
    assert hashlib.sha256(source.read_bytes()).hexdigest() == spec['sha256']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(source))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    scene = bpy.context.scene
    assert scene.render.fps == 30
    hold = name.startswith('idle')
    seat = name.startswith('sit')
    stride = name.startswith('walk')
    frames = int(arm.animation_data.action.frame_range[1])
    count = 110 if hold else frames
    step = 2 if (seat or hold) else 1
    def xyz(key):
        v = (arm.matrix_world @ arm.pose.bones['Bip01 '+key].matrix).translation
        return Vector((-v.x, v.z, v.y))
    def yaw(a,b):
        d = xyz(a)-xyz(b)
        return math.atan2(-d.z,d.x)
    rows=[]
    for i in range(0,count,step):
        scene.frame_set(1+i)
        root = xyz('Pelvis')
        spine = xyz('Neck')-root
        eye = (xyz('REye')+xyz('LEye'))*.5-xyz('Head')
        # Millimetres and milliradians. Torso tilt and shoulder turn precede
        # the eyes. All limb markers are relative to the travelled pelvis.
        row = [math.atan2(spine.z,spine.y), -math.atan2(spine.x,spine.y),
               yaw('R UpperArm','L UpperArm'), yaw('REye','LEye'),
               math.asin(eye.normalized().y)-.818]
        if not seat:
            row += list(root)
            for side in ('L ','R '):
                hand = xyz(side+'Hand')
                row += list(hand-root)+list(xyz(side+'Forearm')-root)
                if stride:
                    foot = xyz(side+'Foot')
                    toe = xyz(side+'Toe0')-foot
                    row += [foot.x-root.x,foot.y,math.atan2(toe.y,-toe.z)+.621]
                else:
                    row += list((xyz(side+'Finger2')-hand).normalized())
        rows.append([round(x*1000) for x in row])
    out[name]={'fps':30//step,'frames':rows}
    print('Baked',name,len(rows))
dest.write_text(json.dumps(out,separators=(',',':'))+'\n')
