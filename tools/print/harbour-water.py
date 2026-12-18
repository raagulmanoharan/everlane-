"""Print 72 exposures of the Keeper departure from the Cycles negatives.
Run with ordinary Python + Pillow, NumPy and SciPy after harbour.py.
A fixed lens, solid shoreline and foreground, a moving 3D hull and two
dispersive wave bands. Distances in metres, times in seconds, 24 fps.
"""
import os, sys, time
from pathlib import Path
import numpy as np
from numpy import exp, cos, sin, pi, sqrt, clip, maximum, minimum
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.fft import fftfreq, fft2, ifft2
from PIL import Image, ImageFilter, ImageDraw

out=Path('artifacts/print/8')
layers=out/'layers'
W=int(os.getenv('HARBOUR_W','1440'))
H=W*9//16
S=W/960
start=int(sys.argv[1]) if len(sys.argv)>1 else 0
stop=int(sys.argv[2]) if len(sys.argv)>2 else 72
rng=np.random.default_rng(4481)
def rgb(x):return np.array(x,dtype=np.float32)
def color(x):return np.asarray(x,dtype=np.float32)[...,None]
def image(a):return Image.fromarray(clip(a+.5,0,255).astype('u1'))
def read(path,size):
    im=Image.open(path)
    if im.size!=size:im=im.resize(size,Image.Resampling.LANCZOS)
    return rgb(im)
def layer(name,h=540):
    return read(layers/(name+'.png'),(W,round(h*S)))
def step(a,b,z):
    m=clip((z-a)/(b-a),0,1)
    return m*m*(3.-2.*m)
def blend(b,a,amount):return b+(a-b)*color(amount)
def sample(a,x,y,mode='nearest'):
    return map_coordinates(a,(y,x),order=1,mode=mode,prefilter=False)

pitch=.099
cp,sp=cos(pitch).astype('f'),sin(pitch).astype('f')
horizon=270-620*sp/cp
ny=round(240*S)
y,x=np.mgrid[:ny,:W].astype('f')/S
def halo(x,y,cx,cy,sx,sy):
    return exp(-((x-cx)/sx)**2-((y-cy)/sy)**2)

def fog_field(shape,grid,seed=0):
    g=np.random.default_rng(seed)
    vals=np.zeros(shape,'f')
    for j in range(6):
        a=g.normal(0,1,(grid[0]*2**j,grid[1]*2**j)).astype('f')
        vals+=np.asarray(Image.fromarray(a).resize(shape[::-1],Image.Resampling.BICUBIC))*2**(-j*.56)
    return vals

def skyline():
    # The game sky photograph, reframed so the same warm opening in the
    # cloud ceiling sits over the eastern promontory.
    texture=rgb(Image.open('public/assets/sky/belfast.webp').convert('L'))
    tone=sample(texture,1488+1.225*x,706+1.24*y)
    rough=fog_field((ny,W),(4,6),41)
    lum=86+.706*(tone-121)-.22*y+rough*5
    lum=clip(lum,40,152)
    sky=color(lum)+rgb((-13,1,12))
    light=halo(x,y,752,100,186,116)
    sky+=color(light)*rgb((75,38,12))
    sky+=color(halo(x,y,750,109,62,54))*rgb((72,54,36))
    sky=blend(sky,rgb((134,148,158)),step(47,189,y)*.83)
    for i in range(3):
        p=layer('ridge'+str(i),240)
        # A narrow tide line breaks up where the lowest rocks enter the sound.
        mask=p[...,3]/255*step([212,215,223][i],[211,214,221][i],y+rough*.47)
        raw=gaussian_filter(p[...,:3],(.73*S,.73*S,0))
        mask=gaussian_filter(mask,[1.27,1.,.49][i]*S)
        haze=[.51,.35,.18][i]
        cloud=step(.01,1.5,fog_field((ny,W),(8,4),22+i))
        mist=clip(haze+.22*step([100,118,142][i],220,y)+cloud*.087,.05,.946)
        face=blend(raw,color(raw[...,1]),.66)*.418+rgb((6,14,20))
        scatter=rgb((114,132,146))+color(light)*rgb((25,14,7))
        mountain=blend(face,scatter,mist)
        sky=blend(sky,mountain,mask)
        # Low ragged ribbons across the windward shelves.
        cloud_height=[98,135,174][i]-31*step(640,920,x)
        belt=exp(-((y-cloud_height+rough*3.5)/19)**2)
        sky=blend(sky,scatter,cloud*belt*.29)
    return gaussian_filter(sky,(.37*S,.37*S,0))

class Chop:
    """Directional gravity waves sampled as complex travelling Fourier modes."""
    def __init__(self,n,metres,wavelength,rms,direction):
        self.k=n/metres
        f=fftfreq(n,d=metres/n).astype('f')*2*pi
        ky,kx=np.meshgrid(f,f,indexing='ij')
        mag=maximum(sqrt(kx*kx+ky*ky),1e-4)
        self.omega=sqrt(9.81*mag)
        kp=2*pi/wavelength
        # Positive frequencies move predominantly along the channel.
        aim=(kx*np.cos(direction)+ky*np.sin(direction))/mag
        spectrum=exp(-1.25*(kp/mag)**2)/mag**4*(.054+maximum(0.,aim)**3)
        spectrum*=step(mag.max()*.65,mag.max()*.34,mag)
        weights=fft2(rng.normal(size=(n,n)).astype('f'))*sqrt(spectrum)
        self.weights=(weights*rms/np.std(ifft2(weights).real)).astype('complex64')
        self.gradient=1j*kx-ky
    def field(self,t):
        power=self.weights*exp(-1j*t*self.omega)
        # Real height field. Combining both derivatives in one complex FFT
        # preserves their phase while reducing per-frame allocations.
        h=ifft2(power).real.copy()
        slopes=ifft2(fft2(h)*self.gradient)
        return h,slopes.real.copy(),slopes.imag.copy()
    def cast(self,a,wx,wy):
        return sample(a,wx*self.k,wy*self.k,'grid-wrap')

begin=round(208*S)
end=round(398*S)
sy,sx=np.mgrid[begin:end,:W].astype('f')/S
ux,uy=(sx-480)/620,(270-sy)/620
forward=cp+uy*sp
down=maximum(sp-uy*cp,.009)
factor=8.07/down
px,py=ux*factor,forward*factor
depth=np.hypot(px,py)
mist=1.-exp(-depth/183)
detail=step(202,37,depth)
sun_x=.453
swell=Chop(384,173,20.2,.148,-1.99)
wavelet=Chop(320,41,2.69,.014,-1.16)
foam_texture=rng.normal(0,1,(384,384)).astype('f')
foam_texture=gaussian_filter(foam_texture,.57)

def wake(wx,wy,t):
    # Same 5.15 m/s fairway as the playable Keeper's boat. The Kelvin wedge
    # and two bands of turbulent water stay in world space as the hull passes.
    d=5.15*(t-1.5)
    x=wx+39.5+.972*d
    y=wy-125-.235*d
    aft=11.92+.972*x-.235*y
    side=.235*x+.972*y
    noise=sample(foam_texture,wx*3.97+t,wy*4.64+.53*t,'grid-wrap')
    drift=sample(foam_texture,wx*.94+.42*t,wy*1.82-.58*t,'grid-wrap')
    # Pulses trail the propeller and widen at different rates as they
    # meet cross chop. Phase follows the fluid instead of the boat.
    phase=2.59*t-.46*aft+.22*side+drift*.43
    broken=.76+.52*noise+.48*drift+.24*sin(phase)
    reach=step(-.1,2.4,aft)*step(69,10,aft)
    width=minimum(.85*aft,1.86+(.302+.027*sin(.62*phase))*aft)
    dist=np.abs(side+.58*drift+.34*sin(phase))-width
    edge=exp(-(dist/maximum(.41,.52+.036*aft))**2)*reach
    prop=step(20,25,aft)*step(81,22,aft)*exp(-(side/maximum(1.,2.5+.076*aft))**2)
    wash=step(0,2,aft)*step(23,9,aft)*step(1.6,0,np.abs(dist+.68))
    kelvin=(.5+.5*sin(dist*3.88+noise+.44*t))*step(0,2,aft)*step(5,-.4,abs(dist))
    foam=clip((edge*.93+prop*(.58+.27*sin(phase))+wash*.43+kelvin*.23)*broken,0,1)
    return foam

def sea(t,back):
    h,a,b=swell.field(t)
    h2,a2,b2=wavelet.field(t)
    # Intersect the viewing rays with the changing surface. Two depth
    # iterations give the waves their own foreshortening and occlusion.
    height=swell.cast(h,px,py)
    wx=px*(1.-height/8.07)
    wy=py*(1.-height/8.07)
    height=swell.cast(h,wx,wy)+wavelet.cast(h2,wx,wy)*detail
    wx=px*(1.-height/8.07)
    wy=py*(1.-height/8.07)
    dx=swell.cast(a,wx,wy)*(.37+.28*detail)+wavelet.cast(a2,wx,wy)*(.18+.41*detail)
    dy=swell.cast(b,wx,wy)*(.37+.28*detail)+wavelet.cast(b2,wx,wy)*(.18+.41*detail)
    # Reflected ray on the local normal, including Fresnel falloff and
    # a rough broad lobe around the warm patch of eastern sky.
    snell=maximum(.016,(down+ux*dx+forward*dy)/(1+dx*dx+dy*dy))
    rx=ux-2*snell*dx
    ry=maximum(.31,forward-2*snell*dy)
    rz=2*snell-down
    fresnel=.058+.942*clip(1-snell/np.sqrt(1+ux*ux+uy*uy),0,1)**5
    xx=S*(480+620*rx/ry)
    yy=S*(horizon-620*rz/ry)
    reflect=sample(back,xx,clip(yy,0,209*S))
    luma=(reflect*.53+23)*(.347+.653*fresnel)
    luma+=height*16
    water=color(luma)+rgb((-9,4,12))
    glint=exp(-((rx/ry-sun_x)/.078)**2-((rz/ry-.184)/.104)**2)
    sharp=exp(-((rx/ry-sun_x)/.039)**2-((rz/ry-.184)/.051)**2)
    silver=exp(-((sx-757)/49)**2-((rz/ry-.194)/.184)**2)
    water+=color(glint*91+sharp*143+silver*46)*rgb((1,.872,.768))
    # The beacon has finite distance. Project reflection rays back onto its
    # plane, then attenuate their specular component by unresolved roughness.
    strip=(slice(None),slice(round(300*S),round(514*S)))
    spread=clip(1.-wy[strip]/219.,0,1)
    tx=sx[strip]+(xx[strip]/S-sx[strip])*spread
    ty=463-sy[strip]+(yy[strip]/S+sy[strip]-2*horizon)*spread
    weight=sample(tower_mask,tx*S,ty*S)*spread
    water[strip]*=color(1.-weight*.32)
    water[strip]+=color(halo(tx,ty,410,49,10,8)*spread)*rgb((68,44,18))
    # Bow and stern are only evaluated in the angular extent of their wake.
    cut=(slice(0,round(76*S)),slice(round(94*S),round(643*S)))
    foam=wake(wx[cut],wy[cut],t)
    water[cut]=blend(water[cut],rgb((215,224,225)),foam)
    water=blend(water,rgb((96,116,131)),mist*.87)
    return gaussian_filter(water,(.39*S,.79*S,0)),height,dx,dy

def foreground():
    raw=layer('road')
    c=raw[...,:3].copy()
    alpha=raw[...,3]/255.
    # Preserve the wet highlights while holding the road a stop under the sky.
    luma=c[...,1]
    c=blend(c,color(luma)*rgb((.956,1.,1.014)),.134)
    c=c*rgb((.914,.916,.906))+rgb((3.5,5.,6.5))
    reds=clip(c[...,0]-.94*c[...,1]-35,0,145)
    glow=gaussian_filter(reds,3.3*S)
    c+=color(.42*glow)*rgb((1,.195,.036))
    # Recover the small-scale structure lost in Cycles denoising. The
    # aggregate is sampled at the identical 3 m repeat as the shaded surface.
    row=round(329*S)
    v,u=np.mgrid[row:H,:W].astype('f')/S
    factor=3.37/(sp-(270-v)/620*cp)
    east=(u-480)/620*factor
    north=(cp+sp*(270-v)/620)*factor
    verge=(north-9.93)*cos(.317)-(east-2.58)*sin(.317)
    road_only=step(1.87,1.81,verge)
    sill=np.interp(u,[470,479,525,561,566,604,611,726,735,763,773,791,803],
                      [350,395,429,424,443,443,427,408,422,422,396,384,332])
    road_only*=1.-step(470,483,u)*step(801,784,u)*step(sill+6,sill-4,v)
    road_only*=step(7,39,c[row:,:,1])
    grain=rgb(Image.open('public/assets/road-pbr/color.webp').convert('L'))
    sample_a=sample(grain,east*684,-north*684,'grid-wrap')
    sample_b=sample(grain,east*163,-north*163,'grid-wrap')
    grain=.29*(sample_a-gaussian_filter(sample_a,.97*S))+.178*(sample_b-gaussian_filter(sample_b,2.4*S))
    c[row:]+=color(gaussian_filter(grain,.276*S)*road_only*.524)
    # Tyres compress against the camber. Support a short flat contact patch,
    # then the wider, fainter occlusion of the axle and tread on wet asphalt.
    for cx,cy in ((748.2,420.6),(587.3,442.4)):
        a=u-cx
        d=v-cy+.129*a
        contact=exp(-((a/10.8)**4+(d/2.06)**2))
        tread=exp(-((a/18.8)**2+(d/4.42)**2))
        axle=exp(-(((a+4.4)/28.8)**2+((d+.9)/9.2)**2))
        occlusion=clip(.831*contact+.55*tread+.32*axle,0,.975)
        c[row:]=blend(c[row:],rgb((5,7,10)),occlusion)
    wet=np.zeros((H,W),'f')
    wet[row:]=road_only*step(22,70,c[row:,:,1])
    return c,color(alpha),wet

def beacon():
    rgba=layer('keeper')[:ny]
    c=rgba[...,:3]
    a=rgba[...,3]/255*step(234,231,y)
    c=gaussian_filter(c,(.38*S,.38*S,0))
    c=blend(c*.67+rgb((2,8,12)),rgb((96,115,128)),.22+.31*step(114,231,y))
    lit=(rgba[...,0]>171)&(a>.6)&(y<80)
    ly,lx=np.nonzero(lit)
    point=(lx.mean()/S,ly.mean()/S) if len(lx) else (411,44)
    print('Beacon',point,flush=True)
    spot=halo(x,y,*point,7.7,5.9)
    bloom=halo(x,y,*point,23,14)
    return c,a,lit,spot,bloom

def waterline(screen_x):
    # Project the near half-breadth of the hull at the ocean datum.
    u=(screen_x-480)/620
    along=(-39.5-u*125)/(.972+.235*u)
    d=125+.235*along-2.4
    return 270-620*(sp*d-8.07*cp)/(cp*d+8.07*sp)

def boat(frame,t,scene,height,dx,dy):

    cut=(slice(round(166*S),round(262*S)),slice(round(154*S),round(410*S)))
    target=scene[cut]
    ship=read(layers/f'boat{frame:02}.png',(target.shape[1],target.shape[0]))
    ys,xs=np.mgrid[:target.shape[0],:target.shape[1]].astype('f')/S
    yy=ys+166
    d=5.15*(t-1.5)
    sea_line=waterline(xs+154)
    k=np.rint((sea_line-horizon)*S).astype('i')
    j=np.rint((xs+154)*S).astype('i')
    local_height=height[k,j]
    edge=sea_line-local_height*4.7
    alpha=ship[...,3]/255*step(.69,-.31,yy-edge)
    hull=gaussian_filter(ship[...,:3],(.55*S,.55*S,0))
    hull=blend(hull*.915+rgb((0,6,10)),rgb((100,119,130)),.398)
    target[:]=blend(target,hull,alpha)
    # A broken reflection of the real ship stretches away from its waterline.
    cut=(slice(round(238*S),round(294*S)),slice(round(148*S),round(420*S)))
    slip=scene[cut]
    fy,fx=np.mgrid[:slip.shape[0],:slip.shape[1]].astype('f')/S
    h0=round(238*S)-begin
    xf=round(148*S)
    g=(slice(h0,h0+slip.shape[0]),slice(xf,xf+slip.shape[1]))
    v=fy+238-waterline(fx+148)+height[g]*4.7
    rx=(fx-6-11*dx[g])*S
    ry=(81.-v+dy[g]*68+height[g]*3.1)*S
    strength=sample(alpha,rx,ry)*step(-.1,1.,v)*step(39,2,v)*.36
    reflection=sample(hull[...,1],rx,ry)
    slip[:]=blend(slip,color(reflection*.71)+rgb((-4,3,9)),strength)
    # A short curling wave catches the stem and turns white against the hull.
    # It breaks up towards the transom and continues into the Kelvin wake.
    bx=480-620*(39.5+.972*(d+12.4))/(cp*(125+.235*(d+12.4))+sp*8.07)
    q=fx+148-bx
    eddy=sample(foam_texture,q*.67+t*12,fy*.79+t*6,'grid-wrap')
    surge=exp(-((q-7.4)/10.8)**2)
    curl=v+surge*(2.04+.69*sin(t*6.2)+eddy*.69)-.47
    lip=exp(-(curl/(.64+surge*1.15))**2)
    wind=step(-4,2,q)*step(126,17,q)
    snow=clip(lip*(.33+.68*surge)*wind*(.71+.64*eddy),0,.82)
    slip[:]=blend(slip,rgb((183,199,205)),snow)

def rain(frame):
    # Several depths of falling water. Streaks have fixed phase and speed
    # through the 1/48 second shutter instead of new positions each frame.
    light=Image.new('L',(W,H),0)
    draw=ImageDraw.Draw(light)
    t=frame/24
    gen=np.random.default_rng(1987)
    for count,scale,opacity in ((1040,.36,14),(476,.81,28),(115,1.36,32)):
        loc=gen.random((count,4))
        for u,v,size,k in loc:
            speed=(233+278*size)*scale
            x=((1000*u+t*speed*.239)%1000)-20
            y=((580*v+t*speed)%580)-20
            length=1.05+speed/48
            draw.line((x*S,y*S,(x+length*.239)*S,(y+length)*S),fill=int(opacity*(.28+.72*k)),width=max(1,round(scale*.78*S)))
    return rgb(light.filter(ImageFilter.GaussianBlur(.35*S)))/255.

def ripple(frame,wet):
    # The nearest puddles retain small expanding highlights from the rain.
    # Ellipse eccentricity follows the downward viewing angle on the road.
    mask=Image.new('L',(W,H),0)
    draw=ImageDraw.Draw(mask)
    local=np.random.default_rng(614+frame//72)
    for x,y,t,size in local.random((853,4)):
        age=(frame+113*t)%113
        if age>=9:continue
        x*=W
        y=H-y*168*S
        radius=S*(.46+.52*age)*(.73+size*.59)
        shrink=radius*(y/S-horizon)/620
        draw.ellipse((x-radius,y-shrink,x+radius,y+shrink),outline=round(34*(1-age/9)))
    return rgb(mask.filter(ImageFilter.GaussianBlur(.46*S)))*wet

if __name__=='__main__':
    road,alpha,wet=foreground()
    coast=skyline()
    light,mask,filament,spot,bloom=beacon()
    tower_mask=gaussian_filter(mask,2.8*S)
    reflected=gaussian_filter(coast[...,1],6*S)
    shore=step(210,222,sy)
    bank=fog_field((ny,W+round(57*S)),(6,4),83)
    bank=step(-.55,1.77,bank)
    fall=exp(-((y-192+17*sin(x*.013))/28)**2)*.136
    yy,xx=np.mgrid[:H,:W].astype('f')/S
    vignette=1.-.097*(((xx-480)/480)**2+((yy-266)/268)**2)
    for frame in range(start,stop):
        clock=time.monotonic()
        t=frame/24
        sea_rgb,h,dx,dy=sea(t,reflected)
        canvas=np.zeros((H,W,3),'f')
        canvas[begin:end]=sea_rgb
        canvas[:begin]=coast[:begin]
        canvas[begin:ny]=blend(coast[begin:ny],sea_rgb[:ny-begin],shore[:ny-begin])
        bank_t=sample(bank,(x+52.-t*16)*S,y*S)
        canvas[:ny]=blend(canvas[:ny],rgb((135,150,161)),bank_t*fall)
        canvas[:ny]=blend(canvas[:ny],light,mask)
        lamp=.46+.54*exp(-((t-1.89)/.462)**2)
        canvas[:ny]+=color((spot*.78+bloom*.49)*lamp)*rgb((84,64,37))
        canvas[:ny][filament]=rgb((156,131,99))+lamp*rgb((91,83,71))
        canvas[:ny]+=color(spot**2*lamp)*rgb((65,54,38))
        boat(frame,t,canvas,h,dx,dy)
        canvas+=alpha*(road-canvas)
        canvas+=color(ripple(frame,wet))
        canvas=blend(canvas,rgb((202,214,218)),rain(frame))
        canvas*=color(vignette)
        image(canvas).save(out/f'{frame:04}.jpg',quality=96,subsampling=0)
        print(frame,round(time.monotonic()-clock,2),flush=True)
