import json,numpy as np
from pathlib import Path
cs=json.load(open('/tmp/user-dirty-car/normalized-components.json'));tris=json.load(open('/tmp/user-dirty-car/surface-triangles.json'));picks=json.load(open('/tmp/user-dirty-car/picks.json'))
S={}
def frame(center,normal,w,h,outline=None):
 n=np.array(normal,dtype=float);n/=np.linalg.norm(n)
 if n[2]<0:n=-n
 v=np.array([0.,1.,0.]);v-=n*np.dot(v,n);v/=np.linalg.norm(v);u=np.cross(v,n)
 return {'center':list(center),'normal':n.tolist(),'u':u.tolist(),'v':v.tolist(),'width':w,'height':h,'outline':outline or [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]}
def lookup(name,pixel,radius,expected):
 target=np.array(pixel)/2048;choices=[]
 for t in tris:
  uv=np.array(t['uv']);p=np.array(t['points']);A=np.column_stack((uv[1]-uv[0],uv[2]-uv[0]));
  if abs(np.linalg.det(A))<1e-10:continue
  b=np.linalg.solve(A,target-uv[0]);weights=np.array([1-b.sum(),*b])
  if min(weights)<-.001:continue
  point=weights@p;normal=np.cross(p[1]-p[0],p[2]-p[0]);normal/=np.linalg.norm(normal);dPdUV=np.column_stack((p[1]-p[0],p[2]-p[0]))@np.linalg.inv(A);choices.append((np.linalg.norm(point-expected),point,normal,dPdUV))
 _,p,n,J=min(choices,key=lambda x:x[0]);f=frame(p,n,radius*2,radius*2);inverse=np.linalg.pinv(J);f['uvCenter']=target.tolist();f['uvU']=(inverse@f['u']).tolist();f['uvV']=(inverse@f['v']).tolist();f['radius']=radius;S[name]=f
lookup('speedometer',[1915,288],.052,np.array(picks['speed']['point']))
lookup('tachometer',[1909,224],.034,np.array(picks['left']['point']))
lookup('fuel',[1910,349],.034,np.array(picks['right']['point']))
S['radio']=frame(picks['radio']['point'],picks['radio']['normal'],.145,.027)
# Mirror face planes fitted inside the original housings.
S['rearMirror']=frame([-.00085,1.267,-.4028],[0,0,1],.222,.057)
rightN=np.array(picks['rightMirror']['normal']);rightN/=np.linalg.norm(rightN)
S['rightMirror']=frame([.970,.987,-.558],rightN,.168,.088)
S['leftMirror']=frame([-.970,.985,-.558],[-rightN[0],rightN[1],rightN[2]],.168,.088)
p=np.array(cs[88]['points']);c=(p.min(0)+p.max(0))/2;_,_,vh=np.linalg.svd(p-p.mean(0));n=vh[-1]
wind=frame(c,n,1.55,.70);wind['normalOut']=(-np.array(wind['normal'])).tolist();wind['wiperRadii']=[.58,.58];wind['wiperBase']=[.13,.13]
pts=np.array(cs[9]['points']);center=(pts.min(0)+pts.max(0))/2;_,_,vh=np.linalg.svd(pts-pts.mean(0));axis=vh[-1]
if axis[2]<0:axis=-axis
wheels=[]
for node,ci in [('Wheel_FL',111),('Wheel_FR',90),('Wheel_RL',104),('Wheel_RR',97)]:
 p=np.array(cs[ci]['points']);centerW=(p.min(0)+p.max(0))/2;radius=(p[:,1].max()-p[:,1].min())/2;wheels.append({'node':node,'center':centerW.tolist(),'radius':float(radius)})
radius=float(np.mean([w['radius'] for w in wheels]));ride=-radius
out={'asset':'User-provided weathered sedan','source':'dirty-car.zip / source/car_noname1.fbx','driverEye':[.40,1.24,.03],'rideHeight':ride,'bodyToModelY':ride-.7,'surfaces':S,'windshield':wind,'steering':{'pivot':center.tolist(),'axis':axis.tolist()},'wipers':[{'node':'Wiper_A','pivot':np.array(cs[79]['points']).mean(0).tolist(),'axis':wind['normalOut']},{'node':'Wiper_B','pivot':np.array(cs[83]['points']).mean(0).tolist(),'axis':wind['normalOut']}],'wheels':wheels,'vehicleConfig':{'wheels':[{'x':w['center'][0],'z':w['center'][2],'radius':w['radius']} for w in wheels],'chassisHalfExtents':[.83,.30,2.14],'connectionY':-.2,'suspensionRest':.5,'mass':750}}
selector=np.array(cs[41]['points']);bottom=selector[selector[:,1]<selector[:,1].min()+.012];out['selector']={'node':'Authored_Selector','pivot':bottom.mean(0).tolist()}
Path('/workspace/infinite-world/public/assets/uploaded-car-surfaces.json').write_text(json.dumps(out,indent=2));print(json.dumps({'wheelconfig':out['vehicleConfig'],'eye':out['driverEye'],'ride':ride,'gauges':{k:v['center'] for k,v in S.items()}},indent=2))
