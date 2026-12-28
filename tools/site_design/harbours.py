"""Mere County marine and scientific installations, site-local metres, Y up.

The four assemblies use the existing county finish. Reserve .98 on the
alloy channel for practical lamps, never for bare metal. All landscape
fittings share the same daytime grain, rain response and snow as the sites.
"""
from math import cos, sin, tau, sqrt
from random import Random

from kit import beam, box, cyl, group, panel, path, ring, rod

# Low-level clearances in the same frame, [x,y,z,w,h,d]. Boats and flooded
# buildings are behind existing water barriers. Other objects have footings
# well clear of every surveyed aisle and lookout.
BOUNDS = {
    'keeper_pier': [],
    'reservoir_steps': [[x, 1.92, -21.7, 7.4, 4.66, 4.2] for x in (-27, -45)],
    'north_observatory': [[24, 1.6, -34, 13, 4.0, 12]],
    'relay_garden': [[23, 2.45, -26, 17, 5.4, 12]],
}

STEEL = dict(metal=.51, rough=.53)
PAINT = dict(metal=.16, rough=.58)
GLASS = dict(metal=.12, rough=.25)
LIT = dict(metal=.98, rough=.41)
iron, rubber, gunmetal = 0x434843, 0x1A2425, 0x555D5C
zinc, bone, cream = 0x929D9B, 0xC6BEB0, 0xEBE3CD
oxide, orange, brass = 0x873D28, 0xDC6132, 0xA37B43
blue, marine, glass = 0x235374, 0x41736F, 0x1C333E
sides = (-1, 1)


def _wire(a, b, sag, radius, color=iron, spans=5):
    line = []
    for i in range(spans+1):
        f=i/spans
        x,y,z=(u+(v-u)*f for u,v in zip(a,b))
        line.append((x,y-4*f*(1-f)*sag,z))
    path(line,radius,color,n=5)


def _rail(a, b, count, h=.98, color=iron):
    x,y,z=a
    u,v,w=b
    for i in range(count+1):
        f=i/count
        box(x+(u-x)*f, y+(v-y)*f+h*.5, z+(w-z)*f, .061,h,.061,color,**STEEL)
    for k in (.49,1):
        beam((x,y+h*k,z),(u,v+h*k,w),.061,.061,color,**STEEL)


def _hull():
    """Netter, transom aft. Red anti-fouling stripe runs below galv rubbing strip."""
    stations = [(-13,3.20,3.71),(-11,3.98,3.66),(-7,4.06,3.57),
                (-1,4.11,3.56),(4,4.03,3.79),(7.8,3.62,4.19),
                (10.6,2.48,4.63),(12.5,1.12,4.97),(13.6,.11,5.15)]
    rng = Random(2441)
    def strip(a, side):
        x,r,h=a
        stem=max(x-7,0)*.29
        return [(x-stem*2,-1.7,side*r*.66),
                (x-stem,1.01,side*r*.91),
                (x-stem*.9,1.19,side*r*.922),
                (x,h-.27,side*r),
                (x,h,side*r)]
    for a,b in zip(stations,stations[1:]):
        for s in sides:
            p,q=strip(a,s),strip(b,s)
            for i,tint in enumerate((0x9D3824,0x191F24,blue,cream)):
                face=[p[i],p[i+1],q[i+1],q[i]]
                panel(face if s<0 else face[::-1],tint,**PAINT)
            beam(p[2],q[2],.155,.123,rubber)
            beam(p[4],q[4],.157,.14,iron,**STEEL)
            mid=tuple((u+v)*.5 for u,v in zip(p[4],q[4]))
            for t in [.0,.5]:
                here=mid if t else p[4]
                rod(here,(here[0],here[1]+.88,here[2]),.038,oxide,n=5)
            for dy in (.43,.88):
                beam((p[4][0],p[4][1]+dy,p[4][2]),(q[4][0],q[4][1]+dy,q[4][2]),.047,.05,gunmetal)
            if a[0]<6:
                for _ in range(5):
                    t=rng.random()*.87
                    x,y,z=(u+(v-u)*t for u,v in zip(p[3],q[3]))
                    L=rng.uniform(.15,1.14)
                    w=rng.uniform(.022,.105)
                    # Follow the tumblehome, including at the foot of each drip.
                    panel([(x,y,z+s*.019),(x+w,y,z+s*.019),
                           (x+w*.47,y-L,z+s*(.023-.052*L))][::s],rng.choice((0x64412F,0x714636,0x849099)))
        panel([strip(a,-1)[4],strip(a,1)[4],strip(b,1)[4],strip(b,-1)[4]],0x676358)
    for end,s in ((stations[0],1),(stations[-1],-1)):
        p,q=strip(end,-1),strip(end,1)
        for i,tint in enumerate((0x87311F,rubber,blue,bone)):
            panel([p[i],q[i],q[i+1],p[i+1]][::s],tint)
    for s in sides:
        # Tyres hanging from the top rail are sacrificial fenders.
        for x,r,edge in ((-9.6,4.05,3.64),(-2.9,4.11,3.56),(3,4.06,3.75),(7,3.73,4.12)):
            z=s*(r+.14)
            ring(x,2.59,z,.59,.138,rubber,n=13,axis='z',sides=5)
            for n in sides:
                beam((x+n*.24,3.1,z),(x+n*.44,edge,s*r),.063,.066,0xA99768)


def _wheelhouse():
    with group(3.1,0,0):
        box(0,4.61,0,7.87,2.12,6.35,0xB04D30,bevel=.08,**PAINT)
        box(.02,5.46,0,7.93,.54,6.45,bone,**PAINT)
        box(.1,5.77,0,8.48,.20,7.24,iron,**STEEL)
        box(.10,6.32,0,7.66,1.05,6.13,cream,**PAINT)
        box(.1,7.34,0,7.75,1.35,6.20,iron)
        box(.12,8.10,0,8.16,.33,6.72,cream,bevel=.075,**PAINT)
        box(.12,8.31,0,8.55,.13,7.10,iron,**STEEL)
        for s in sides:
            # Lit chart table in an empty wheelhouse.
            for i in range(6):
                x=-3.11+i*1.29
                warm=s<0 and i in (3,4)
                box(x,7.39,s*3.118,1.12,1.09,.069,
                    0xF7BC69 if warm else (0x203844 if i%2 else 0x344B4C),**(LIT if warm else GLASS))
                box(x+.616,7.39,s*3.17,.126,1.23,.11,bone)
                if i==4:
                    beam((x-.48,6.87,s*3.23),(x+.08,7.45,s*3.23),.034,.042,iron)
            for j in range(4):
                z=(j-1.5)*1.49
                box(.1+s*3.89,7.4,z,.11,1.13,1.33,glass,**GLASS)
                box(.1+s*3.96,7.4,z+.71,.126,1.23,.11,cream)
            for x in (-2,-.37,1.26,2.89):
                rod((x,4.76,s*3.16),(x,4.76,s*3.26),.355,bone,n=9)
                rod((x,4.76,s*3.23),(x,4.76,s*3.28),.268,glass,n=9,**GLASS)
            _rail((-4,5.84,s*3.49),(4.14,5.84,s*3.49),5,.79,oxide)
            box(.1,6.83,s*3.1,7.74,.11,.17,cream,**PAINT)
            box(3.79,8.59,s*3.04,.63,.41,.61,iron)
            box(3.89,8.59,s*3.35,.44,.24,.08,0xE73C25 if s<0 else 0x3C9F7D,**LIT)
            for x in (-4.56,-4.02):
                beam((x,3.57,s*3.29),(x,6.53,s*3.29),.076,.076,zinc)
            for y in range(8):
                box(-4.29,3.75+y*.3,s*3.29,.54,.05,.085,zinc)
        # Exhaust flue, air intake and the folded emergency liferaft.
        for s in sides:
            cyl(-2.61,9.63,s*1.55,.40,2.72,oxide,10)
            cyl(-2.61,10.75,s*1.55,.424,.77,iron,10)
            cyl(-2.61,11.27,s*1.55,.56,.111,iron,10)
        box(-.95,8.68,-2.35,2.1,.7,.90,bone,bevel=.26)
        for x in (-1.66,-.25):
            box(x,8.68,-2.35,.13,.74,.95,orange)
        cyl(.23,12.5,0,.22,8.4,cream,n=9,top=.122,**PAINT)
        for y,w in ((11.3,6.67),(14.12,4.09),(15.94,1.52)):
            box(.23,y,0,.15,.14,w,zinc,**STEEL)
            for s in sides:
                beam((.23,y-1.1,0),(.23,y,s*w*.39),.068,.074,iron)
                _wire((.23,y,s*w*.48),(.23,y-2.3,s*.24),.41,.028)
        cyl(.23,16.91,0,.187,.46,0xFFC27C,n=8,**LIT)
        cyl(2.26,9.23,.06,.132,1.75,zinc,8)
        box(2.26,10.12,.06,3.1,.39,.37,cream,yaw=.22)
        rod((3.64,8.37,-1.82),(4,13.9,-2.2),.035,iron,5)


def keeper_pier():
    """Small stern trawler alongside a pair of dolphins west of the jetty."""
    with group(-19,-2.4,-6,.125):
        _hull()
        _wheelhouse()
        # Frame, two falls, three net drums and a caged work light.
        for s in sides:
            for x in (-11.7,-8.7):
                beam((x,3.64,s*3.16),(-11.1,10.73,s*2.92),.25,.26,oxide,**PAINT)
                beam((x,3.64,s*3.16),(-9.82,5.55,s*3.06),.122,.15,iron)
            beam((-9.41,6.85,s*3.09),(-7.03,13.77,s*2.94),.19,.19,iron)
            _wire((-7.03,13.77,s*2.94),(3.33,14.12,s*1.85),1.04,.041)
            _wire((-7.03,13.77,s*2.94),(-11.1,10.73,s*2.92),.36,.037)
            _wire((3.33,15.94,s*.64),(11.94,5.36,s*1.28),.31,.038)
            for x in (-7.8,-4.35):
                box(x,4.28,s*2.91,.92,1.64,.61,oxide,**PAINT)
            for dx in (0,1.48):
                box(-9.8+dx,5.25,s*3.12,.25,.62,.26,bone)
        box(-11.1,10.73,0,.34,.31,6.53,oxide,**PAINT)
        box(-7.03,13.77,0,.24,.19,6.22,iron)
        _wire((-6.96,13.77,.04),(-6.87,12.15,.04),.04,.054)
        cyl(-6.87,11.96,0,.45,.30,iron,n=10,top=.14)
        cyl(-6.87,11.59,0,.251,.46,0xFFB960,n=9,**LIT)
        for z in (-1.83,0,1.83):
            rod((-11.1,10.7,z),(-11.1,10.4,z),.09,iron)
            box(-11.1,10.18,z,.84,.88,.45,zinc)
            _wire((-11.1,10.18,z),(-7.8,4.9,z),.15,.054)
        for x in (-7.8,-4.35):
            rod((x,4.88,-2.96),(x,4.88,2.96),1.11,marine,n=14)
            for i in range(7):
                z=(i-3)*.88
                rod((x,4.88,z-.065),(x,4.88,z+.065),1.23,gunmetal,n=12)
        # Bow fairleads and hawser.
        for z in (-1.05,1.05):
            cyl(11.34,5.01,z,.19,.74,iron,8)
            cyl(11.34,5.42,z,.29,.15,rubber,8)
        # Stack of weathered fish boxes behind the chart room.
        for i in range(4):
            for j in range(2+(i%2)):
                x=-3.14+(i%2)*1.39
                z=1.5*(i//2)-1.9
                box(x,3.86+j*.62,z,1.32,.54,1.32,(bone,orange,blue)[(i+j)%3])
                box(x,4.145+j*.62,z,1.37,.096,1.37,0x8D835E)
    for x,z,b in ((-34,-8,(-30.0,1.33,-7.68)),(-4.78,-10,(-7.92,2.88,-8.42))):
        cyl(x,-4.77,z,.42,15,0x483930,n=10)
        for y in (-1.13,.16,2.03,2.51):
            cyl(x,y,z,.49,.146,gunmetal,n=10,**STEEL)
        cyl(x,2.76,z,.44,.09,bone,n=10)
        for i in range(3):
            ring(x,1.76+i*.112,z,.467,.059,0xA49364,n=11,sides=4)
        _wire((x,1.89,z),b,.41,.056,0xA89466)


def _cottage(x,z,level,w,d,yaw,seed):
    """Slate roofs and stone stacks. Low windows disappear into still water."""
    rng=Random(seed)
    h=.31*w
    with group(x,level,z,yaw):
        # Masonry continues down to the surveyed basin floor at -16.
        lower=-16.25-level
        box(0,lower/2,0,w,-lower,d,0x8D8676)
        for s in sides:
            panel([(-w/2,0,s*d/2),(w/2,0,s*d/2),(0,h,s*d/2)][::s],0x928C78)
            for y in (-.95,-.12):
                box(0,y,s*(d/2+.028),w,.093,.084,0x575D55)
            for j in (-.29,.29):
                xx=j*w
                zz=s*(d/2+.087)
                box(xx,-1.04,zz,1.26,1.78,.11,0x424543)
                box(xx,-1.04,zz+s*.08,1.06,1.6,.073,0x1B2D31,**GLASS)
                box(xx,-1.04,zz+s*.14,.073,1.62,.047,bone)
                box(xx,-1.04,zz+s*.14,1.07,.075,.047,bone)
            box(0,.93,s*(d/2+.046),1.23,1.55,.1,gunmetal)
            box(0,.98,s*(d/2+.116),.96,1.23,.056,0x1A282C,**GLASS)
            box(0,.982,s*(d/2+.164),.078,1.23,.034,bone)
            box(0,.18,s*(d/2+.135),1.51,.12,.31,0x6B7067)
            # Raked verge coping and projecting eaves.
            for f in sides:
                beam((0,h+.15,f*(d/2+.22)),(s*(w/2+.27),.034,f*(d/2+.22)),.17,.196,0x626866)
            roof=w/2+.31
            box(s*roof,-.11,0,.19,.22,d+.39,iron)
            for yy in (-.24,-1.67):
                box(s*(w/2+.025),yy,0,.082,.10,d,0x575C56)
            for p in (-.33,0,.33):
                zz=p*d
                box(s*(w/2+.06),-1.14,zz,.15,1.62,1.35,0x464740)
                box(s*(w/2+.15),-1.14,zz,.063,1.49,1.12,0x1C323A,**GLASS)
                box(s*(w/2+.21),-1.14,zz,.07,1.41,.071,0x8C9284)
                box(s*(w/2+.21),-1.11,zz,.07,.078,1.13,0x8C9284)
                box(s*(w/2+.15),-.31,zz,.31,.19,1.54,0xBEB597)
            # Staggered courses catch water and collect moss in the laps.
            rows=11 if seed==209 else 8
            for i in range(rows):
                def point(t,u):
                    return (s*roof*t,.078+h*(1-t),u)
                lo=i/rows
                hi=(i+1)/rows
                depth=d+.42
                jitter=.16 if i%2 else 0
                for j in range(6):
                    a=-depth*.5+j*depth/6+(jitter if j else 0)
                    b=-depth*.5+(j+1)*depth/6+(jitter if j<5 else 0)
                    tint=rng.choice((0x434F58,0x555E63,0x4F565B,0x626B6C,0x525D64,0x5E665B))
                    panel([point(lo,a),point(lo,b),point(hi,b),point(hi,a)][::s],tint)
                    if rng.random()<.18 and seed==209:
                        t=rng.uniform(lo,hi)
                        u=rng.uniform(a,b)
                        xx,yy,zz=point(t,u)
                        box(xx,yy+.027,zz,.21,.086,.38,0x818242)
                beam(point(hi,-depth/2),point(hi,depth/2),.06,.055,0x383E42)
        beam((0,h+.114,-d/2-.26),(0,h+.114,d/2+.26),.22,.28,0x5A6066)
        for p in ((-.33,.36) if seed%2 else (-.34,)):
            zc=p*d
            box(.0,h+.54,zc,1.4,2.41,1.04,0x777364)
            for i in range(4):
                box(0,h+.41+i*.29,zc,1.44,.053,1.08,0x565750)
            box(0,h+1.72,zc,1.65,.21,1.26,0x64675D)
            for xx in (-.41,0,.41):
                cyl(xx,h+2.13,zc,.166,.66,0xA65C43,9,top=.138)
                cyl(xx,h+2.41,zc,.187,.122,0x783C2F,9)
                cyl(xx,h+2.48,zc,.122,.033,rubber,9)
        # A television aerial still faces the relay.
        box(.43,h+.98,-d*.33-.64,.06,4.11,.059,zinc)
        beam((.43,h+2.93,-d*.33-1.71),(.43,h+2.93,-d*.33+.56),.039,.04,zinc)
        for k in range(6):
            box(.43,h+2.96,-d*.33-1.64+k*.42,.73+.16*k,.044,.041,zinc)


def _manifold(x):
    """Three standpipes with flanged bends and cut-off handwheels."""
    with group(x,0,-21.7):
        box(0,-.33,0,7.4,1.18,4.2,0x777976)
        box(0,.23,0,7.45,.16,4.25,0x9C998D)
        for i in (-1,0,1):
            xx=i*2.28
            cyl(xx,1.88,0,.54,3.22,marine,14,**PAINT)
            for y in (.44,1.19,2.33,3.33):
                cyl(xx,y,0,.692,.17,0x405D58,14,**PAINT)
                for k in range(4):
                    a=tau*k/4
                    cyl(xx+.616*cos(a),y+.1,.616*sin(a),.061,.095,oxide,5)
            rod((xx,3.43,-.44),(xx,3.43,2.34),.557,marine,14,**PAINT)
            rod((xx,3.43,.75),(xx,3.43,.98),.677,gunmetal,14)
            rod((xx,1.8,-1.07),(xx,1.8,-.41),.123,zinc,9)
            box(xx,1.8,-.5,.78,1.01,.54,gunmetal,bevel=.065)
            ring(xx,1.8,-1.06,.644,.075,0xC74C2B,n=16,axis='z',sides=5,**PAINT)
            for k in range(5):
                a=k*tau/5
                beam((xx,1.8,-1.06),(xx+.64*cos(a),1.8+.64*sin(a),-1.06),.068,.067,oxide)
        box(0,4.41,1.64,7.42,.18,1.29,zinc,**STEEL)
        for s in sides:
            beam((s*3.45,4.33,1.09),(s*3.45,3.26,2.25),.11,.107,oxide)
        box(.0,4.23,1.33,3.2,.21,.18,gunmetal)
        box(.0,4.19,1.22,2.87,.081,.06,0xFFE1A2,**LIT)


def reservoir_steps():
    """The roofline of a drowned street is visible from the east service lane."""
    for x in (-27,-45):
        _manifold(x)
    _cottage(56,31,-1.21,11.4,16.7,1.06,209)
    _cottage(84,52,-1.95,9.83,14.3,.47,327)
    _cottage(42,74,-2.07,9.8,13.6,1.14,134)
    # One span remains. Old hardwood poles reach the bed, ceramic heads
    # and the broken end of a cable still clear of the water.
    for x,z,h in ((76,24,3.41),(90,39,3.01)):
        cyl(x,(h-16.25)/2,z,.185,16.25+h,0x574D40,n=9,top=.119)
        for y in (h-.71,h-.17):
            box(x,y,z,2.61,.141,.128,0x73634F,yaw=.76)
            for s in sides:
                cyl(x+s*.783,y+.19,z-s*.746,.084,.34,bone,n=8)
    for s in sides:
        x,z=s*.783,-s*.746
        _wire((76+x,3.53,24+z),(90+x,3.13,39+z),.83,.028)
    _wire((76.783,2.89,23.254),(75.66,-5.1,19),1.93,.033)


def _gallery(x,y,z,r,count):
    def pt(i,h):
        a=i*tau/count
        return x+r*sin(a),y+h,z-r*cos(a)
    for i in range(count):
        beam(pt(i,0),pt(i,1.04),.056,.057,gunmetal,**STEEL)
        for h in (.5,1.04):
            beam(pt(i,h),pt(i+1,h),.063,.066,gunmetal,**STEEL)


def _shutter():
    """Sector construction allows a true opening with a darker inner skin."""
    radius=5.14
    spring=7.2
    width=.415
    sectors=28
    courses=10
    def point(i,j,offset=0):
        a=width+(tau-2*width)*i/sectors
        b=j*(tau/4-.049)/courses
        r=radius+offset
        return (r*cos(b)*sin(a),spring+r*sin(b),-r*cos(b)*cos(a))
    for i in range(sectors):
        for j in range(courses):
            v=[point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)]
            tint=(0xB8B8AA,0xB0B2AA,0xAAB3AF,0xABB0B1)[(5*i+j//3)%4]
            panel(v,tint,**PAINT)
            v=[point(i,j,-.09),point(i,j+1,-.09),point(i+1,j+1,-.09),point(i+1,j,-.09)]
            panel(v[::-1],0x333B3B)
            # Flat seams on rolled zinc gores instead of a heavy steel grid.
            if i>0 and i%2==0:
                beam(point(i,j,.02),point(i,j+1,.02),.054,.043,0x777B73)
            if j in (2,5,8):
                beam(point(i,j,.015),point(i+1,j,.015),.047,.039,0x828F89)
    for i in (0,sectors):
        for j in range(courses):
            beam(point(i,j),point(i,j+1),.274,.233,gunmetal,**STEEL)
            beam(point(i,j,.156),point(i,j+1,.156),.147,.093,zinc,**STEEL)
    cyl(0,spring+radius,0,.44,.12,gunmetal,14)
    # The open shutter parks behind the cap.
    for j in range(4):
        beam(point(0,courses-j,-.22),point(sectors,courses-j,-.22),.115,.143,iron)


def _refractor():
    # A split bronze yoke and counterbalanced refractor, declining to the left
    # of the big dome from the driver's approach.
    cyl(0,7.47,.21,.83,.84,gunmetal,16)
    rod((-1.28,8.27,0),(1.28,8.27,0),.46,brass,16)
    for s in sides:
        box(s*.91,7.88,.0,.29,1.35,.94,brass,bevel=.108,**STEEL)
        beam((s*.91,7.34,1.34),(s*.91,8.27,0),.21,.20,oxide)
        rod((s*1.16,8.27,0),(s*1.34,8.27,0),.57,iron,18)
        rod((s*1.34,8.27,0),(s*1.4,8.27,0),.43,brass,18)
    # Optical axis sits just above the base of the open shutter.
    tilt=.426
    def p(t,dx=0,dy=0):
        return (dx,8.27+sin(tilt)*t+cos(tilt)*dy,-cos(tilt)*t+sin(tilt)*dy)
    rod(p(-2.41),p(7.68),.52,0xD9C799,22,top=.75,**PAINT)
    for t,rad,width,color in [(-2.33,.58,.32,iron),(-.67,.63,.18,brass),
                             (.69,.67,.18,brass),(3,.71,.2,iron),(5.52,.8,.19,iron),
                             (6.04,.81,.16,brass),(7.18,.87,.83,0xC6B58C),(7.71,.87,.28,iron)]:
        rod(p(t-width*.5),p(t+width*.5),rad,color,22,**STEEL)
    rod(p(7.85),p(7.87),.711,0x0D1A20,24,**GLASS)
    rod(p(7.86),p(7.89),.591,0x173948,24,**GLASS)
    for t in (1.91,5.84):
        rod(p(t,0,-.65),p(t,0,-1.03),.119,iron)
    rod(p(1.63,0,-1.01),p(6.25,0,-1.01),.161,brass,12)
    rod(p(5.89,0,-1.01),p(6.41,0,-1.01),.224,iron,12)
    rod(p(1.66,0,-1.01),p(1.81,0,-1.01),.221,gunmetal,12)
    rod(p(-2.9),p(-2.47),.21,zinc,8)


def north_observatory():
    """Transit house at the east edge of the summit court."""
    rng=Random(573)
    with group(24,0,-34):
        for x,z,w,d in ((.675,0,11.65,12),(-5.825,1.08,1.35,9.84)):
            box(x,-.67,z,w,3.08,d,0x6C716B)
            box(x,.86,z,w,.24,d,0x90918A)
        cyl(0,3.44,0,4.93,5.27,0xABA697,40)
        for y,r,h,tint in ((1.16,5.11,.39,0x646E6D),(2.1,4.99,.19,zinc),
                           (5.10,4.99,.21,0x9F9C90),(6.11,5.68,.26,gunmetal),
                           (6.54,5.07,.72,0x80796B),(6.97,5.21,.42,gunmetal)):
            cyl(0,y,0,r,h,tint,40)
        for i in range(16):
            with group(0,0,0,i*tau/16):
                box(.87,3.65,-4.86,.087,4.59,.113,0x757B77,**STEEL)
                box(.87,1.47,-4.87,.18,.81,.16,0x555957)
                beam((0,5.21,-4.91),(0,6.05,-5.57),.132,.131,iron)
                for _ in range(3):
                    stain=rng.uniform(.31,.91)
                    box(rng.uniform(-.61,.61),5.95-stain*.5,-4.927,.085,stain,.062,
                        rng.choice((0x9B9984,0x878575,0x898576)))
                if i in (0,3,6,9,12,14):
                    box(0,3.71,-4.941,1.27,1.94,.22,0xD6CBB2)
                    box(0,3.71,-5.063,1.03,1.77,.07,iron)
                    for s in sides:
                        for k in range(3):
                            warm=i in (0,12)
                            box(s*.235,3.71+.54*(k-1),-5.112,.407,.48,.028,
                                0xE5AD68 if warm else glass,**(LIT if warm else GLASS))
                    box(0,2.71,-5.044,1.47,.13,.38,0x6E756D)
                if i==15:
                    box(.01,2.41,-4.93,1.62,2.86,.23,iron)
                    box(.01,2.41,-5.08,1.39,2.66,.08,0x476465)
                    box(-.41,2.26,-5.17,.34,.08,.12,brass)
                    box(.01,3.99,-5.10,2.13,.133,.68,gunmetal)
                    box(0,3.87,-5.24,.42,.124,.11,0xFFC783,**LIT)
        _gallery(0,6.23,0,5.49,26)
        # The service stair folds inside the same square perimeter as the footing.
        for i in range(6):
            h=(i+1)*.162
            box(-5.825,(h-1.6)*.5,-5.82+i*.36,1.35,1.6+h,.36,0x828880)
        for x in (-6.31,-5.25):
            beam((x,1.23,-5.9),(x,2.07,-3.83),.071,.071,gunmetal)
            box(x,.706,-5.9,.072,1.105,.07,gunmetal)
        box(-5.25,1.51,-3.84,.077,1.13,.076,gunmetal)
        for s in sides:
            x=s*6.31
            front=-5.67 if s>0 else -3.84
            for z in (front,-2.7,0,2.9,5.67):
                box(x,1.51,z,.077,1.13,.076,gunmetal)
            box(x,2.07,(5.67+front)*.5,.069,.071,5.74-front,gunmetal)
        with group(0,0,0,-.54):
            _shutter()
            _refractor()


def _antenna_mount(x,y,z,yaw,diameter):
    """Shallow microwave reflector, three-arm receiver feed, and azimuth yoke."""
    with group(x,y,z,yaw):
        r=diameter*.5
        def pt(a,k):
            d=r*k
            # Tilt up ca. twelve degrees.
            return (d*cos(a),d*sin(a)*.98+.2*r*.28*k*k,d*sin(a)*.2-.98*r*.28*k*k)
        count=20
        for j in range(count):
            a,b=tau*j/count,tau*(j+1)/count
            for k in range(4):
                p=[pt(a,k/4),pt(b,(k+1)/4),pt(a,(k+1)/4)] if k==0 else [
                    pt(a,k/4),pt(b,k/4),pt(b,(k+1)/4),pt(a,(k+1)/4)]
                panel(p,(0xDCDCCA,0xC9CDBC,0xD5D6C9)[j%3])
                panel([(u,v,w+.051) for u,v,w in p[::-1]],0x8E9896)
            beam(pt(a,1),pt(b,1),.096,.096,0xA6AEAA)
            if j%2==0:
                u,v,w=pt(a,.93)
                beam((0,0,.46),(u,v,w+.072),.09,.074,zinc,**STEEL)
        for i in range(3):
            a=i*tau/3+.55
            beam(pt(a,.94),(0,r*.15,-r*.82),.056,.055,iron)
        rod((0,r*.15,-r*.88),(0,r*.11,-r*.57),.15,gunmetal,10,top=.26)
        rod((0,0,.03),(0,0,.83),.45,zinc,12)
        box(0,0,.73,1.2,1.4,.46,gunmetal)
        for s in sides:
            beam((s*.38,0,.82),(s*.38,-1.71,1.6),.126,.126,oxide)
            beam((s*.38,0,.82),(s*.38,1.07,1.58),.126,.126,oxide)


def _transmitter():
    """Four-legged oxide tower with walked platforms and tuned aerials."""
    def radius(t):
        return 3.3-.127*t
    for j in range(6):
        h0,h1=j*3,(j+1)*3
        r0,r1=radius(h0),radius(h1)
        for i in range(4):
            with group(0,0,0,i*tau/4):
                beam((-r0,h0,-r0),(-r1,h1,-r1),.255,.273,0x9B4932,**PAINT)
                box(0,h0,-r0,2*r0,.153,.16,0x813F32,**PAINT)
                for s in sides:
                    beam((s*r0,h0,-r0),(-s*r1,h1,-r1),.113,.102,0x824733,**PAINT)
                box(-r0,h0,-r0,.52,.44,.39,0x743928,**PAINT)
    for s in sides:
        for t in sides:
            box(s*3.3,.18,t*3.3,.92,.43,.92,zinc)
    for h in (6.,15.,18.):
        r=radius(h)+.91
        box(0,h,0,2*r,.21,2*r,gunmetal)
        for i in range(4):
            with group(0,0,0,i*tau/4):
                _rail((-r,h+.12,-r),(r,h+.12,-r),3,.94,zinc)
                for s in sides:
                    beam((s*(r-.24),h,-r),(s*(r-.73),h-1.56,.73-r),.11,.11,oxide)
    # Vertical cable ladder against the west leg, bonded to the landings.
    for s in sides:
        beam((s*.36,.21,3.83),(s*.36,18.98,1.59),.074,.072,zinc)
    for j in range(47):
        box(0,.36+j*.396,3.826-.047*j,.78,.056,.066,zinc)
    for x in (-.84,.86):
        beam((x,.0,3.97),(x,18,1.86),.19,.17,0x303D45)
    for x in (-1.17,0,1.17):
        cyl(x,20.38,0,.076,4.65,zinc,6)
        for h in (19.59,20.61,21.71):
            box(x,h,0,.66,.081,.078,iron)
        cyl(x,22.83,0,.112,.26,0xEF4026 if x==0 else zinc,8,**(LIT if x==0 else STEEL))
    # Azimuths span the bay. These small service heads leave air around
    # both original long range dishes beyond the transmission building.
    box(.0,10.3,-1.98,1.78,2.68,.46,iron)
    _antenna_mount(.0,10.3,-3.52,.16,5.47)
    box(1.77,12.65,.0,.42,2.48,1.77,iron)
    _antenna_mount(3.18,12.65,0,-tau/4-.18,3.5)


def relay_garden():
    """Mere telephone exchange. A single bank of operator windows is still lit."""
    rng=Random(5132)
    with group(23,0,-26):
        box(0,.075,0,17,.45,12,0x777F7B)
        box(0,2.49,0,16.62,4.5,11.68,0x949589)
        box(0,.79,0,16.72,.94,11.8,0x525D5E)
        box(0,4.76,0,17.35,.43,12.37,0x838B88)
        box(0,5.03,0,17.48,.145,12.44,gunmetal,**STEEL)
        for j in range(4):
            with group(0,0,0,j*tau/4):
                w,d=(11.68,16.62) if j%2 else (16.62,11.68)
                # Concrete construction joints and oxide runs from the parapet.
                for i in range(7):
                    box((i-3)*w/7,2.84,-d/2-.028,.058,3.56,.048,0x72776E)
                for i in range(14):
                    h=rng.uniform(.45,1.5)
                    box(rng.uniform(-.47,.47)*w,4.62-h*.5,-d/2-.047,
                        rng.uniform(.024,.146),h,.055,0x747A6C)
                for s in sides:
                    xx=s*(w/2-.28)
                    box(xx,2.39,-d/2-.143,.15,4.41,.19,iron)
                    box(xx,4.42,-d/2-.143,.37,.25,.35,gunmetal)
                    for y in (.64,1.83,3.54):
                        box(xx,y,-d/2-.149,.34,.089,.24,zinc)
                if j!=0 and j!=1:
                    for i in range(3):
                        xx=(i-1)*2.81
                        box(xx,2.6,-d/2-.23,2.27,2.66,.38,iron)
                        for k in range(11):
                            box(xx,1.42+.221*k,-d/2-.44,2.13,.14,.21,0x797E76)
                    continue
                # Set-back strips of wired glass with putty edges, reveals and
                # projection of each actual interior fluorescent tube.
                count=10 if not j else 8
                for i in range(count):
                    x=(i-(count-1)*.5)*1.15-(1.61 if not j else 0)
                    box(x,3.18,-d/2-.11,1.155,1.61,.18,iron)
                    v=(i+1)*3+j
                    lit=v%7 not in (0,1,6)
                    for k,h in enumerate((.98,.38)):
                        box(x,2.96+(.74 if k else 0),-d/2-.214,1.057,h,.053,
                            (0xEBB575 if k else 0xCAA373) if lit else (0x706757 if k else glass),
                            **(LIT if lit else GLASS))
                    if lit:
                        box(x,3.74,-d/2-.257,.9,.092,.048,0xFFEBB8,**LIT)
                        if i%3==1:
                            box(x+.1,2.67,-d/2-.271,.51,.43,.064,gunmetal)
                    box(x,2.36,-d/2-.17,1.15,.143,.47,bone)
        box(6.09,1.75,-5.89,2.54,3.14,.32,iron)
        for s in sides:
            box(6.09+s*.56,1.75,-6.08,1.093,2.98,.12,0x315557,**PAINT)
            box(6.09+s*.56,2.5,-6.163,.76,.52,.061,glass,**GLASS)
            box(6.09+s*.17,1.39,-6.22,.052,.32,.14,zinc)
        box(6.09,3.44,-6.53,3.31,.19,1.97,zinc,**STEEL)
        box(6.09,3.31,-6.78,1.12,.13,.19,0xE9BC80,**LIT)
        for x in (4.83,7.34):
            beam((x,3.35,-7.21),(x,2.78,-5.96),.078,.079,iron)
        with group(3.28,5.11,.98):
            _transmitter()
        # Chiller, battery-backed cabinet and roof vents.
        for x in (-6.12,-3.53):
            box(x,5.91,-1.37,2.01,1.62,3.63,0x606C6B)
            for k in range(6):
                box(x,5.31+.21*k,-3.22,1.82,.111,.148,0xA0A596)
            for z in (-2.19,-.64):
                cyl(x,6.73,z,.74,.21,zinc,14)
                cyl(x,6.85,z,.61,.055,rubber,14)
                for j in range(6):
                    a=tau*j/6
                    beam((x,6.91,z),(x+.67*cos(a),6.91,z+.67*sin(a)),.036,.044,zinc)
            path([(x,5.46,.42),(x,5.46,3.22),(1.32,5.46,3.22),(1.32,5.0,3.22)],.112,iron)
        _rail((-8.12,5.11,5.75),(8.12,5.11,5.75),10,color=zinc)
        _rail((-8.12,5.11,-5.73),(-8.12,5.11,5.75),8,color=zinc)
        # Access ladder faces the receiving court.
        for x in (-6.77,-6.09):
            box(x,3.31,6.22,.09,6.06,.081,zinc)
            for y in (.71,2.35,4.4):
                box(x,y,6.0,.09,.084,.55,iron)
        for i in range(17):
            box(-6.43,.55+i*.323,6.22,.69,.064,.059,zinc)
