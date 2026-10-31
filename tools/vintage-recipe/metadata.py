import json,numpy as np, hashlib
from scipy.spatial import ConvexHull
from pathlib import Path
cs=json.load(open('/tmp/vintage-candidates/components.json'));scale=.14;R=np.diag([-1,1,-1]);translation=np.array([0,.5656,-.84]);out={'asset':'Land Rover Defender 110 by meeww, CC BY 4.0; optimized enclosed cabin','normalization':{'scale':scale,'rotationY':np.pi,'translation':translation.tolist()},'driverEye':(R@np.array([-4.,8.,-6.])*scale+translation).tolist(),'surfaces':{}}
def surface(name,node):
 pts=np.array([p for c in cs if c['name']==node for p in c['vertices']]);center=pts.mean(0);a=pts-center;_,_,vh=np.linalg.svd(a);normal=vh[-1]
 if normal[2]>0:normal=-normal
 v=np.array([0.,1.,0.]);v-=normal*np.dot(v,normal);v/=np.linalg.norm(v);u=np.cross(v,normal);uv=np.column_stack((a@u,a@v));lo=uv.min(0);hi=uv.max(0);shift=(lo+hi)/2;center+=u*shift[0]+v*shift[1];uv-=shift;hull=ConvexHull(uv)
 # A small offset places displays in front of the authored bezel surface.
 center+=normal*.04
 d={'center':(R@center*scale+translation).tolist(),'normal':(R@normal).tolist(),'u':(R@u).tolist(),'v':(R@v).tolist(),'width':float((hi[0]-lo[0])*scale),'height':float((hi[1]-lo[1])*scale),'outline':(uv[hull.vertices]*scale).tolist()};out['surfaces'][name]=d;return d
surface('speedometer','Object_143');surface('tachometer','Object_148');surface('fuel','Object_153');surface('temperature','Object_158');surface('radio','Object_607');surface('rearMirror','Object_246');surface('leftMirror','Object_638');surface('rightMirror','Object_574');wind=surface('windshield','Object_383');wind['normalOut']=(-np.array(wind['normal'])).tolist();out['windshield']=wind
pts=np.array(cs[0]['vertices']);rim=pts[(pts[:,0]<-6.1)|(pts[:,0]>-3.2)];c=rim.mean(0);_,_,vh=np.linalg.svd(rim-c);axis=vh[-1]
if axis[2]>0:axis=-axis
u=np.cross(np.array([0,1,0]),axis);u/=np.linalg.norm(u);v=np.cross(axis,u);q=np.column_stack(((rim-c)@u,(rim-c)@v));A=np.column_stack((2*q[:,0],2*q[:,1],np.ones(len(q))));rhs=(q*q).sum(1);fit=np.linalg.lstsq(A,rhs,rcond=None)[0];pivot=c+u*fit[0]+v*fit[1]
out['steering']={'pivot':(R@pivot*scale+translation).tolist(),'axis':(R@axis).tolist()}
Path('/workspace/infinite-world/public/assets/vintage-defender-surfaces.json').write_text(json.dumps(out,indent=2))
print(json.dumps({'eye':out['driverEye'],'wheel':out['steering'],'surfaces':{k:{j:v for j,v in d.items() if j in ['center','width','height']} for k,d in out['surfaces'].items()}},indent=2))
