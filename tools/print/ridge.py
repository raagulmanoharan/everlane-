"""Match North Meridian's flight and replace faceted crags with weathered highland schist.

Run Blender in background with North-Meridian.blend and -P tools/print/ridge.py -- to
cache the terrain, camera matrices, station and trees. Then run this script with system
Python to render 958..1077. Optional frame indices produce proofs in the check folder.
On Linux set RIDGE_WORKERS to the available CPU count for parallel rendering. Set
PASS_FRAMES to the directory of original frame0958.jpg ... frame1077.jpg if needed.
"""
import sys, os, time, math
from pathlib import Path
os.environ.update(OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',MKL_NUM_THREADS='1')
sys.dont_write_bytecode=True
import numpy as np
root=Path(__file__).resolve().parents[2]
farm=root.parent
src=farm/'Elsewhere'
out=root/'artifacts/print/7'
negative=Path(os.getenv('PASS_FRAMES',farm/'timed')).resolve()
scratch=out/'check'
scratch.mkdir(exist_ok=True,parents=True)
def extract():
    import bpy
    s=bpy.context.scene
    # Save instancing and original leaf alpha for the occlusion pass.
    trees={}
    s.frame_set(998)
    for o in bpy.data.objects:
        x,y,z=o.location
        if o.name.startswith(('Fir','Broadleaf')) and -8<x<119 and 263<y<429:
            trees.setdefault(o.data,[]).append(np.asarray(o.matrix_world,'f')[:3])
    inputs={}
    for i,(me,xf) in enumerate(trees.items()):
        v=np.empty((len(me.vertices),3),'f')
        me.vertices.foreach_get('co',v.ravel())
        f=np.empty((len(me.loop_triangles),3),'i')
        me.loop_triangles.foreach_get('vertices',f.ravel())
        m=me.materials[0]
        if 'needles' in m.name:
            im=next(n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE')
            uvs=np.zeros((len(me.loops),2),'f')
            ids=np.empty(len(me.loops),'i')
            me.loops.foreach_get('vertex_index',ids)
            me.uv_layers.active.data.foreach_get('uv',uvs.ravel())
            uv=np.zeros((len(v),2),'f');uv[ids]=uvs
            pixels=np.empty((im.size[1],im.size[0],4),'f')
            im.pixels.foreach_get(pixels.ravel())
            alpha=np.ascontiguousarray(np.uint8(pixels[:,:,3]*255))
        else:
            uv=np.zeros((len(v),2),'f');alpha=np.full((4,4),255,'u1')
        print(m.name,len(xf),len(v),len(f),alpha.shape,flush=True)
        for name,value in zip(('v','f','uv','xf','alpha'),[v,f,uv,np.asarray(xf,'f'),alpha]):
            inputs[name+str(i)]=value
    np.savez(scratch/'canopy.npz',**inputs)
    sets={'land':[],'boulders':[],'station':[]}
    for o in bpy.data.objects:
        name=o.name
        if name.startswith('Scoured'): key='land'
        elif name.startswith('Outcrops'): key='boulders'
        elif name.startswith(('Cast pilasters','Gabled','Meridian shutter','North Meridian','Service gantry','Summit apron','The drum','Windward gallery')):
            key='station'
        else:continue
        me=o.data
        pts=np.empty((len(me.vertices),3),'f')
        me.vertices.foreach_get('co',pts.ravel())
        tri=np.empty((len(me.loop_triangles),3),'i')
        me.loop_triangles.foreach_get('vertices',tri.ravel())
        if key!='station':
            x,y,z=pts.T
            mask=(x>-50)&(x<212)&(y<518)&(y>259)&(z>-30)
            tri=tri[np.any(mask[tri],axis=1)]
        pids,inv=np.unique(tri.reshape(-1),return_inverse=True)
        print(o.name, len(pts),len(pids),len(tri),flush=True)
        sets[key].append((pts[pids],inv.reshape(-1,3).astype('i')))
    for name,items in sets.items():
        v=[];f=[];offset=0
        for pts,tri in items:v.append(pts);f.append(tri+offset);offset+=len(pts)
        np.savez(scratch/(name+'.npz'),v=np.vstack(v),f=np.vstack(f))
    cameras=[]
    for n in range(958,1078):
        s.frame_set(n)
        m=s.camera.matrix_world.inverted()
        P=np.array(m,'f')[:3]
        f=s.camera.data.lens*960/s.camera.data.sensor_width
        cameras.append(np.array([[f,0,-480],[0,-f,-270],[0,0,-1]],'f')@P)
    np.save(scratch/'cameras.npy',cameras)

if 'bpy' in sys.modules:extract()
else:
    import ctypes, subprocess
    sys.path.append(str(farm/'grade/site'))
    import cv2 as cv
    cv.setNumThreads(1)
    import scipy.ndimage as ndi
    sys.path.append(str(src))
    cwd=os.getcwd()
    os.chdir(src)
    import layout
    os.chdir(cwd)

# A software depth pass using the original camera matrices. Screen-space barycentrics
# carry vertex attributes in homogeneous coordinates through the perspective divide.
source=r"""
#include <algorithm>
#include <cmath>
#include <vector>
struct Point{float x,y,z;};
extern "C" void draw(const float* P, const float* v, const int *f, const float *a,
                    int nv, int nf, int width, int height, int channels, float *z, float *out, const unsigned char* leaf, int tw, int th, float id) {
    std::vector<Point> pts(nv);
    float s=width/960.f;
    for(int i=0;i<nv;++i){
        auto w=v+3*i;
        float x=w[0],y=w[1],d=w[2];
        float zc=x*P[8]+y*P[9]+d*P[10]+P[11];
        pts[i]={s*(x*P[0]+y*P[1]+d*P[2]+P[3])/zc-.5f,
                s*(x*P[4]+y*P[5]+d*P[6]+P[7])/zc-.5f,1.f/zc};
    }
    for(int i=0;i<nf;++i) {
        int l=f[i*3],m=f[i*3+1],n=f[i*3+2];
        Point p=pts[l],q=pts[m],r=pts[n];
        if(p.z<=0 ||q.z<=0 ||r.z<=0)continue;
        int x0=std::max(0,(int)std::ceil(std::min({p.x,q.x,r.x})));
        int x1=std::min(width-1,(int)std::floor(std::max({p.x,q.x,r.x})));
        if(x0>x1)continue;
        int y0=std::max(0,(int)std::ceil(std::min({p.y,q.y,r.y})));
        int y1=std::min(height-1,(int)std::floor(std::max({p.y,q.y,r.y})));
        if(y0>y1)continue;
        float ax=q.x-p.x,ay=q.y-p.y,bx=r.x-p.x,by=r.y-p.y;
        float denom=ax*by-ay*bx;
        if(std::abs(denom)<1e-10)continue;
        float k=1.f/denom;
        for(int y=y0;y<=y1;++y) for(int x=x0;x<=x1;++x){
            float c=(x-p.x),d=(y-p.y);
            float u=k*(c*by-d*bx),vv=k*(d*ax-c*ay),w=1-u-vv;
            if(std::min({u,vv,w})<-.00001f)continue;
            u*=q.z;vv*=r.z;w*=p.z;
            int j=y*width+x;
            float iz=w+u+vv;
            if(iz<=z[j])continue;
            if(leaf) {
                float x=(a[l*2]*w+a[m*2]*u+a[n*2]*vv)/iz;
                float y=(a[l*2+1]*w+a[m*2+1]*u+a[n*2+1]*vv)/iz;
                int ix=std::min(tw-1,(int)((x-floorf(x))*tw)),iy=std::min(th-1,(int)((y-floorf(y))*th));
                if(leaf[tw*iy+ix]<86)continue;
                z[j]=iz;
                float altitude=(v[l*3+2]*w+v[m*3+2]*u+v[n*3+2]*vv)/iz;
                float aspec=(v[l*3]*w+v[m*3]*u+v[n*3]*vv)/iz;
                out[j*channels]=id+1.55f*altitude-aspec*2.7f-6.5f;
                continue;
            }
            z[j]=iz;
            for(int b=0;b<channels;++b)out[j*channels+b]=(a[l*channels+b]*w+a[m*channels+b]*u+a[n*channels+b]*vv)/iz;
        }
    }
}
"""

def software():
    binary=scratch/'surface.so'
    subprocess.run(['g++','-O3','-std=c++17','-march=native','-shared','-fPIC','-x','c++','-','-o',str(binary)],
                   input=source.encode(),check=True)
    lib=ctypes.CDLL(str(binary))
    lib.draw.argtypes=[ctypes.c_void_p]*4+[ctypes.c_int]*5+[ctypes.c_void_p]*3+[ctypes.c_int]*2+[ctypes.c_float]
    lib.draw.restype=None
    return lib

class Pass:
    def __init__(self,n,channels=4,scale=1):
        self.p=cameras[n-958]
        self.inv=np.zeros((540*scale,960*scale),'f')
        self.data=np.zeros((*self.inv.shape,channels),'f')
    def render(self,v,f,a):
        assert v.flags.c_contiguous and f.flags.c_contiguous and a.flags.c_contiguous
        assert v.dtype==np.float32 and f.dtype==np.int32 and a.dtype==np.float32
        assert len(v)==len(a) and a.shape[1]==self.data.shape[2]
        lib.draw(self.p.ctypes.data,v.ctypes.data,f.ctypes.data,a.ctypes.data,len(v),len(f),
                 self.inv.shape[1],self.inv.shape[0],a.shape[1],self.inv.ctypes.data,self.data.ctypes.data,None,0,0,0)
    def tree(self,v,f,uv,alpha,matrix,value):
        P=self.p@matrix
        lib.draw(P.ctypes.data,v.ctypes.data,f.ctypes.data,uv.ctypes.data,len(v),len(f),
                 self.inv.shape[1],self.inv.shape[0],self.data.shape[2],self.inv.ctypes.data,self.data.ctypes.data,
                 alpha.ctypes.data,alpha.shape[1],alpha.shape[0],value)
    def depth(self):
        return 1./np.maximum(self.inv,1e-6)

def load_scene():
    global lib,original,cameras,species
    lib=software()
    cameras=np.load(scratch/'cameras.npy')
    original=[]
    canopy=np.load(scratch/'canopy.npz')
    species=[tuple(canopy[n+str(i)] for n in ('v','f','uv','alpha','xf')) for i in range(8)]
    for i,name in enumerate(('land','boulders','station')):
        src=np.load(scratch/(name+'.npz'))
        v=src['v'];f=src['f']
        a=np.column_stack((v,np.full(len(v),i+1,'f')))
        original.append((v,f,a))
def original_pass(n):
    p=Pass(n)
    for v,f,a in original:p.render(v,f,a)
    return p

def foliage(n):
    p=Pass(n,1)
    for v,f,uv,alpha,trans in species:
        for xf in trans:
            m=np.eye(4,dtype='f')
            m[:3]=xf
            x,y,z=(p.p@m)@np.array([0,0,5,1],'f')
            if z<1 or x/z<-(8800/z+3) or x/z>960+8800/z or y/z>540+8800/z:continue
            p.tree(v,f,uv,alpha,m,1.)
    return p.depth()

def sm(a,b,x):
    v=np.clip((x-a)/(b-a),0.,1.)
    return v*v*(3.-2.*v)

def gauss(x,s):
    return cv.GaussianBlur(x,(0,0),s)

def generate(step=.14):
    # A near-field patch on the actual High Pass elevation function. Derive ridges
    # in strike and dip coordinates instead of simply scattering isolated blocks.
    y,x=np.mgrid[4:140:step,0:136:step].astype('f')
    y+=310;x+=3
    rng=np.random.default_rng(7561)
    field=rng.standard_normal((1024,1024)).astype('f')
    def noise(u,v,scale,aspect=1.,phase=0.):
        return ndi.map_coordinates(field,(u/scale+phase,v/(scale*aspect)),order=1,mode='grid-wrap')
    def ell(a,b,w,h):
        return np.exp(-((x-a)/w)**2-((y-b)/h)**2)
    def texture(name,u,v):
        img=cv.imread(str(root/'public/assets'/name),cv.IMREAD_GRAYSCALE).astype('f')/255.
        return cv.remap(img,u*img.shape[1],v*img.shape[0],cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
    print('Sampling slate shelves',x.shape,flush=True)
    z=layout.hill(x,y).astype('f')
    z=gauss(z,.47/step)
    mask=sm(6,19,x)*sm(134,114,x)*sm(315,349,y)*sm(449,431,y)
    mask*=sm(31.,43.,np.hypot(x-110,y-434))
    # Blend the far-right shoulder in front of the small loose blocks here too.
    mask=np.maximum(mask,sm(318,330,y)*sm(350,339,y)*sm(64,77,x)*sm(108,94,x))
    # The older mesh had vertical sides to isolated polyhedra at these locations.
    # Carry the new folds back into the hillside and continue the joint direction.
    rise=3.8*ell(44,416,20,14)+5.32*ell(57,421,10,8)
    rise+=3.4*ell(18,422,10,8)+1.75*ell(68,401,8,9)+.24*ell(90,381,20,12)
    rise+=1.86*ell(74,360,28,26)+3.57*ell(106,359,7.3,6.8)
    rise+=1.75*ell(66,418,5,8)+1.54*ell(78,395,4,6)+1.28*ell(94,365,6,6)
    rise+=3.21*ell(81.3,333,7,5.8)+2.94*ell(55,420,4.9,7)+2.44*ell(66,404,3.2,5.3)+1.22*ell(85,390,4.8,5.6)
    u=.74*x+.671*y
    v=.74*y-.671*x
    warp=noise(u,v,13.)+noise(u,v,4.7,.86)*.36
    strike=u+.54*warp
    dip=v+warp*.91
    channels=gauss(noise(dip,strike,5.35,2.62),.54/step)
    folds=noise(strike,dip,5.41,2.31)
    fracture=noise(strike-.33*dip,dip,1.74,2.17)
    plates=.64*sm(-.56,-.34,folds)+.39*sm(.24,.37,folds)
    relief=1.86*channels+.41*noise(u,v,13.,1.5)
    relief+=plates+.57*fracture+.44*noise(dip,u,2.37,2.09)
    relief+=.226*np.abs(noise(dip-.071*strike,u,.91,2.17))
    relief+=.101*noise(dip,u,.442,1.44)+.04*noise(u,v,.21,1.31)
    scarp=sm(31,51,x)*sm(88,57,x)*sm(333,375,y)
    brow=sm(61,76,z)
    exposure=(1.02-.4*brow)+.5*scarp
    z+=(rise+relief*exposure)*mask
    # Preserve the observatory platform and the line of its service buildings.
    z-=sm(57,73,x)*sm(392,411,y)*np.maximum(0.,z-83.)
    z-=1.27*ell(71.4,396,4.6,5)+.65*ell(88,385,4,7)
    # Wind-scoured ledges, water-darkened fissures and patches of upland grass.
    dy,dx=np.gradient(z,step)
    grad=np.hypot(dx,dy)
    lng=np.sqrt(1+grad**2)
    hollows=np.sqrt(np.maximum(0.,gauss(z,1.37/step)-z))
    ambient=np.clip((1+.63*dx+.08*dy)/lng,-1,1)
    appearance=(.22*noise(x,y,5.1)+.21*noise(x,y,1.27)+.12*noise(u,v,.74))
    heath=sm(1.37,.44,.52*grad+.48*gauss(grad,.56/step)+appearance+.27*channels)
    heath*=.91+.09*sm(-.2,.78,noise(u,v,1.2))
    exposed=texture('rock-face.jpg',(.46*x-.66*y+.24*z)*.088,(z+.57*u)*.088)
    turf=texture('grass.jpg',x*.079,y*.079)
    strain=texture('rock-face.jpg',(.54*x-.6*y+.31*z)*.31,(z+.34*u)*.31)
    grain=(exposed-.46)*52.+(strain-.47)*43.+noise(strike,dip,.263,1.54)*6.1
    seams=sm(-.53,-.28,fracture)*sm(.41,.16,fracture)
    # Veins travel obliquely along one system of joints. Give the exposed tops a
    # broken silver rim and allow pockets of soil to collect along lower seams.
    face=sm(.28,.93,grad)
    bed=z*.93-.14*x-.24*y+warp*.28
    seams2=noise(bed+fracture*.19,dip,.49,3.2)
    rims=sm(.003,.134,z-gauss(z,.29/step))
    broad=gauss(ambient,1.03/step)
    tone=(ambient-.76)*39.+(broad-.48)*13.-19.4*hollows+grain*.6+seams*4.9+channels*3.15
    tone+=face*(seams2*3.9+noise(bed,dip,.21,4.8)*4.+10*rims-7.4)
    tone+=heath*(11.+(turf-.47)*51.)
    trees=woods(z,step,tone)
    color=np.stack((tone+1.4-heath*15,tone+heath*5.2,tone+heath*4.7),axis=-1)
    verts=np.stack([x,y,z],axis=-1).reshape(-1,3)
    attrs=np.column_stack([color.reshape(-1,3),mask.ravel(),verts,heath.ravel()]).astype('f')
    idx=np.arange(x.size,dtype='i').reshape(x.shape)[:-1,:-1].ravel()
    stride=x.shape[1]
    tri=np.stack([idx,idx+1,idx+stride,idx+1,idx+stride,idx+stride+1],axis=-1).reshape(-1,3)
    print('Built',len(tri),'triangles',flush=True)
    return (verts,tri,attrs),trees

def woods(z,step,tone):
    # Encroaching Scots pine. Shelter allows clumps to grow along the lower ledges.
    # At the tree line only the shorter trees survive the westerlies.
    rng=np.random.default_rng(3599)
    drawlist=[]
    placed=[]
    for x,y,count,radius,h in [
        (22,416,10,5,6.6), (28,409,11,5,7.1), (33,415,8,3.8,5.4),
        (39,407,5,4,4.4), (42,397,5,4,4.1), (48,398,6,3.6,3.4),
        (34,384,18,6,6.4), (45,382,7,4.2,4.5), (51,372,9,4.7,5.3),
        (52,400,3,3.8,3.1), (59,379,4,4.,4.2), (64,362,6,4.,4.),
        (75,350,6,5.,3.8), (83,351,4,4.,3.5), (36,373,7,4.2,4.5)]:
        for i in range(count):
            a,b=rng.normal((x,y),radius*.65)
            if min([math.hypot(a-u,b-v) for u,v in placed] or [8])<1.06:continue
            j,k=round((b-314)/step),round((a-3)/step)
            level=z[j,k]
            if level>72 or np.ptp(z[j-2:j+3,k-2:k+3])>.97:continue
            placed.append((a,b))
            group=int(rng.choice((4,6)))
            size=rng.uniform(.62,1.21)*h*.09
            width=rng.uniform(.72,1.24)*size
            phi=rng.uniform(0,6.283)
            c=width*np.cos(phi);s=width*np.sin(phi)
            mx=np.array([[c,-s,size*rng.uniform(.02,.17),a],
                         [s,c,size*rng.uniform(-.13,.1),b],
                         [0.,0.,size,level-.28],[0.,0.,0.,1.]],'f')
            # A broad, diffuse shadow down-slope, plus dense contact at the root.
            radius_px=round(5.*size/step)
            window=np.s_[j-radius_px:j+radius_px+1,k-radius_px:k+radius_px+1]
            sy,sx=np.mgrid[-radius_px:radius_px+1,-radius_px:radius_px+1]*step/size
            shadow=np.exp(-((sx-.61)**2+(sy+.35)**2)*.22)
            tone[window]-=22*shadow+13*shadow**5
            light=rng.uniform(-57,-43)
            for part in (group,group+1):
                drawlist.append((*species[part][:4],mx,light-6.*(part==group)))
    print(len(placed),'trees on the slopes',flush=True)
    return drawlist

def distant_surface():
    # Recover the adjoining high walls from the same Glen Coe height field and
    # original longitudinal and cross-valley sample positions as the master.
    def axis(spec):
        return np.concatenate([np.arange(a,b,d) for (a,d),(b,_) in zip(spec,spec[1:])])
    u=axis([(-6900,32),(-1550,12),(-530,4),(-168,1.6),(-35,.6),(-9,.24),(9,.64),(35,1.12),
            (195,3),(520,10),(1960,29),(6900,1)])
    v=axis([(-2410,29),(-530,6),(-195,1.7),(-75,.71),(528,2.35),(950,7),(1800,21),(10020,1)])
    u=u[(u>-2100)&(u<2900)]
    v=v[(v>210)&(v<4300)]
    y,w=np.broadcast_arrays(v[:,None],u[None,:])
    x=w+layout.rd(y)*(1.-sm(135,615,np.abs(w)))*(1.-sm(933,1690,y))
    z=layout.hill(x,y)
    fy,fx=np.gradient(z,v,u)
    shade=((1.+.44*fx-.24*fy)/np.sqrt(1+fx*fx+fy*fy))
    rock=layout.noise(x+.17*y,y,19)+layout.noise(x,y,6.3)*.27
    color=(shade-.56)*16.+rock*2.3
    idx=np.arange(x.size,dtype='i').reshape(x.shape)[:-1,:-1].ravel()
    stride=x.shape[1]
    tri=np.stack([idx,idx+1,idx+stride,idx+1,idx+stride,idx+stride+1],axis=-1).reshape(-1,3)
    pts=np.stack([x,y,z],axis=2).reshape(-1,3).astype('f')
    attrs=np.column_stack([pts,color.ravel()]).astype('f')
    keep=(np.abs(pts[:,0])>165)|(pts[:,1]>495)
    tri=tri[np.any(keep[tri],axis=1)]
    return pts,tri,attrs

def bank(n,shot,old,can,distant):
    # Strip the overly directional mist from the far walls. Separate real relief
    # from haze using depth and hold the sky, near trees, summit and dome out.
    far=Pass(n)
    far.render(*distant)
    x,y,z,diffuse=far.data.transpose(2,0,1)
    dep=far.depth()
    weight=np.float32((dep<old.depth())&(dep<can)&(far.inv>0))*sm(430.,625.,dep)
    weight*=sm(54,188,z)*(.47+.53*sm(340,730,x))
    # Masked low-pass excludes the architecture from airlight estimation.
    half=cv.resize(np.dstack((shot*weight[:,:,None],weight)),(240,135),interpolation=cv.INTER_AREA)
    a=gauss(half,6.9)
    mean=cv.resize(a[:,:,:3]/np.maximum(.0001,a[:,:,3:]),(960,540),interpolation=cv.INTER_CUBIC)
    valid=cv.resize(sm(.001,.064,a[:,:,3]),(960,540))
    # Wind advects irregular patches across the granite at 3.3 m/sec.
    t=(n-958)/24.
    def noise(u,v,scale):
        return cv.remap(layout.field,u/scale,v/scale,cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
    s=.72*y-.43*x-t*3.3
    h=z*1.78-.17*x
    clouds=noise(s,h,94.)+.57*noise(s-.21*h,h,44.)+.33*noise(s,h+.42*s,23.)
    # A lighter band of drifting mist is suspended ahead of the wall.
    rays=np.linalg.inv(far.p[:,:3])
    eye=-(rays@far.p[:,3])
    air_s=eye[1]+(rays[1,0]*px+rays[1,1]*py+rays[1,2])*385.-t*2.47
    air_h=eye[2]+(rays[2,0]*px+rays[2,1]*py+rays[2,2])*385.
    fog=noise(air_s,air_h*2.51,81.)+.51*noise(air_s+.36*air_h,air_h*1.78,32.)+.24*noise(air_s,air_h*2.1,13.)
    tone=gauss(diffuse*.92+clouds*2.67+fog*3.16+sm(870,1660,dep)*5.4,1.16)
    cover=gauss(weight,.98)*valid*.8
    cover*=np.float32(old.inv==0)
    return shot+(mean+tone[:,:,None]-shot)*cover[:,:,None]

def haze(ref,weight):
    # Estimate smoothly changing mist colour on the old rock and heath. Exclude
    # foreground trees, the sky and station windows from this measurement.
    target=np.concatenate((ref*weight[...,None],weight[...,None]),axis=2)
    data=cv.resize(target,(240,135),interpolation=cv.INTER_AREA)
    fine=gauss(data,3.6)
    broad=gauss(data,13.)
    avg=fine+broad*.29
    mean=avg[:,:,:3]/np.maximum(.001,avg[:,:,3:])
    invalid=np.uint8(avg[:,:,3]<.028)
    if np.any(invalid):
        indices=ndi.distance_transform_edt(invalid,return_distances=False,return_indices=True)
        mean=mean[tuple(indices)]
    result=cv.resize(gauss(mean,1.92),(960,540),interpolation=cv.INTER_CUBIC)
    return result

def surface_detail(subsample):
    # Sample the face at pixel resolution, varying the projection to avoid
    # stretched rock on the steepest slopes. Grain locks to the survey.
    x,y,z,g=subsample[:,:,4:].transpose(2,0,1)
    # Keep coordinates close to the patch origin. OpenCV's internal fixed-point
    # sampler clamps large integer offsets before applying the wrap mode.
    x=x-69.
    y=y-390.
    z=z-60.
    def sample(img,u,v,sz):
        return cv.remap(img,u*(img.shape[1]/sz),v*(img.shape[0]/sz),cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
    grain=sample(rock_texture,.83*x-.68*y+.17*z,.89*z+.29*x+.31*y,7.82)
    worn=sample(rock_texture,.41*x-.42*y+.74*z,.35*z+.74*y+.62*x,19.6)
    moss=sample(heath_texture,.78*x+.52*y,.61*x-.78*y+.29*z,6.85)
    return ((1.-g)*(.64*grain+.54*worn)+g*(.51*moss+.26*grain))

def shutter(n,insert,alpha,inv):
    # Project every 3D sample through a neighbouring camera. A five-point
    # convolution along the resulting velocity simulates a 150 degree shutter.
    current=cameras[n-958]
    other=cameras[n-957 if n<1077 else n-959]
    a=other[:,:3]@np.linalg.inv(current[:,:3])
    b=other[:,3]-a@current[:,3]
    def along(i):
        return a[i,0]*px+a[i,1]*py+a[i,2]+b[i]*inv
    w=along(2)
    dx=along(0)/w-px
    dy=along(1)/w-py
    premult=gauss(np.dstack((insert,alpha)),.49)
    accum=premult.copy()
    for t in (-.172,-.086,.086,.172):
        accum+=cv.remap(premult,px-.5+t*dx,py-.5+t*dy,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
    return accum[:,:,:3]*.2,accum[:,:,3]*.2

def render(n,mesh,distant,debug=False):
    start=time.monotonic()
    path=negative/f'frame{n:04}.jpg'
    shot=cv.imread(str(path))
    if shot is None:raise FileNotFoundError(path)
    if shot.shape!=(540,960,3):raise ValueError('Expected a 960 by 540 plate at '+str(path))
    shot=shot.astype('f')
    old=original_pass(n)
    typ=np.rint(old.data[:,:,3]).astype('i')
    can=foliage(n)
    occ=can<old.depth()
    oldhill=((typ==1)|(typ==2))
    medium=haze(shot,np.float32(oldhill&(~occ)))
    shot=bank(n,shot,old,can,distant)
    new=Pass(n,8,2)
    new.render(*mesh[0])
    grove=Pass(n,1,2)
    for tree in mesh[1]:grove.tree(*tree)
    needles=(grove.inv>new.inv)
    new.data[needles,:3]=grove.data[needles]+np.array([1.4,4.,.7],'f')
    new.data[needles,3]=1.
    new.data[needles,4:]=0.
    new.inv[needles]=grove.inv[needles]
    grain=surface_detail(new.data)
    grain[needles]=0
    new.data[:,:,:3]+=grain[:,:,None]
    subsample=cv.resize(new.data[:,:,:4],(960,540),interpolation=cv.INTER_AREA)
    tone,alpha=subsample[:,:,:3],subsample[:,:,3]
    inv=cv.resize(cv.dilate(new.inv,np.ones((2,2),'u1'),anchor=(0,0)),(960,540),interpolation=cv.INTER_NEAREST)
    depth=1./np.maximum(inv,1e-6)
    # An insert is visible wherever it rises above the old ridge or covers the
    # stepped rocks. Preserve foreground trees and the station in front.
    behind=(typ==3)&(depth>old.depth())
    visible=(~behind)&(depth<=old.depth()+15.0)
    occlusion=gauss(cv.dilate(np.float32(occ),np.ones((3,3),'u1')),1.04)
    mask=alpha*np.float32(visible)*(1-occlusion)
    lum=medium.mean(axis=2)
    trans=np.clip((167.-lum)/115.,.215,.88)
    beauty=medium+(tone-1.9)*trans[:,:,None]*1.21
    insert,alpha2=shutter(n,mask[...,None]*beauty,mask,inv)
    # The original drizzle leaves narrow highlights in front of the ridge.
    # Select only bright, slender streaks from the old negative.
    y0=cv.cvtColor(shot,cv.COLOR_BGR2GRAY)
    drops=cv.morphologyEx(y0,cv.MORPH_TOPHAT,np.ones((1,5),'u1'))
    drops*=sm(4.5,13.5,cv.erode(drops,np.ones((3,1),'u1')))*np.float32(oldhill)
    result=insert+shot*(1.-alpha2[...,None])+.68*(drops*alpha2)[...,None]
    filename=(scratch/f'proof{n:04}.jpg') if debug else (out/f'frame{n:04}.jpg')
    ok=cv.imwrite(str(filename),np.uint8(np.clip(np.rint(result),0,255)),
                  [cv.IMWRITE_JPEG_QUALITY,98,cv.IMWRITE_JPEG_SAMPLING_FACTOR,cv.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    if not ok:raise OSError('Unable to save '+str(filename))
    print(n,round(time.monotonic()-start,3),flush=True)
    if debug:
        markers=shot.copy()
        markers[mask>.65]=.25*np.array([30,240,40])+.75*markers[mask>.65]
        markers[(typ==2)&(mask<=.65)&(~occ)]=np.array([64,0,247])
        markers[occ]=markers[occ]*.63+np.array([75,22,0])
        cv.imwrite(str(scratch/f'check{n}.jpg'),np.uint8(np.clip(markers,0,255)))

def frame(n):
    render(n,new,hills,len(sys.argv)>1)

if __name__=='__main__' and 'bpy' not in sys.modules:
    load_scene()
    rock_texture=cv.imread(str(root/'public/assets/rock-face.jpg'),cv.IMREAD_GRAYSCALE).astype('f')
    heath_texture=cv.imread(str(root/'public/assets/grass.jpg'),cv.IMREAD_GRAYSCALE).astype('f')
    rock_texture-=rock_texture.mean()
    heath_texture-=heath_texture.mean()
    py,px=np.mgrid[:540,:960].astype('f')+.5
    new=generate()
    hills=distant_surface()
    frames=[int(i) for i in sys.argv[1:]] or range(958,1078)
    if any(not 958<=n<=1077 for n in frames):
        raise ValueError('Expected frames 958 through 1077 inclusive.')
    workers=max(1,min(len(frames),int(os.getenv('RIDGE_WORKERS',1))))
    if workers>1:
        import multiprocessing
        # Linux fork shares the two read-only surfaces, caches and camera spline.
        with multiprocessing.get_context('fork').Pool(workers) as pool:
            pool.map(frame,frames,chunksize=1)
    else:
        for n in frames:frame(n)
