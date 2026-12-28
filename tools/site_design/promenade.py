"""Municipal Mere, in local metres. Windows, lettering and lamps are geometry.
The front of an unrotated shop faces -Z. A few enamel faces carry lit bulbs.
"""
import bpy
from functools import lru_cache
from math import pi, sin, cos
from random import Random
from kit import box, beam, panel, group, cyl, rod, ring, path, _part

FIR, OX, BLUE = 0x244946, 0x982F21, 0x205761
IVORY, WHITE, BRASS = 0xDED2B0, 0xEBEADB, 0xB78949
TAR, STEEL, GLASS = 0x1D282A, 0x566469, 0x1E373E
RUST, WOOD, STONE = 0x633D2F, 0x966944, 0x8C877A
P = dict(metal=.25,rough=.61)
S = dict(metal=.61,rough=.42)
L = dict(metal=.98,rough=.41)
BULB = 0xFFCA74
SIDES = (-1,1)
BOUNDS = {
    'orchard_screen': [[-8,2.0,-47,3.6,4.0,4.4],[8,2.7,-47,1.8,5.4,1.9],
                       [-67,1.6,-51,18.7,3.2,2.0]],
    'blue_hour_lido': [[x,2,-30,11.9,4,4.8] for x in (-29,29)] +
                      [[15.3,1.7,-5.2,8.4,3.4,2.8]],
    'departure_court': [[0,1.85,32,13.3,3.7,5.5]],
    'echo_underpass': [[60,2.55,-50,14,5.1,14]],
}


@lru_cache(maxsize=None)
def outline(text):
    """Tessellate Blender's built-in type once per inscription. No runtime fonts."""
    data=bpy.data.curves.new('Signwriting',type='FONT')
    data.body=text
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.resolution_u=5
    data.fill_mode='FRONT'
    obj=bpy.data.objects.new('Inscription',data)
    bpy.context.collection.objects.link(obj)
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=evaluated.to_mesh()
    pts=[v.co.xy[:] for v in mesh.vertices]
    fs=[tuple(p.vertices) for p in mesh.polygons]
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(data)
    xs,ys=zip(*pts)
    x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys)
    return [(.5-(x-x0)/(x1-x0),(y-y0)/(y1-y0)-.5) for x,y in pts],fs


def typeface(text,x,y,z,w,h,colour,lit=False):
    points,faces=outline(text)
    _part([(x+u*w,y+v*h,z) for u,v in points],faces,colour,**(L if lit else P))


def seams(x,y,z,w,h,paint,count=12):
    rng=Random(count+55)
    for i in range(count+1):
        xx=x+w*(i/count-.5)
        box(xx,y,z,.021,h,.041,paint,**P)
        if rng.random()<.52:
            d=rng.uniform(.06,.45)*h
            box(xx+.034,y+h/2-d/2,z,.036,d,.024,0x825446)


def cases(x,y,z,w,h,count=4,lit=False):
    """Panes with dark recessed reveals, uneven shades and a drip sill."""
    rng=Random(519)
    box(x,y,z,w+.12,h+.14,.18,TAR)
    for i in range(count):
        xx=x+w*((i+.5)/count-.5)
        glass=([0x895E39,0xB78A58,0xD29D63,0x8D643C][i%4] if lit else
               rng.choice([0x354444,0x385054,0x2D4142,0x405556]))
        box(xx,y,z-.1,w/count-.065,h-.07,.04,glass,**(L if lit else S))
        box(xx,y+.30*h,z-.14,w/count,.045,.057,STEEL)
        if i%3:
            box(xx+.08,y-h*.4,z-.149,w/count*.68,h*.2,.04,0x565047)
    box(x,y-h*.5-.08,z-.06,w+.36,.14,.48,IVORY)


def booth(x,z):
    with group(x,0,z):
        # Banding remains visible when approaching the ticket island in reverse.
        box(0,.12,0,4,.24,5,STONE,bevel=.07)
        box(0,1.63,0,3.46,3,4.26,IVORY,bevel=.14)
        for i in range(9):
            box(-1.53+.38*i,.79,0,.2,1.11,4.28,OX,**P)
        for i in range(10):
            box(0,.79,-1.78+.39*i,3.49,1.11,.2,OX,**P)
        for y in (.26,1.4,2.96):
            box(0,y,0,3.7,.11,4.46,TAR)
        for side in SIDES:
            with group(0,0,2.15*side,0 if side<0 else pi):
                cases(0,2.17,0,3.16,1.32,3,True)
            with group(side*1.74,0,0,-side*pi/2):
                cases(0,2.17,0,3.93,1.32,4,True)
        for y,c,d in ((3.13,IVORY,5.1),(3.31,OX,5.2),(3.49,IVORY,5.3),(3.67,OX,5.4)):
            box(0,y,0,d-.8,.18,d,c,bevel=.04,**P)
        box(0,1.03,-2.18,2.74,.52,.12,OX,**P)
        typeface('ADMIT ONE',0,1.03,-2.256,2.38,.29,WHITE,True)


def orchard_screen():
    # Clear 12.4 m between the piers, 5.35 m under the arch.
    booth(-8,-47)
    for s in SIDES:
        x=s*8
        if s>0:
            box(x,.4,-47,2.16,.8,2.2,STONE,bevel=.11)
        y0=3.7 if s<0 else .72
        box(x,(y0+5.64)/2,-47,1.72,5.64-y0,1.8,OX,bevel=.075,**P)
        for y in (4.52,4.78,5.18):
            box(x,y,-47,1.85,.1,1.93,IVORY)
        for dx in (-.63,.63):
            box(x+dx,(y0+5.4)/2,-47,.072,5.4-y0,1.9,RUST)
    # Riveted door and backlit programme above the battered ticket slot.
    with group(8,0,-48):
        box(0,2.52,0,1.48,2.64,.27,TAR,bevel=.045)
        box(0,2.53,-.14,1.31,2.41,.05,0xCEA369,**L)
        typeface('LAST',0,3.43,-.18,1.04,.23,OX)
        typeface('SHOW',0,3.11,-.18,1.11,.23,OX)
        rod((.19,2.47,-.19),(.19,2.47,-.16),.38,0xD24720,20)
        panel([(-.62,1.84,-.22),(.62,1.84,-.22),(.62,2.61,-.22),
               (.4,2.4,-.22),(.21,2.52,-.22),(-.14,2.13,-.22),(-.62,2.49,-.22)],FIR)
        typeface('02:17',0,1.57,-.19,.94,.18,TAR)
        box(0,1.16,-.1,1.59,.1,.36,IVORY)
        for x in (-.69,.69):
            for y in (1.3,2.43,3.71):
                rod((x,y,-.205),(x,y,-.126),.029,BRASS,6)
    for side in SIDES:
        for i in range(12):
            z=-44+i*9.35
            box(side*3.66,.064,z,.092,.01,3.65,0xBFA985)
        box(side*3.66,.064,-56,.098,.01,12,0xBFA985)
    for x in (-5.3,-2.66,0,2.66,5.3):
        box(x,5.32,-47,1.01,.13,.42,STEEL)
        box(x,5.245,-47,.79,.028,.279,BULB,**L)
    # A folded steel arch. Each side rises in three steps to the central letter.
    box(0,5.5,-47,19.52,.31,1.5,TAR)
    box(0,5.72,-47,19.88,.14,1.7,IVORY)
    for x,w,top in ((0,10.8,8.83),(-6.55,2.3,8.43),(6.55,2.3,8.43),(-8.7,2,7.66),(8.7,2,7.66)):
        box(x,(top+5.75)/2,-47,w,top-5.75,1.12,OX,**P)
        box(x,top,-47,w+.09,.1,1.3,IVORY,**P)
        for i in range(round(w/.35)):
            px=x-w/2+(i+.5)*w/round(w/.35)
            rod((px,top-.19,-47.55),(px,top-.19,-47.72),.084,BULB,6,**L)
    typeface('ORCHARD',0,7.16,-47.605,14.04,1.66,0xFFE6AF,True)
    for i in range(55):
        box((i-27)*.349,5.99,-47.64,.119,.121,.17,BULB if i not in (8,19,20,42) else RUST,**L)
    for x in (-8.76,8.76):
        cyl(x,7.96,-47,.26,.55,STEEL)
        cyl(x,8.36,-47,.3,.5,0xFFE1A2,12,**L)
        cyl(x,8.73,-47,.41,.33,FIR,12,.05)
    # Glazed concessions and striped projecting canopy on the shuttered office.
    with group(-67,0,-50.5):
        box(0,.2,-.46,19,.4,2.12,STONE)
        box(0,1.78,-.21,18.4,3.12,.84,OX)
        for i in (-1,0,1):
            cases(5.94*i,2,-.68,5.12,1.87,5,i!=1)
        box(0,3.6,-1.34,19.6,.19,3.41,IVORY)
        for i in range(39):
            box(-9.5+i*.5,3.55,-3,.5,.58,.16,OX if i%2 else IVORY)
        box(0,4.67,-.24,18,.98,.12,FIR)
        typeface('ORCHARD   REFRESHMENTS',0,4.67,-.325,16.27,.63,WHITE,True)
        for x in (-8.8,-3,3,8.8):
            cyl(x,1.81,-1.23,.078,3.6,FIR)
            box(x,3.38,-1,1.12,.14,.23,BULB,**L)


def stop_shelter():
    """An ordinary enamel shelter, entirely inside the lane ropes."""
    box(0,.22,0,8.68,.24,3.05,STONE,bevel=.07)
    for i in range(8):
        box((i-3.5)*1.04,.37,0,1.02,.08,2.85,0x98957E)
    for x in (-3.94,0,3.94):
        for z in (1.13,-1.13):
            if not x and z<0:continue
            cyl(x,1.77,z,.093,2.94,OX,10,**P)
            cyl(x,.55,z,.15,.33,TAR)
    # Roll-formed roof with zinc roll joints and a dark return at its lip.
    def arc(i,x):
        t=i*pi/14
        return x,3.17+1.06*sin(t),1.6*cos(t)
    for i in range(14):
        panel([arc(i,-4.31),arc(i+1,-4.31),arc(i+1,4.31),arc(i,4.31)],
              OX if i%5 else 0x792A1F,thickness=.09,**P)
    for x in (-4.31,-2.18,0,2.18,4.31):
        path([arc(i,x) for i in range(15)],.073,RUST if abs(x)<4 else IVORY,6)
    for z in (-1.59,1.59):
        box(0,3.16,z,8.73,.18,.17,OX)
        box(0,3.16,z*1.06,8.7,.042,.04,IVORY)
    box(0,1.8,1.18,7.84,2.81,.12,FIR)
    for k in range(11):
        box((k-5)*.701,1.87,1.1,.68,2.54,.08,0xA4A388 if k%3 else 0xB3B098)
    for x in (-1.23,1.92):
        box(x,3.02,0,1.7,.126,.265,TAR)
        box(x,2.953,-.04,1.49,.115,.253,0xFFCB76,**L)
    for x in (-1.03,.9,2.83):
        beam((x,.43,.34),(x,1.6,.91),.08,.07,STEEL)
        box(x,.7,.4,.1,.58,.1,FIR)
    for k in range(5):
        box(1,.96,.12+.12*k,4.67,.068,.115,WOOD)
        box(1,1.21+k*.12,.73,.02+4.66,.1,.067,OX)
    box(-2.76,1.79,.96,1.76,2.49,.17,BLUE)
    box(-2.76,1.79,.855,1.6,2.31,.066,0xCB9960,**L)
    typeface('NIGHT',-2.76,2.6,.81,1.3,.31,FIR)
    typeface('02:17',-2.76,2.06,.81,1.5,.52,TAR)
    for i in range(7):
        box(-2.76,1.65-i*.133,.80,1.18 if i%2 else .92,.032,.022,BLUE)
    # The roadside roundel needs to remain visible over the balustrade.
    cyl(4.86,2.1,.23,.079,4.11,OX)
    rod((4.86,4,.3),(4.86,4,.16),.834,OX,24)
    box(4.86,4,.12,1.69,.56,.125,IVORY)
    typeface('BUS',4.86,4,.043,1.29,.4,BLUE)


def blue_hour_lido():
    with group(15.3,0,-5.2):
        stop_shelter()
    for x,label in ((-29,'TOWELS'),(29,'TICKETS')):
        with group(x,0,-30):
            box(0,.23,0,12.2,.49,5.6,STONE,bevel=.09)
            box(0,1.92,0,11.9,3.29,4.8,0xB7C0B4,bevel=.15)
            for face in (0,pi):
                with group(0,0,0,face):
                    box(0,.72,-2.42,11.65,.67,.09,BLUE)
                    seams(0,.72,-2.48,11.65,.67,FIR,19)
                    for j in (-1,1):
                        cases(j*2.95,2,-2.46,5.14,1.54,4,label=='TICKETS' and face==0)
                    box(0,1.14,-2.61,11.87,.14,.58,0x73897D)
            for side in SIDES:
                with group(5.96*side,0,0,-side*pi/2):
                    cases(0,2,-.01,3.78,1.53,3,side*x<0)
            for y,w,c in ((3.17,12.8,BLUE),(3.41,13.28,IVORY),(3.62,13.62,BLUE)):
                box(0,y,0,w,.218,6.67,c,bevel=.045,**P)
            box(0,4.15,-2.22,8.46,1.39,.39,BLUE,bevel=.065)
            typeface(label,0,4.15,-2.44,7.14,.89,0xF6CA8A,True)
            for i in (-5.66,5.66):
                cyl(i,1.86,-2.98,.106,3.26,BLUE)
                box(i,3,-2.85,.59,.115,.21,BULB,**L)
    # Pool-side stripe course and diving club finials. Centre bay stays open.
    for i in range(11):
        x=12.4*(i-5)
        box(x,10.96,55.49,12.36,.29,.165,BLUE)
        box(x,11.23,55.49,12.36,.081,.174,IVORY)
        box(x,4.19,57.25,1.35,.206,.24,0xDD9A52,**L)
    for x in (-22,-11,0,11,22):
        box(x,16.58,58,.25,4.31,.35,FIR)
        beam((x,16.8,58),(x,14.6,61),.16,.16,STEEL)
    box(0,17.28,57.39,48.3,4.49,.93,0x20444B,bevel=.2)
    box(0,17.28,56.84,47.9,4.12,.23,BLUE)
    typeface('BLUE  HOUR',0,17.28,56.68,41.7,3.11,0x94BFB2,True)
    for x in (-20.7,20.7):
        for i in range(3):
            box(x,14.23-i*.32,55.71,6.19,.12,.11,BLUE)
    for x in (-8,8):
        box(x,.39,-27,1.14,.74,1.14,STONE,bevel=.05)
        cyl(x,2.53,-27,.122,4.33,FIR)
        cyl(x,4.79,-27,.41,.12,STEEL)
        cyl(x,5.13,-27,.326,.56,0xFCD888,12,**L)
        cyl(x,5.51,-27,.458,.24,FIR,12,.05)
        BOUNDS['blue_hour_lido'].append([x,2.5,-27,1.14,5,1.14])


def departure_court():
    # The outboard photo spur and two central vehicle lanes are intentionally empty.
    for i,x in enumerate(range(-70,71,20)):
        for h in (.42,2.24,2.57):
            box(x,h,29,1.08,.24,1.29,FIR)
        for dx in (-1.04,1.04):
            box(x+dx,9.1,25.33,.075,5.72,.084,STEEL)
        box(x,6.71,25.33,3.11,3.21,.35,TAR,bevel=.047)
        box(x,6.71,25.13,2.91,3,.085,0xEBA24F,**L)
        typeface(str(8-i),x,6.71,25.07,1.47 if i!=7 else .86,2.15,TAR)
        for dx in (-6.5,6.5):
            box(x+dx,10.76,26,4.14,.26,.45,STEEL)
            box(x+dx,10.61,26,3.97,.12,.36,0xF6D29A,**L)
            for dz in (-1.69,1.69):
                box(x+dx+dz,11.4,26,.05,1.22,.051,TAR)
        if abs(x)<65:
            for zz in (19,23.4,27.8,32.2):
                box(x,.086,zz,.14,.018,3.24,0xC29651)
    with group(0,0,32):
        box(0,.164,0,13.58,.35,5.84,STONE)
        box(0,1.75,0,13.21,3.29,5.36,IVORY,bevel=.12)
        box(0,.73,0,13.25,.68,5.41,FIR)
        for side in SIDES:
            with group(side*6.61,0,0,-side*pi/2):
                cases(0,2.04,0,4.37,1.63,4,True)
            cases(side*3.3,2.04,-2.72,5.84,1.63,5,True)
        box(0,1.19,-2.86,13.32,.105,.6,TAR)
        box(0,3.26,0,14.66,.22,7.4,FIR)
        box(0,3.64,0,14.55,.68,7.38,0x245356)
        typeface('ENQUIRIES',0,3.62,-3.715,5.44,.447,0xFFC885,True)
        for x in (-5.7,5.7):
            box(x,4.54,-.48,.23,1.71,.27,STEEL)
            beam((x,5,-.48),(x,4,2),.12,.12,TAR)
        box(0,6.35,-.72,14.45,3.68,.49,STEEL,bevel=.09)
        box(0,6.35,-1,14.1,3.27,.16,TAR)
        for y in (5.77,6.83):
            box(0,y,-1.1,13.66,.037,.04,0x785835)
        for i,city in enumerate(('WEST REACH','BLUE HOUR','LAST MILE')):
            y=7.38-i*1.03
            typeface(('01:55','02:17','05:45')[i],5.03,y,-1.121,2.74,.67,BULB,True)
            typeface(city,-.47,y,-1.121,6.73,.67,0xFFB353,True)
            typeface(('4','7','2')[i],-5.88,y,-1.121,.58,.71,BULB,True)
    for x in (-50,-26,26,50):
        with group(x,0,29):
            for j in range(4):
                k=1.5+j*.7
                box(k,.58,-.37,.64,.13,.62,OX,bevel=.06)
                box(k,.94,-.037,.64,.72,.11,OX,bevel=.047)
            box(2.56,.48,-.33,3.1,.125,.2,TAR)
            for j in (1.72,3.3):box(j,.24,-.33,.13,.51,.22,STEEL)
            BOUNDS['departure_court'].append([x+2.56,.67,28.7,3,1.32,.86])


def echo_underpass():
    """The last office. From the end parking space the room extends far beyond
    its outside wall. Each rack of furniture is built a little smaller."""
    rng=Random(406)
    with group(53,0,-50,pi/2):
        box(0,.12,7,14.7,.27,14.62,STONE)
        box(0,.47,7,14,.69,14,0x6F685D)
        box(0,2.6,13.88,14,4.29,.24,FIR)
        box(0,4.69,7,14.65,.61,15.2,0x9A9A89)
        box(0,5.09,7,14.84,.22,15.5,STEEL)
        for s in SIDES:
            box(s*6.87,2.56,7,.26,4.52,14,0xAAA896)
            box(s*6.11,2.55,.09,1.56,4.3,.39,STONE)
            box(s*5.4,2.5,-.085,.108,4.12,.32,OX)
            for i in range(5):
                h=rng.uniform(.29,2.2)
                box(s*(5.56+i*.277),4.71-h/2,-.121,.092,h,.045,0x777467)
            for i in range(7):
                box(s*7,2.4,1+i*2,.15,4.75,.19,0x76796D)
            cases(s*4.26,2.26,14,3.48,1.34,4)
        box(0,4.01,.02,10.85,.96,.3,0x2F4A47)
        typeface('COUNTY   RECORDS',0,4,-.155,8.25,.5,IVORY,True)
        box(0,.775,-.04,10.94,.131,.36,IVORY)
        for x in (-5.22,-3.08,3.08,5.22):
            box(x,2.14,0,.102,2.76,.194,TAR)
        box(0,2.96,0,10.8,.1,.21,TAR)
        # Vented transformer cabinet with warning stripe and coiled feed.
        box(6,.91,-.53,1.67,1.45,.77,0x626961,bevel=.055)
        for k in range(8):
            box(6,.72+k*.08,-.92,1.22,.043,.08,TAR)
        path([(6,1.59,-.66),(6,2,-.66),(6.4,2,-.66),(6.4,4.31,-.66)],.047,TAR)
        cyl(4.2,6.82,1.8,.058,3.37,STEEL)
        for i in range(5):
            rod((3.61+i*.29,8.2,1.4),(3.61+i*.29,8.2,2.2),.03,TAR)
        box(4.2,8.2,1.8,1.52,.06,.06,STEEL)
        for x in (-5.91,5.91):
            box(x,3.8,-.32,.57,.39,.41,TAR)
            box(x,3.79,-.55,.42,.24,.14,BULB,**L)
        # False vanishing point at the driver's eyeline. Taper ceiling, floor
        # and walls together, leaving a narrow bright doorway at the far end.
        def pt(x,y,z):
            k=1-z*.057
            return x*k,1.48+(y-1.48)*k,z
        for a,b in [((-5.44,.798),(5.44,.798)),((5.44,3.55),(-5.44,3.55)),
                    ((-5.44,3.55),(-5.44,.798)),((5.44,.798),(5.44,3.55))]:
            panel([pt(*a,.18),pt(*b,.18),pt(*b,13.77),pt(*a,13.77)],
                  0x756547 if a[1]==b[1] else 0xAE9468,thickness=.032,**L)
        box(0,1.73,13.69,2.31,.93,.046,0xECC278,**L)
        box(0,1.55,13.65,.41,.58,.04,TAR)
        for i in range(10):
            z=13.23*(1-(1-i/10)**1.64)+.42
            k=1-z*.057
            for x in (-3.42,0,3.42):
                box(*pt(x,3.46,z),k*1.88,.061,k*.63,0xFFE8AC,**L)
            box(*pt(0,3.51,z+.55*k),10.54*k,.039,.059,TAR)
            if not i:continue
            for s in SIDES:
                x=2.69*s
                box(*pt(s*4.84,1.86,z),k*.9,k*2.05,k*1.48,0x555342)
                for j in range(4):
                    box(*pt(s*4.83,1.24+j*.44,z-.63*k),.46*k,.072*k,.29*k,IVORY)
                box(*pt(x,1.5,z),k*2.55,k*.107,k*.96,WOOD)
                for dx in (-1,1):
                    box(*pt(x+dx,.984,z),k*.21,k*1.03,k*.7,STEEL)
                box(*pt(x,1.82,z),k*.86,k*.63,k*.59,0xD1C7A8)
                box(*pt(x,1.83,z-.31*k),k*.7,k*.5,k*.027,0x263533)
                for j in range(rng.randint(1,4)):
                    box(*pt(x+.91,1.58+j*.07,z),k*.65,k*.074,k*.49,
                        rng.choice((IVORY,WHITE,WOOD)),yaw=rng.uniform(-.19,.19))
        # Only one terminal left on, seen obliquely on the way back out.
        box(*pt(-2.69,1.83,2.52-.33*.86),.49,.34,.06,0x6EB599,**L)
    for x in (-53,-32,-12,12,32,53):
        box(x,.71,-3.6,3.5,1.17,1.08,0xDCA342,bevel=.058)
        for i in range(5):
            beam((x-1.69+.65*i,.23,-4.17),(x-1.1+.65*i,1.16,-4.17),.249,.072,TAR)
        box(x,6.4,2.1,.12,1.85,.12,TAR)
        cyl(x,7.41,2.1,.222,.354,0xFF8817,10,**L)
