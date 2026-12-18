"""Conform Cycles negatives and clean WebGPU readbacks. No generated concept
art goes into a print. One independent clip per take makes retakes inexpensive.
Run from the repo root after rendering the plates (see tools/patrol/ARCHIVE.md).
"""
from pathlib import Path
from math import sin, cos, exp, pi, sqrt
import argparse
import os
import subprocess

import cv2 as cv
import numpy as np

cv.setNumThreads(1)
BASE=Path('artifacts/print')
MASTER=Path(os.getenv('PASS_FRAMES','../timed'))
W,H=1280,720
SIZE=W,H
FPS=24
COUNT=(0,48,36,36,48,72,48,216,72,48,72,120,72)
DEST=BASE/'edit'
DEST.mkdir(exist_ok=True,parents=True)
Y,X=np.mgrid[:H,:W].astype('float32')
R2=((X-W*.49)/W)**2+((Y-H*.48)/H)**2
TAU=2*pi

def smooth(x):
    v=min(1,max(0,x))
    return v*v*(3-2*v)

def bell(t,peak,d):
    return exp(-((t-peak)/d)**2)

def read(path):
    bgr=cv.imread(str(path))
    if bgr is None: raise FileNotFoundError(path)
    if bgr.shape[:2]==(H,W): return bgr
    return cv.resize(bgr,SIZE,interpolation=cv.INTER_AREA if bgr.shape[0]>H else cv.INTER_CUBIC)

def move(bgr,x=0,y=0,zoom=1,roll=0,axis=(.5,.5)):
    m=cv.getRotationMatrix2D((axis[0]*W,axis[1]*H),roll,zoom)
    m[:,2]+=[x,y]
    return cv.warpAffine(bgr,m,SIZE,borderMode=cv.BORDER_REFLECT_101)

def aerial(i):
    # 24 distinct samples each second. Part the fog over the empty road,
    # then let the foreground trees cross the lens before the dome clears.
    n=200+i if i<96 else 957+i-96
    source=MASTER if i<96 else BASE/'7'
    return read(source/('frame%04d.jpg'%(n+1)))

def encode(shot,frames,suffix):
    name=DEST/('%02d%s.mp4'%(shot,suffix))
    command=['ffmpeg','-y','-loglevel','error','-f','rawvideo','-s','1280x720','-framerate','24',
             '-pix_fmt','bgr24','-i','-','-filter_threads','1','-vf',
             'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709',
             '-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-threads','2',
             '-preset','veryfast','-crf','14','-g','48','-movflags','+faststart',str(name)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as proc:
        for i,bgr in enumerate(frames):
            assert bgr.shape==(H,W,3) and bgr.dtype==np.uint8
            proc.stdin.write(bgr.tobytes())
        proc.stdin.close()
        if proc.wait(): raise RuntimeError(name)
    assert i+1==COUNT[shot]
    print(name,'frames',i+1,flush=True)

def grip(shot,t):
    """Field camera. One trajectory through a take, including during exposure.
    The three hand frequencies ride the slower correction from hip to eye."""
    phase=shot*4.7
    fx=lambda hz,offset: sin(t*TAU*hz+phase+offset)
    x=10*fx(.83,2)+4*fx(2.73,0)+2.1*fx(6.78,1)
    y=10*fx(1.19,0)+5*fx(2.41,2)+2.3*fx(5.6,.4)
    r=.68*fx(.64,2.6)+.26*fx(2.16,0)+.11*fx(4.23,.31)
    if shot==1:
        # Riding in a following car. A dip and a small pan into the bend.
        x+=37-56*smooth((t-.58)/.88)
        y+=23*bell(t,.46,.10)-13*bell(t,.57,.14)
        return x,y,1.165-.036*smooth(t/1.9),r-.75
    if shot==2:
        x+=-34+53*smooth((t-.1)/1.08)
        y+=23-45*smooth((t-.14)/1.28)
        return x,y,1.16-.064*smooth(t/1.5),r+1.02-.77*t
    if shot==3:
        # The operator spots the wave late. Miss the top edge of the dome.
        x+=24-43*smooth((t-.29)/.91)
        y+=30-52*smooth((t-.06)/.52)+11*bell(t,.78,.14)
        return x,y,1.15+.018*smooth(t),r+.92
    # Rest on the wall before the impact. Frame 167 and 168 share the
    # *same* lens and transform. No zoom or dissolve across the cut.
    k=1-smooth((t-.52)/1.04)
    return (.55*x+16)*k,(y*.66+7)*k,1+.093*k,.74*r*k

def shoot(bgr,shot,t):
    # Expose for half a frame. Blend positions at both ends of a short
    # shutter only on fast corrections, using the actual camera velocity.
    poses=[grip(shot,t+u/FPS) for u in (-.215,0,.215)]
    result=move(bgr,*poses[1])
    dx,dy=np.subtract(poses[-1][:2],poses[0][:2])
    if dx*dx+dy*dy>1:
        sides=cv.addWeighted(move(bgr,*poses[0]),.5,move(bgr,*poses[-1]),.5,0)
        result=cv.addWeighted(result,.47,sides,.53,0)
    return result

def stock(frame,shot,t,rng):
    # Limited resolving power, slower colour response and a small focus
    # overrun. No timestamp baked into the negative or simulated UI.
    focus=(1.12*bell(t,.17,.191)+.75*bell(t,.85,.13),
           .97*bell(t,.21,.25)+.49*bell(t,1.31,.19),
           1.45*bell(t,.22,.22)+1.22*bell(t,.97,.26),
           .95*bell(t,.09,.25))[shot-1]
    softness=(.98,1.02,1.43,.9)[shot-1]+focus
    reduced=cv.resize(frame,(704,396),interpolation=cv.INTER_AREA)
    reduced=cv.GaussianBlur(reduced,(0,0),softness*.55)
    y,cr,cb=cv.split(cv.cvtColor(reduced,cv.COLOR_BGR2YCrCb))
    for plane in (cr,cb):
        plane[:]=cv.GaussianBlur(plane,(7,3),1.65)
        plane[:,1:]=plane[:,:-1].copy()
    reduced=cv.cvtColor(cv.merge([y,cr,cb]),cv.COLOR_YCrCb2BGR)
    # Early 1970s reversal stock. Sunlight clips towards ivory, a cooler
    # toe holds in the trees. Auto iris lags the opening out of the canopy.
    lift=[0,-16*bell(t,1.12,.34)+16*bell(t,.07,.25),14*bell(t,.22,.24),
          15*bell(t,.78,.25),9*bell(t,.06,.24)][shot]
    e=1+.01*sin(18.02*t)+.007*rng.normal()+lift*.0027
    curve=np.array([0,25,65,120,169,206,239,255])
    lut=np.stack([np.interp(np.arange(256)*e,curve,q) for q in (
        [16,27,52,95,140,177,208,221],
        [14,28,57,111,165,207,231,238],
        [17,33,69,137,193,232,246,251])],axis=1).round().astype('uint8')
    reduced=cv.LUT(reduced,lut.reshape(1,256,3))
    amber=cv.subtract(reduced,(141.,122.,117.,0.))
    glow=cv.resize(cv.GaussianBlur(cv.resize(amber,(176,99)),(17,17),3.5),(704,396))
    im=cv.resize(cv.addWeighted(reduced,1,glow,.092,0),SIZE,interpolation=cv.INTER_CUBIC)
    # Soften at the gate rather than superimposing a hard film border.
    k=1-.21*R2-.85*R2*R2
    im=cv.multiply(im,cv.merge([k]*3),dtype=cv.CV_8U)
    grain=cv.resize(rng.normal(0,5.25,(452,806)).astype('float32'),SIZE)
    return cv.add(im,cv.merge([grain]*3),dtype=cv.CV_8U)

def develop(shot,args):
    folder=BASE/(args.take or ('%db'%shot if shot in (2,3,6) else str(shot)))
    count=COUNT[shot]
    rng=np.random.default_rng(1978+shot)
    if shot<5:
        path=folder/'0000.jpg'
        for i in range(count):
            if i%2==0:
                if args.proof:
                    src=read(path if path.exists() else folder/'proof.jpg')
                else:
                    src=read(folder/('%04d.jpg'%(i//2)))
            t=i/FPS
            bgr=summer(src,t) if shot==4 else src
            yield stock(shoot(bgr,shot,t),shot,t,rng)
        return
    yield from present(folder,shot,count,rng)


def waves(im,x0,y0,sec,width,depth,force):
    """Concentric travelling crests, projected into the plane of the pool.
    Only sample within the water. The lower face of the crest looks higher
    into the reflection, the upper face catches the sky."""
    if not 0<sec<1.55: return
    sec=float(sec)
    radius=width*sqrt(sec)
    dx,dy=int(radius+34),int((radius+34)*depth+2)
    r=np.s_[max(y0-dy,0):min(y0+dy,H),max(x0-dx,0):min(x0+dx,W)]
    x,y=X[r]-x0,(Y[r]-y0)/depth
    dist=cv.magnitude(x,y)+.01
    front=dist-radius
    v=(1-smooth((sec-.1)/1.37))*smooth(sec*18)*force
    slope=np.sin(front*.28)*np.exp(-(front/31)**2)*v
    slope[front>10]=0
    water=cv.remap(im,X[r]+.31*slope*x/dist,Y[r]+slope*y/dist,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
    im[r]=cv.add(water,cv.merge([slope*1.25]*3),dtype=cv.CV_8U)

def summer(src,t):
    # Shallow capillary waves, followed by the swimmer's impact.
    frame=src.copy()
    region=np.s_[int(.625*H):,:]
    x,y=X[region],Y[region]
    water=np.clip((y-H*.625)/73,0,1)*np.clip((W*.50-np.abs(x-W*.5))/135,0,1)
    grad=np.sin(.24*y+.048*x+4*t)*.65+np.cos(y*.32-.024*x-t*4.1)*.7
    frame[region]=cv.remap(src,x+water*grad*.4,y+water*grad*1.3,cv.INTER_LINEAR,borderMode=cv.BORDER_REFLECT)
    bright=np.clip((grad-.78)*water*47,0,40)
    frame[region]=cv.add(frame[region],cv.merge([bright]*3),dtype=cv.CV_8U)
    # Two offset bow waves follow the nearest swimmers.
    for j,(x,y,v) in enumerate(((.234,.761,.019),(.726,.735,-.022),(.3,.675,-.008),(.786,.704,.009))):
        for k in range(2):
            age=(t+.78*j+.68*k)%1.36
            waves(frame,int(W*(x+v*(t-.45*age))),int(H*y),age,54,.152,4.6)
    age=t-1.49
    if age>0:
        x0,y0=int(W*.27),int(H*.759)
        waves(frame,x0,y0,age,173,.17,11)
        spray=np.zeros((H,W),'uint8')
        rng=np.random.default_rng(498)
        n=1200
        speed=rng.gamma(4.5,54,n).clip(45,488)
        angles=rng.uniform(0,TAU,n)
        a=age-rng.uniform(0,.19,n)
        d=(7+a*200)*rng.random(n)
        h=a*(speed-756*a)
        for x,y,s in zip(x0+d*np.cos(angles),y0+.16*d*np.sin(angles)-h,speed):
            if y>y0+7 or y<y0-115: continue
            cv.line(spray,(int(x),int(y)),(int(x),int(y+s/160)),int(156-s/5),1 if s>310 else 2,cv.LINE_AA)
        mat=cv.GaussianBlur(spray,(5,5),1)
        frame=cv.add(frame,cv.merge([mat]*3))
    return frame

def rain(rng,t,im,strength=1):
    # Depth changes angular speed and the length traversed in one exposure.
    # A local crosswind affects nearby groups more than individual drops.
    mask=np.zeros((H,W),'uint8')
    for _ in range(int(135*strength)):
        x,y=rng.integers(0,W+10),rng.integers(-33,H)
        depth=rng.uniform(4,19)
        speed=rng.uniform(3.6,6.8)
        length=1100*speed/(48*depth)
        drift=.72+.41*sin(1.7*t+x*.006)+rng.normal(0,.24)
        wind=length*drift/speed
        cv.line(mask,(x,y),(round(x-wind),round(y+length)),int(4+length*.45),1,cv.LINE_AA)
    streaks=cv.GaussianBlur(mask,(5,5),.99)
    return cv.add(im,cv.merge([streaks]*3))

def impacts(shot):
    """Project local slope and sky response into the wet plane. Cache
    sub-second impact kernels for three ranges instead of advecting the
    whole reflection. Leave the tripod, lettering and weeds fixed."""
    lower=shot==5
    edge=int(H*(.699 if lower else .638))
    top=(.723 if lower else .665)
    end=(.99 if lower else .87)
    # These are island coordinates in the negative, not the screen HUD.
    dry=[(.26,.81,.035,.026),(.305,.98,.054,.056),(.417,.752,.02,.026),
         (.68,.764,.067,.024),(.25,.75,.027,.012),(.61,.766,.02,.016)] if lower else []
    mask=np.ones((H-edge,W),'float32')
    for x,y,a,b in dry:
        cv.ellipse(mask,(int(W*x),int(H*y)-edge),(int(a*W),int(b*H)),0,0,360,0,-1)
    # Trace the near lip of the concrete apron so no wave crosses a slab.
    if lower:
        lip=[(0,.84),(.12,.99),(.431,1),(.489,.929),(.519,1),(.86,1),(.89,.911),(1,.866)]
    else:
        lip=[(0,.805),(.18,.89),(.32,.887),(.433,.867),(.534,.878),(.614,.841),(.71,.824),(.86,.816),(1,.71)]
    stop=np.interp(X[edge]/W,*zip(*lip))*H
    mask[Y[edge:]>=stop]=0
    mask=cv.GaussianBlur(mask,(17,17),5)
    # A deep drop brightens the first circular crest and a weaker wave
    # follows it. The short highlight lives on the sky-facing half.
    kernels=[]
    for level in range(3):
        stretch=(.19+.043*level)*(.82 if not lower else 1)
        width=(29+level*21)*(1 if lower else .79)
        h=round(stretch*width)+4
        w=round(width)+4
        y,x=np.mgrid[-h:h+1,-w:w+1].astype('float32')
        y/=stretch
        d=cv.magnitude(x,y)
        kernels.append([])
        for j in range(20):
            age=(j+.5)/20
            v=(d-width*age**.72)*.71
            delta=np.sin(v)*np.exp(-((v+.61)/3.68)**2)
            a=delta*(1-age)**1.52
            radial=a/(d+.12)
            glow=(a*20+np.maximum(radial*y,0)*54)
            kernels[level].append(cv.merge([x*radial*2.1,y*radial*9.6,glow]))
    events=[]
    rng=np.random.default_rng(2873+shot)
    for f in range(-20,COUNT[shot]):
        for _ in range(rng.poisson(7.2 if lower else 4.2)):
            v=rng.uniform()
            y=int(H*(top+(end-top)*v))
            x=int(W*(.5+rng.uniform(-1,1)*(.264+.14*v if lower else .221+.099*v)))
            force=rng.uniform(.36,1.26)
            if not lower: force*=.94
            events.append((f,min(2,int(3*v)),x,y,force))
    def surface(frame,i):
        field=np.zeros((H-edge,W,3),'float32')
        for f,level,x,y,strength in events:
            age=i-f
            if age<0:break
            if age>=20:continue
            k=kernels[level][age]
            h,w=k.shape[0]//2,k.shape[1]//2
            at=y-h-edge
            region=field[at:at+2*h+1,x-w:x+w+1]
            if region.shape[0]:
                region+=strength*k[:len(region)]
        sx,sy,glow=cv.split(field)
        a=X[edge:];b=Y[edge:]
        drift=.59*np.sin(b*.28+a*.032+i*.18)+.47*np.cos(b*.58-a*.027+i*.21)
        sy+=drift*np.clip((W*.35-np.abs(a-W*.5))*.03,0,1)
        surface=cv.remap(frame,a+sx*mask,b+sy*mask,cv.INTER_LINEAR,borderMode=cv.BORDER_REFLECT)
        frame[edge:]=cv.add(surface,cv.merge([mask*glow]*3),dtype=cv.CV_8U)
        if not lower:
            # The pane itself is physically dark. Only its mirror image
            # is disturbed by the last larger drop.
            waves(frame,round(.441*W),round(.699*H),i/FPS-3.36,149,.142,18)
    return surface

def present(folder,shot,count,rng):
    src=read(folder/'final.jpg' if (folder/'final.jpg').exists() else folder/'0000.jpg')
    if shot==11: lit=read(folder/'lit.jpg')
    if shot in (5,11):surface=impacts(shot)
    if shot in (9,10):
        yield from cabin(folder,src,shot,count)
        return
    # A moving patch of haze over the ridgeline. Mask it to the sky and
    # distance bands, away from the building, foreground grass and water.
    mask=cv.resize(rng.standard_normal((13,28)).astype('float32'),(W+114,H),interpolation=cv.INTER_CUBIC)
    fog=np.clip((cv.cvtColor(src,cv.COLOR_BGR2GRAY).astype('float32')-48)/80,0,1)
    fog*=np.exp(-((Y/H-(.25 if shot==5 else .4))/.153)**2)
    for i in range(count):
        t=i/FPS
        if shot==11:
            fade=smooth((t-3.38)/.38)
            glow=.71*(1-fade)
            im=cv.addWeighted(lit,glow,src,1-glow,0)
        else: im=src.copy()
        if shot in (5,11):
            surface(im,i)
        elif shot==6:
            # Flex the meadow close to the lens. Leave the screen and posts alone.
            rect=np.s_[int(H*.72):,:]
            x,y=X[rect],Y[rect]
            sway=np.clip((y-H*.72)/131,0,1)*(np.sin(.018*x+.031*y+4*t)+.49*np.sin(x*.05+6*t))
            im[rect]=cv.remap(src,x+2.7*sway,y-.29*sway,cv.INTER_LINEAR,borderMode=cv.BORDER_REFLECT)
        shift=int(t*21)
        mist=(7+mask[:,shift:shift+W]*4)*fog
        im=cv.add(im,cv.merge([mist]*3),dtype=cv.CV_8U)
        im=rain(rng,t,im,.54 if shot==11 else 1)
        if shot==5:
            # First eight frames held for an exact match, then push in.
            im=move(im,zoom=1+.022*smooth((t-.33)/3))
        elif shot==6:
            im=move(im,zoom=1.034-.031*smooth(t/2))
        yield im


def rivulets(source,t):
    """A bead clings until surface tension gives, then collects smaller
    droplets. Sample the light through the gradient of each curved lens."""
    result=source.copy()
    # Start on rendered glass. Keep the mirror, dash and tag untouched.
    for left,top,speed,release in ((.265,.158,34,.18),(.696,.121,77,.08),
            (.782,.172,47,.71),(.153,.16,48,.04),(.323,.26,81,.84),
            (.885,.23,51,.3),(.597,.19,55,.27),(.726,.31,67,1.17),(.089,.195,68,.86)):
        a=max(0,t-release)
        if not a: continue
        p=left*90
        advance=1.05*a*a/(.3+a)+.051*sin(9*a+p)*min(a*2,1)
        down=speed*advance
        cx,cy=round(left*W),round(top*H)
        rect=np.s_[cy-9:cy+int(down)+13,cx-16:cx+21]
        x,y=X[rect]-cx,Y[rect]-cy
        v=np.maximum(0,y)
        path=1.18*np.sin(v*.087+p)+.41*np.sin(v*.234)+v*(.029*cos(p))
        h=x-path
        radius=2.5+1.52*smooth(down/49)+.33*cos(down*.1+p)
        # The thin trail refills in isolated beads as it drains.
        trail=np.clip((y+2)/4,0,1)*np.clip((down-y)/6,0,1)*np.exp(-np.abs(h)*.87)
        trail*=np.exp((y-down)*.014)*(.7+.22*np.sin(y*.46+p))
        body=np.maximum(0,1-(h**2+((y-down)*.72)**2)/radius**2)
        lens=cv.GaussianBlur(.16*trail+body,(5,5),.92)
        dx=cv.Sobel(lens,-1,1,0)*4.9
        dy=cv.Sobel(lens,-1,0,1)*11
        base=source[rect]
        seen=cv.remap(source,X[rect]-dx,Y[rect]-dy,cv.INTER_LINEAR)
        # Dark bottom rim and a small image of the overcast sky.
        light=1.86*dy-25*lens+np.maximum(0,dy-4)*3.4
        glass=cv.add(seen,cv.merge([light]*3),dtype=cv.CV_8U)
        result[rect]=cv.blendLinear(glass,cv.GaussianBlur(base,(9,9),2),1-.51*trail,.51*trail)
    return result

def cabin(folder,src,shot,count):
    """Reproject the close-up with a small physical baseline. The tag has
    its own Cycles cover pass so the lettering and cord move as a unit."""
    if shot==9:
        clean=read(folder/'clean.jpg')
        matte=cv.cvtColor(read(folder/'matte.png'),cv.COLOR_BGR2GRAY)
        matte=cv.GaussianBlur(matte,(3,3),.56)
    else:
        on=read(folder/'awake.jpg')
        depth=cv.imread(str(folder/'depth.png'),cv.IMREAD_UNCHANGED)
        assert depth.dtype==np.uint16
        z=.53-.26*cv.resize(depth.astype('float32')/65535,SIZE)
        # Align the nodal point with the front edge of the VHF housing.
        parallax=cv.GaussianBlur(.37/z-1,(9,9),2)
        keys=np.clip((X-W*.79)*.044,0,1)*np.clip((Y-H*.24)*.014,0,1)*np.clip((.62*H-Y)*.04,0,1)
    for i in range(count):
        t=i/FPS
        if shot==9:
            u=smooth((t+.35)/2.61)
            ang=.58*exp(-.6*t)*cos(t*7.38+.17)
            args=(4-9*u,0,1,ang,(.446,.067))
            mask=move(matte,*args)
            bg=rivulets(clean,t)
            im=cv.blendLinear(move(src,*args),bg,mask.astype('float32')/255,1-mask.astype('float32')/255)
            im=move(im,-20+47*u,-13*u,1.064+.051*u,.24-.39*u)
            # Focus comes from the end of the pier to the laminate.
            blur=2.22*(1-smooth(t/.41))
            if blur>.27: im=cv.GaussianBlur(im,(0,0),blur)
        else:
            u=smooth((t+.18)/3.44)
            starter=smooth(t/.14)-smooth((t-.85)/.41)
            vib=.92*starter+.24*smooth((t-.84)/.25)
            contact=smooth((t-.025)/.11)*(1-.28*starter+.095*starter*sin(43*t))
            bgr=cv.addWeighted(on,contact,src,1-contact,0)
            # Camera moves a few millimetres. Keys settle as the starter catches.
            ring=1.95*exp(-2.6*t)*sin(15*t)+vib*sin(51*t)
            im=cv.remap(bgr,X+parallax*(30*u-16)+keys*ring,Y+parallax*6*u,cv.INTER_LINEAR,borderMode=cv.BORDER_REFLECT)
            im=move(im,-20+46*u,-2+vib*sin(68*t),1.058+.034*u,.16-.25*u)
        yield im


def frames(shot,args):
    if shot==7:
        yield from map(aerial,range(COUNT[7]))
    elif shot==8 or shot==12:
        for i in range(COUNT[shot]): yield read(BASE/str(shot)/('%04d.jpg'%i))
    else:
        yield from develop(shot,args)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('shots',type=int,nargs='*')
    p.add_argument('--proof',action='store_true',help='Preview motion on a single proof. Never for assembly.')
    p.add_argument('--take',default='',help='Alternate shot folder, e.g. 3b')
    args=p.parse_args()
    for shot in args.shots or range(1,13):
        encode(shot,frames(shot,args),'-test' if args.proof else '')

if __name__=='__main__': main()
