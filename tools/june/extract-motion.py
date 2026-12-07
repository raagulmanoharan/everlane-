"""Sample pinned MIT Rocketbox motion in world space for deterministic retargeting."""
import bpy,json,hashlib,sys
from pathlib import Path
stage=Path(sys.argv[sys.argv.index('--')+1]);receipt=json.loads((stage/'animation-receipt.json').read_text())
specs={'idle':('f_umbrella_idle_01.max.fbx',0,18),'listen':('f_umbrella_listen_01.max.fbx',0,6),'walk':('f_walk_slow_01.max.fbx',0,None),'sit':('f_sit_chair_idle_neutral_01.max.fbx',0,12)}
specs.update({'enter_left':('f_sit_down_chair_left.max.fbx',0,None),'enter_right':('f_sit_down_chair_right.max.fbx',0,None),'stand_left':('f_sit_stand_up_chair_left.max.fbx',0,None),'door':('f_try_door_outwards.max.fbx',0,None),'crouch':('f_crouch_in.max.fbx',0,None),'walk_start':('f_walk_start.max.fbx',0,None),'walk_stop':('f_walk_stop.max.fbx',0,None)})
out={}
for name,(file,start,duration) in specs.items():
 f=next(f for f in receipt['files'] if f['path']==file);data=(stage/'animations'/file).read_bytes();assert hashlib.sha256(data).hexdigest()==f['sha256']
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=str(stage/'animations'/file));arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');s=bpy.context.scene
 action=arm.animation_data.action;end=int(action.frame_range[1]);fps=s.render.fps;frames=min(end-1,int(duration*fps)) if duration else end-1
 rows=[]
 for tick in range(round(frames/fps*24)+1):
  frame=min(end,1+tick*fps/24);s.frame_set(int(frame),subframe=frame-int(frame));rows.append({n:[list(r) for r in arm.matrix_world@b.matrix] for n,b in arm.pose.bones.items() if 'Nub' not in n})
 out[name]={'duration':frames/fps,'fps':24,'frames':rows};print('MOTION',name,end,fps,len(rows),flush=True)
(stage/'motion.json').write_text(json.dumps(out,separators=(',',':')))
