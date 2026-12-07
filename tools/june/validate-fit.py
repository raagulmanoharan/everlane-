"""Blender contact-envelope check for the exact authored rear-seat clip.
blender -b -t 1 --python tools/june/validate-fit.py -- INPUT.blend REPORT.json
Conservative passenger roof/sill envelopes, not a substitute for motion review.
"""
import bpy,json,sys,math
from mathutils import Vector
from pathlib import Path
blend,report=map(Path,sys.argv[sys.argv.index('--')+1:]);bpy.ops.wm.open_mainfile(filepath=str(blend))
arm=bpy.data.objects['June_Rig'];arm.animation_data.action=next(tr.strips[0].action for tr in arm.animation_data.nla_tracks if tr.name=='June_Board');body=bpy.data.objects['June_Clothed_Human'];rows=[]
smooth=lambda x:(lambda y:y*y*(3-2*y))(max(0,min(1,x)))
def handle(opening,inside=False):
 a=-1.12*(opening if inside else smooth(opening));hx,hz=(-.757,.751) if inside else (-.882,1.136);px,pz=-.835,.416
 x=px+(hx-px)*math.cos(a)+(hz-pz)*math.sin(a);z=pz-(hx-px)*math.sin(a)+(hz-pz)*math.cos(a)
 return Vector((.85-z,-1.35-x,.767 if inside else .898))
contacts=[]
for tick in range(round(8.3*bpy.context.scene.render.fps)+1):
 bpy.context.scene.frame_set(tick+1);bpy.context.view_layer.update();e=body.evaluated_get(bpy.context.evaluated_depsgraph_get());pts=[e.matrix_world@v.co for v in e.data.vertices]
 # Sedan local coordinates: x=-1.35-y, y=z, z=.85-x. Roof interior
 # extends over the measured rear bench, under its 1.46 m exterior crown.
 inside=[p for p in pts if -.74 < -1.35-p.y < .74 and .2 < .85-p.x <1.32]
 time=tick/bpy.context.scene.render.fps
 if .7<=time<=1.7 or 6.8<=time<=7.65:
  is_closing=time>6;side='L' if is_closing else 'R';target=handle(1-smooth((time-6.8)/1.1) if is_closing else (time-.7),is_closing)
  shoulder=arm.matrix_world@arm.pose.bones['Bip01 '+side+' UpperArm'].head
  desired=target+(shoulder-target).normalized()*(.075 if is_closing else .085)
  wrist=arm.matrix_world@arm.pose.bones['Bip01 '+side+' Hand'].head
  contacts.append({'time':time,'side':side,'wristTargetError':(wrist-desired).length})
 rows.append({'time':tick/bpy.context.scene.render.fps,'highestInsideCabin':max((p.z for p in inside),default=0),'lowestBody':min(p.z for p in pts)})
result={'kind':'Blender authored clip contact envelopes; native visual review remains required','frames':len(rows),'roofLimitMetres':1.415,'maxInsideCabin':max(p['highestInsideCabin'] for p in rows),'minBody':min(p['lowestBody'] for p in rows),'samples':rows,'handleContacts':contacts,'maxHandleTargetError':max(c['wristTargetError'] for c in contacts)};result['passed']=result['maxInsideCabin']<1.415 and result['minBody']>-.025 and result['maxHandleTargetError']<.035
report.parent.mkdir(parents=True,exist_ok=True);report.write_text(json.dumps(result,indent=2)+'\n');print('FIT',json.dumps({k:v for k,v in result.items() if k not in ['samples','handleContacts']}));assert result['passed'],'Review contact envelope failure'
