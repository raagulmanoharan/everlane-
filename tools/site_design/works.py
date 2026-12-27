"""Public works in West Reach. Site coordinates in metres, Y up.

The visitor sees these structures from a moving car. Major members silhouette
against sky. The closer a mounting is to the road, the finer its fittings.
"""
from math import atan2, cos, pi, sin, sqrt, tau
from random import Random

from kit import box, rod, beam, cyl, ring, path, panel, group

STEEL = dict(metal=.62, rough=.47)
ENAMEL = dict(metal=.24, rough=.56)
GLASS = dict(metal=.21, rough=.21)
iron, coal, zinc, brass = 0x373934, 0x1F2221, 0x858B88, 0xBA9866


def _rail(a, b, y, spans, color=iron, h=1.06):
    """Two continuous rails, evenly spaced stanchions."""
    x, z = a
    u, v = b
    for k in range(spans + 1):
        box(x+(u-x)*k/spans, y+h*.5, z+(v-z)*k/spans, .067, h+.06,
            .067, color, **STEEL)
    for dy in (h*.49, h):
        beam((x,y+dy,z), (u,y+dy,v), .072, .072, color, **STEEL)


def _gable(x, y, z, w, rise, d, color):
    for side in (-1, 1):
        a = x+side*w/2
        panel([(x,y+rise,z-d/2), (a,y,z-d/2), (a,y,z+d/2),
               (x,y+rise,z+d/2)], color, thickness=.13, **STEEL)
        for k in range(1, 8):
            u, v = x+side*w*k/16, y+rise*(1-k/8)+.075
            beam((u,v,z-d/2), (u,v,z+d/2), .065, .065, zinc, **STEEL)
        for end in (-1, 1):
            b = z+end*d/2
            beam((x,y+rise,b), (a,y,b), .18, .19, iron)
    beam((x,y+rise+.04,z-d/2), (x,y+rise+.04,z+d/2), .21, .18, zinc, **STEEL)


def _sheave(x, y, z, r, n, color):
    """Spoked winding wheel, viewed down the axle along Z."""
    ring(x,y,z,r,r*.090,color,n=24,axis='z',sides=6, **STEEL)
    rod((x,y,z-r*.21),(x,y,z+r*.21),r*.20,color,12, **STEEL)
    for i in range(n):
        a = i*tau/n
        beam((x,y,z), (x+r*cos(a),y+r*sin(a),z), r*.071, r*.08, color, **STEEL)


def keeper_pier():
    """Crane carrier steps over the original capstan on its concrete mount."""
    oxide, primer, edge = 0x724032, 0x503028, 0x92533B
    rng = Random(172)
    with group(-45,0,-37):
        for s in (-1, 1):
            for t in (-1, 1):
                x, z = s*2.8, t*3
                box(x,1.12,z,.94,.32,.86,primer, **ENAMEL)
                box(x,3.17,z,.44,4.32,.49,oxide, **ENAMEL)
                beam((x,2.96,z),(x-s*1.8,5.37,z),.29,.28,primer)
                beam((x,2.96,z),(x,5.37,z-t*1.8),.29,.28,primer)
            box(s*2.8,5.11,0,.4,.58,6.56,oxide)
            box(0,5.11,s*3,6.55,.58,.4,primer)
            for i in range(9):
                box((i-4)*.72,5.11,s*3.25,.11,.6,.11,edge)
        box(0,5.50,0,6.6,.23,6.6,oxide)
        for y, r, h, color in [(5.7,2.97,.18,iron),(6,2.70,.54,primer),
                                (6.31,2.98,.17,edge)]:
            cyl(0,y,0,r,h,color,24, **ENAMEL)
        for i in range(24):
            a = tau*i/24
            box(2.69*cos(a),6,-2.69*sin(a),.17,.55,.12,oxide,yaw=a)
        _rail((-3.18,-3.19),(3.18,-3.19),5.61,4)
        _rail((-3.18,3.19),(3.18,3.19),5.61,4)
        # Ladder down to concrete on the side of the bearing table.
        for s in (-1, 1):
            beam((3.22,1.02,s*.39),(3.22,6.62,s*.39),.11,.08,edge)
        for i in range(15):
            box(3.23,1.22+i*.31,0,.10,.07,.85,iron)
        # +X along the jib. The tip clears the rail and the rock breakwater.
        with group(0,0,0,yaw=-atan2(19,11)):
            box(-.48,6.56,0,5.34,.32,3.86,oxide)
            for s in (-1,1):
                box(-.32,7.36,s*1.52,.38,1.46,.36,primer)
                box(-2.55,7.36,s*1.52,.37,1.46,.36,oxide)
                panel([(.1,6.67,s*1.26),(2.05,6.67,s*1.26),(1.20,8.5,s*1.26)],
                      oxide,thickness=.19, **ENAMEL)
            rod((-1.39,7.45,-1.45),(-1.39,7.45,1.45),.62,coal,16, **STEEL)
            for z in (-1.26,1.26):
                rod((-1.39,7.45,z-.1),(-1.39,7.45,z+.1),.78,edge,16, **ENAMEL)
            for i in range(11):
                ring(-1.39,7.45,i*.20-1,.62,.052,0x544A41,n=12,axis='z',sides=4,**STEEL)
            # Cab panelling, rain apron, window mullions and raised sill.
            box(-1.37,8.33,0,3.92,.33,4.46,primer)
            box(-1.52,10.18,0,2.86,3.53,3.4,oxide, **ENAMEL)
            box(-1.52,11.98,0,3.31,.22,3.78,primer)
            box(-1.52,12.11,0,3.39,.08,3.88,edge)
            for s in (-1,1):
                z = s*1.73
                for x in (-2.89,-1.97,-1.04,-.14):
                    box(x,10.21,z,.081,3.45,.085,edge)
                    for j in range(5):
                        box(x,8.77+j*.71,z+s*.06,.067,.075,.059,iron)
                box(-1.04,10.66,z+s*.04,1.49,1.86,.073,0x455455, **GLASS)
                box(-1.04,10.7,z+s*.11,.08,1.99,.08,primer)
                for y in (9.71,10.64,11.63):
                    box(-1.04,y,z+s*.11,1.69,.083,.082,primer)
                box(-1.04,9.61,z+s*.11,1.80,.09,.22,edge)
            box(-.035,10.66,0,.13,1.87,3.02,0x49585A, **GLASS)
            for z in (-1.47,-.52,.52,1.47):
                box(.049,10.66,z,.098,1.99,.093,primer)
            for y in (9.71,10.64,11.63):
                box(.048,y,0,.09,.095,3.14,primer)
            _rail((-3.27,-2.15),(.51,-2.15),8.49,3,oxide)
            _rail((-3.27,2.15),(.51,2.15),8.49,3,oxide)
            # Tapered Warren truss, four chords tied through the top and base.
            def chord(i, side, top):
                f = i/11
                return (1.16+20.8*f,7.37+9.34*f+top*(1.6-.9*f),side*(1.10-.76*f))
            for side in (-1,1):
                for top in (0,1):
                    beam(chord(0,side,top),chord(11,side,top),.25,.21,oxide,**ENAMEL)
                for i in range(11):
                    beam(chord(i,side,i%2),chord(i+1,side,1-i%2),.14,.136,
                         rng.choice((oxide,primer,edge)))
                    beam(chord(i,side,0),chord(i,side,1),.097,.125,primer)
                    beam(chord(i,side,0),chord(i+1,-side,0),.098,.12,primer)
                rod((-.83,11.85,side*1.46),(21.96,17.53,side*.37),.066,coal,6)
            rod((1.16,7.53,-1.7),(1.16,7.53,1.7),.42,edge,14, **ENAMEL)
            rod((1.16,7.53,-1.82),(1.16,7.53,1.82),.23,primer,10)
            rod((21.97,17.04,-.52),(21.97,17.04,.52),.56,primer,14, **ENAMEL)
            for s in (-1,1):
                rod((21.97+s*.42,17.04,0),(21.97+s*.36,13.85,0),.06,coal,6)
            rod((21.97,13.85,-.27),(21.97,13.85,.27),.48,oxide,12)
            path([(21.97,13.64,0),(21.97,13.11,0),(22.28,12.76,0),(22.17,12.5,0),
                  (21.79,12.49,0),(21.62,12.78,0)],.099,iron)
    # Exposed timber rafters at the opposite capstan.
    with group(45,0,-37):
        timber = 0x514738
        for s in (-1,1):
            for t in (-1,1):
                x, z = s*2.8,t*3
                box(x,3.12,z,.31,4.31,.31,timber)
                box(x,1.29,z,.42,.61,.42,iron)
                beam((x,3.94,z),(x-s*1.43,5.23,z),.2,.16,timber)
                beam((x,3.94,z),(x,5.23,z-t*1.43),.2,.16,timber)
            box(s*2.8,5.15,0,.25,.34,7.29,timber)
            box(0,5.17,s*3,6.24,.34,.27,timber)
            for i in range(5):
                z = -3+i*1.5
                beam((s*3.22,5.2,z),(0,6.35,z),.19,.19,timber)
        _gable(0,5.24,0,6.8,1.21,7.84,0x656C68)


def _hall():
    """A segmental roof with glazed ends and a separate loading hood."""
    rng = Random(522)
    trim, frame, wash = 0x616769, 0x505352, 0xAAA895
    # Chord 32 m, sagitta 7 m. Cladding panels lap onto both curbs.
    radius = (16**2 + 7**2)/14
    spring = 29.30
    def level(x):
        return spring + 7 - radius + sqrt(radius**2 - x*x)
    def arch(i, z, offset=0):
        x = i*2-16
        return x,level(x)+offset,z
    for s in (-1,1):
        box(16*s,28.86,5,1.1,1.08,109,wash)
        box(16*s,29.38,5,1.28,.20,109,trim, **STEEL)
        box(16.6*s,29.11,5,.41,.47,109,frame, **STEEL)
    for k in range(6):
        z = -49+18*k
        for i in range(16):
            panel([arch(i,z),arch(i+1,z),arch(i+1,z+18),arch(i,z+18)],
                  rng.choice([0x858D90,0x949998,0x858C8C,0x838787]),
                  thickness=.17,**STEEL)
    for i in range(1,16):
        beam(arch(i,-49,.11),arch(i,59,.11),.11,.14,trim, **STEEL)
    for k in range(13):
        z = -49+9*k
        for i in range(16):
            beam(arch(i,z,.08),arch(i+1,z,.08),.34,.27,frame,**STEEL)
    for sign in (-1,1):
        z = 5+sign*54
        box(0,28.97,z,32.3,.94,.67,wash)
        box(0,29.47,z+sign*.2,32.1,.17,.57,frame)
        # Glazed fanlight infill between portal roof and arch intrados.
        for i in range(16):
            p, q = arch(i,z),arch(i+1,z)
            points = [(p[0],spring,z),(q[0],spring,z)]
            if i != 15:
                points.append(q)
            if i != 0:
                points.append(p)
            panel(points,rng.choice([0x495457,0x586165,0x697173,0x545A58]),
                  thickness=.13,**GLASS)
            if i > 0:
                box(p[0],(spring+p[1])/2,z,.15,p[1]-spring,.36,trim)
            beam(arch(i,z,.03),arch(i+1,z,.03),.58,.45,0x9B9D96, **STEEL)
        for dy in (1.43,2.89,4.35,5.81):
            box(0,spring+dy,z,2*sqrt(radius**2-(radius-7+dy)**2),.118,.32,zinc,**STEEL)
        # A folded flashing and downspouts give the cap a continuous footing.
        f = 5+sign*55.87
        box(0,27.48,f,47.94,.92,.63,trim)
        box(0,27.04,f,47.94,.16,.84,iron)
        for s in (-1,1):
            x = s*16.48
            path([(x,29.29,z),(x,28.97,f+.4*sign),(x,4.2,f+.4*sign)],
                 .192,0x785846,9,**STEEL)
            for y in (4.4,11,17.6,24.2):
                box(x,y,f,.64,.22,1.24,frame)
        for x in (-21,-14,-7,0,7,14,21):
            box(x,20.67,f-sign*.17,.46,12.8,.62,wash)
        # Raised hood high over the existing 10 x 8 m opening.
        def edge(x,t):
            return x,15.6-t*2,5+sign*(55.53+t*4.54)
        for k in range(20):
            x = k-10
            panel([edge(x,0),edge(x+1,0),edge(x+1,1),edge(x,1)],
                  rng.choice((0x707779,0x777F7E,0x707578)),thickness=.19, **STEEL)
            beam(edge(x,0),edge(x,1),.078,.29,frame)
        beam(edge(-10,1),edge(10,1),.39,.43,frame)
        beam(edge(-10,0),edge(10,0),.29,.39,wash)
        for x in (-9.1,-6.5,6.5,9.1):
            beam((x,9.7,5+sign*55.46),edge(x,1),.26,.25,frame, **ENAMEL)
            beam((x,13.1,5+sign*55.46),edge(x,1),.22,.25,iron)
            box(x,11.73,5+sign*55.81,.38,4.88,.51,frame)


def north_observatory():
    with group(-92,0,0):
        _hall()


def last_mile_overlook():
    """Two large sights registered to the original 1.1 m plumb rings."""
    patina, scale, hinge = 0x616051, 0xBC9E6B, 0x514539
    for x, y, z, r, span, lintel in [(-35,30.16,22,9,13.50,53.95),
                                    (36,23.92,35,7,10.50,41.95)]:
        with group(x,y,z):
            # Axle, sockets and the pendulum stay. Both sides read in reverse.
            for s in (-1,1):
                box(s*(span-.24),0,0,.89,3.18,2.02,hinge, **STEEL)
                box(s*(span-.74),0,0,.31,2.51,1.9,iron, **STEEL)
                box(s*(span+1.88),0,0,4.89,.76,8.28,patina)
                rod((s*.88,0,0),(s*span,0,0),.27,hinge,10, **STEEL)
                rod((s*(span-.58),0,0),(s*(span-1.83),0,0),.65,patina,12,**STEEL)
                box(s*r,0,0,1.29,1.04,1.08,hinge, **STEEL)
                box(0,s*(r+.21),0,1.05,1.03,.98,hinge, **STEEL)
                box(0,s*r*.5,0,.275,r,.36,hinge, **STEEL)
                rod((0,0,s*.25),(0,0,s*.84),.62,scale,16, **STEEL)
                rod((0,0,s*.81),(0,0,s*1.03),.35,iron,12, **STEEL)
            ring(0,0,0,1.09,.235,patina,n=20,axis='z',sides=6, **STEEL)
            for j in range(8):
                a = tau*j/8
                rod((cos(a),sin(a),-.28),(cos(a),sin(a),.28),.093,brass,6)
            # Rolled iron section, broad rubbed brass face scales. Every fifth
            # division is cut darker and longer. Keep graduations text-free.
            def point(i,d,depth):
                a = i*tau/64
                return ((r+d)*cos(a),(r+d)*sin(a),depth)
            for i in range(64):
                panel([point(i,-.38,0),point(i,.38,0),
                       point(i+1,.38,0),point(i+1,-.38,0)],
                      scale if i%8 else 0xA58757,thickness=.53, **STEEL)
            for d in (-.38,.38):
                ring(0,0,0,r+d,.087,patina,n=64,axis='z',sides=4, **STEEL)
            for j in range(100):
                a = j*tau/100
                length = .52 if j%5==0 else .22
                beam(((r+.27-length)*cos(a),(r+.27-length)*sin(a),0),
                     ((r+.27)*cos(a),(r+.27)*sin(a),0),.59,.095,hinge)
            # Saddle plates touch the soffit. The upper hanger sits directly
            # around the original plumb line.
            h = lintel-y
            box(0,(r+h)*.5,0,.37,h-r+.12,.42,iron)
            box(0,h-.31,0,3.62,.83,2.13,hinge)
            box(0,h-1.07,0,1.61,1.27,1.65,patina)
            for s in (-1,1):
                beam((s*1.62,h-.45,0),(0,h-3,0),.29,.26,hinge)


def reservoir_steps():
    """Twin wheels on the gauge tower and a travelling gate winch."""
    green, worn, dark = 0x48615D, 0x647875, 0x314540
    rust = 0x8A5138
    with group(20,46.65,45):
        # Splayed legs straddle the well. The upper platforms taper in plan.
        def leg(s,t,k):
            return s*(6-.56*k), 2.21*k, t*(3-.34*k)
        for s in (-1,1):
            for t in (-1,1):
                box(6*s,.15,3*t,1.45,.41,1.23,dark)
                beam(leg(s,t,0),leg(s,t,3),.48,.52,green,**ENAMEL)
                for k in range(3):
                    beam(leg(s,t,k),leg(s,-t,k+1),.16,.2,worn,**ENAMEL)
                beam(leg(s,t,0),leg(s,t,3),.58,.11,worn)
            beam(leg(s,1,3),(s*6,.19,7.93),.42,.48,green)
            box(6*s,.18,7.91,1.18,.46,1.3,dark)
            for k in (1,2,3):
                beam(leg(s,-1,k),leg(s,1,k),.38,.27,dark)
                beam(leg(-1,s,k),leg(1,s,k),.24,.27,green)
                a,b = leg(-1,s,k-1),leg(1,s,k)
                c,d = leg(1,s,k-1),leg(-1,s,k)
                beam(a,b,.15,.15,worn)
                beam(c,d,.15,.15,worn)
        box(0,6.69,0,11.45,.42,5.27,dark)
        box(0,6.97,0,11.58,.16,5.46,worn)
        for s in (-1,1):
            _rail((-5.62,s*2.62),(5.62,s*2.62),7.03,6,worn)
            _rail((s*5.62,-2.62),(s*5.62,2.62),7.03,3,worn)
            x = s*2.49
            _sheave(x,8.79,0,1.58,12,iron)
            rod((x,8.79,-1.24),(x,8.79,1.24),.18,rust,12)
            for t in (-1,1):
                for j in (-1,1):
                    beam((x+j*.84,7.01,t*.86),(x,8.8,t*.86),.23,.25,green)
                box(x,8.78,t*.86,.64,.5,.51,dark)
            rod((x-s*1.5,8.75,0),(x-s*1.5,.18,0),.072,coal,7)
            box(x-s*1.5,.12,0,1.7,.31,2.24,dark)
            rod((x,10.34,.04),(x,2.1,6.2),.081,iron,7)
        # Ladder and inspection landing, visible on the right wall of the tower.
        for x in (3.84,4.62):
            beam((x,.04,-3.5),(x,7.9,-2.74),.09,.086,dark)
        for i in range(21):
            box(4.23,.31+.322*i,-3.47+.031*i,.9,.086,.078,zinc)
        # Corrugated winding shed at the trailing edge.
        box(0,1.56,7.96,8.27,3.19,4.53,0x6D7773)
        _gable(0,3.15,7.96,8.86,1.16,5.12,0x646D6D)
        for s in (-1,1):
            z = 7.96+s*2.276
            panel([(-4.13,3.08,z),(4.13,3.08,z),(0,4.32,z)],
                  0x626866,thickness=.09)
            for i in range(22):
                box(i*.382-4.03,1.54,z,.064,3.07,.081,0x79827D)
            box(s*4.14,1.66,7.96,.11,1.32,3.37,0x2F4144, **GLASS)
            for j in range(4):
                box(s*4.21,1.66,6.39+j*1.06,.09,1.47,.097,iron)
    # Rail-mounted gantry sits between the guardrails of the existing arcade.
    for z in (32,36):
        box(-23,21.87,z,62,.21,.3,iron, **STEEL)
        box(-23,22.01,z,62,.096,.39,0x785A46, **STEEL)
        for i in range(23):
            box(-53+2.72*i,21.83,z,.26,.11,.72,green)
    with group(-30,22,34):
        for s in (-1,1):
            x = s*5.4
            box(x,.32,0,1.03,.66,5,green)
            for t in (-1,1):
                rod((x-.63,.42,t*2),(x+.63,.42,t*2),.41,iron,12, **STEEL)
                beam((x,.6,t*1.93),(x,6.89,t*1.03),.43,.48,green, **ENAMEL)
                beam((x,2.3,t*1.72),(x,5.1,-t*1.32),.17,.18,worn)
                beam((x,4.87,t*1.23),(x-s*2.22,6.71,t*1.08),.24,.28,dark)
            box(0,6.86,s*1.08,12.47,.66,.42,worn,**ENAMEL)
            box(0,6.55,s*1.08,12.57,.16,.56,green)
            _rail((-6.12,s*1.47),(6.12,s*1.47),7.33,6,green)
            _rail((s*6.12,-1.47),(s*6.12,1.47),7.33,2,green)
        box(0,7.26,0,12.57,.16,3.18,dark)
        box(1.5,7.83,0,2.83,1.18,1.76,green, **ENAMEL)
        for s in (-1,1):
            rod((1.5+s*.58,7.68,0),(1.5+s*.34,3,0),.073,coal,6)
        rod((1.5,3,-.38),(1.5,3,.38),.5,rust,12)
        path([(1.5,2.74,0),(1.5,2.18,0),(1.87,1.94,0),(1.73,1.66,0),
              (1.4,1.63,0),(1.19,1.92,0)],.124,iron)


def relay_garden():
    """Four open horn reflectors with a bus of rectangular waveguides."""
    cream, gray, rim = 0xD3CCB2, 0xB3AD99, 0x837D6E
    steel, oxide = 0x545C5A, 0x875039

    def horn():
        # Horn longitudinal axis +X. A narrow feed enters the open throat.
        def rect(x,h,w):
            return [(x,-h,-w),(x,-h,w),(x,h,w),(x,h,-w)]
        a, b = rect(3.82,.65,.75),rect(8.13,1.97,2.52)
        for i in range(4):
            j = (i+1)%4
            panel([a[i],b[i],b[j],a[j]],(rim,cream,cream,gray)[i],
                  thickness=.12,**ENAMEL)
            beam(b[i],b[j],.16,.15,gray)
            beam(a[i],b[i],.14,.15,rim, **ENAMEL)
        for x in (4.25,6.26):
            f = (x-3.82)/4.31
            points = rect(x,.68+f*1.32,.78+f*1.77)
            for i in range(4):
                beam(points[i-1],points[i],.11,.12,gray)
        box(3.82,0,0,.09,1.32,1.54,coal)
        box(3.2,0,0,1.2,.85,1.05,steel)
        box(2.63,0,0,.27,1.04,1.3,oxide)
        for k in range(5):
            box(2.85+k*.155,0,0,.068,.96,1.14,zinc)
        box(1.65,.04,0,2.08,.46,.53,0x93948A, **STEEL)
        box(.72,-1.35,0,.46,3.13,.53,zinc, **STEEL)
        for s in (-1,1):
            beam((2.14,-3.2,s*.69),(3.32,-.34,s*.45),.23,.23,steel)
            beam((3.9,-3.2,s*.69),(3.32,-.34,s*.45),.24,.21,steel)
            beam((3.82,-3,s*.69),(6.16,-1.39,s*1.55),.176,.176,oxide)
            box(3.39,-3.12,s*.69,2.86,.21,.28,iron)
        box(3.42,-.61,0,1.31,.29,1.43,iron)

    with group(2,0,56):
        for y, angles in ((48,(.36*pi,1.27*pi)),(65,(.12*pi,1.05*pi))):
            with group(0,y,0):
                box(0,-.12,0,8.52,.27,8.52,steel,**STEEL)
                for s in (-1,1):
                    for t in (-1,1):
                        k = 2*(1-(y-4)*.88/82)
                        beam((s*k,-4,t*k),(s*4,-.21,t*4),.22,.23,steel)
                        beam((s*k,-4,t*k),(s*k,-.15,t*4),.14,.16,zinc)
                        box(4*s,.93,t*4,.08,1.92,.08,oxide)
                    box(4*s,-.29,0,.24,.47,8.64,iron)
                    box(0,-.29,4*s,8.64,.47,.24,iron)
                    for u in (-3,-1,1,3):
                        box(0,-.33,u,8.21,.35,.18,steel)
                    _rail((-4.03,s*4),(4.03,s*4),0,5,iron,1.26)
                    _rail((s*4,-4.03),(s*4,4.03),0,5,iron,1.26)
                for a in angles:
                    with group(0,3.14,0,yaw=a):
                        horn()
        # Feed bundle follows the original tapered lattice rather than hanging
        # from a new support in the yard.
        def feed(x,y):
            return x,y,-2*(1-y*.88/82)-.16
        for i in range(4):
            x = (i-1.5)*.28
            beam(feed(x,10.21),feed(x,65.17),.224,.28,zinc,**STEEL)
        for y in range(10,66,4):
            p = feed(0,y)
            box(0,y,p[2],1.52,.19,.52,steel)
            box(0,y,p[2]+.16,4*(1-y*.88/82),.2,.29,iron)
        # Terminal hangs from the 10 m brace. No ground objects in the yard.
        box(0,9.00,-1.67,2.58,2.21,1.24,0x576155)
        box(0,10.16,-1.67,2.69,.19,1.46,steel)
        for x in (-.84,0,.84):
            box(x,8.99,-2.33,.76,1.98,.09,0x667365)
            for j in range(5):
                box(x,8.31+j*.115,-2.40,.61,.052,.078,iron)
        # A narrow ladder runs up the leeward side, fastened at the mast's
        # horizontal braces. It terminates below the existing beacon.
        for s in (-1,1):
            beam((s*.34,8,2.12),(s*.34,68,.83),.083,.09,steel)
        for i in range(146):
            box(0,8.4+i*.406,2.114-i*.00873,.76,.064,.074,zinc)
        for i in range(10,66,5):
            box(0,i,2-i*.0215,.86,.12,.81,steel)


def echo_underpass():
    """A weathered watch room above the existing six RETURN islands."""
    enamel, grime, putty = 0x4B6265, 0x938E7A, 0xBFBBA7
    frame, gasket = 0x716F62, 0x272E2F
    rng = Random(943)
    # Existing 15.8 m cap. Pier axes below at x = +/-22. Glazing leans
    # outwards on all four sides beneath the lip of the roof.
    box(0,16.19,5,44.96,.87,11.37,grime)
    box(0,16.69,5,46.34,.35,12.45,frame)
    box(0,17.21,5,46.05,.88,12.13,putty)
    box(0,17.71,5,46.49,.15,12.61,gasket)
    box(0,21.04,5,49,.35,15.11,frame)
    box(0,21.62,5,49.5,1.11,17.92,putty)
    box(0,22.18,5,49.85,.17,18.18,grime)
    box(0,22.29,5,49.44,.09,17.8,frame)
    for s in (-1,1):
        # Sloping panes all sit in a recess between dark seals. Sightline
        # from the former county road is through the centre of these bays.
        for end in (False,True):
            n = 4 if end else 15
            def corner(i,upper):
                dx = (23+.94*upper)
                dz = (6+.94*upper)
                t = i*2/n-1
                return (dx*s if end else dx*t,17.74+3.15*upper,
                        5+(dz*t if end else dz*s))
            for i in range(n):
                panel([corner(i,0),corner(i+1,0),corner(i+1,1),corner(i,1)],
                      rng.choice([0x313C3C,0x263232,0x384646,0x2D3A3B]),
                      thickness=.13, **GLASS)
                beam(corner(i,0),corner(i,1),.18,.37,gasket)
                beam(corner(i,0),corner(i,1),.25,.245,grime, **ENAMEL)
                x,y,z = corner(i,0)
                if not end:
                    box(x,17.22,5+s*6.09,.08,.78,.07,grime)
                    # Broken rain tracks beneath vertical mullions.
                    for _ in range(2):
                        d = rng.uniform(.16,.72)
                        box(x+rng.uniform(-.31,.31),17.61-d*.5,5+s*6.072,
                            rng.uniform(.03,.12),d,.025,rng.choice([0xABA58A,0xA99E81]))
            beam(corner(n,0),corner(n,1),.29,.32,grime)
        _rail((-23.91,5+s*8.19),(23.91,5+s*8.19),22.31,17,iron)
        _rail((s*23.91,-3.19),(s*23.91,13.19),22.31,6,iron)
        for i in range(13):
            x = (i-6)*3.82
            box(x,21.62,5+s*8.96,.059,1.07,.044,grime)
            box(x,20.99,5+s*7.61,.18,.19,2.53,frame)
        # External radio aerials attach to the roof, clear of glazing.
        if s == -1:
            cyl(-21,22.62,.3,.43,.81,iron,10)
            cyl(-21,25.96,.3,.082,6.99,zinc,8)
            for y in (27,27.63,28.3):
                box(-21,y,.30,1.76,.066,.075,frame)
    # Stairhead folds into the trailing end of the gallery. Narrow maintenance
    # steps start on the roof, beyond the reach of the car.
    box(-17.7,19.04,15,7.16,6.62,6.48,grime)
    box(-17.7,22.44,15,7.48,.31,6.9,frame)
    for i in range(7):
        box(-20.7+i,19.08,18.26,.054,6.38,.072,0x776F60)
    box(-21.31,19.18,15.81,.18,2.52,1.43,gasket)
    box(-21.43,19.13,15.81,.09,2.45,1.31,enamel)
    box(-21.52,19.38,15.81,.14,.62,.79,0x334345, **GLASS)
    box(-21.57,18.96,16.29,.15,.094,.32,zinc)
    box(-22.57,17.86,15.81,2.78,.26,2.34,frame)
    _rail((-23.91,14.73),(-21.18,14.73),17.98,2)
    _rail((-23.91,16.89),(-21.18,16.89),17.98,2)
    for s in (-1,1):
        z = 15.81+s*.99
        beam((-27.94,15.79,z),(-23.78,17.81,z),.18,.21,iron)
        beam((-27.94,16.91,z),(-23.78,18.93,z),.083,.094,iron)
        for i in range(5):
            box(-27.94+i*1.04,16.34+i*.505,z,.076,1.16,.076,iron)
    for i in range(12):
        box(-27.72+i*.34,15.91+i*.18,15.81,.39,.105,2.13,zinc, **STEEL)
    # Rear extraction fans above the lower slab with weather hoods.
    for x in (-5.4,4.4,14.2):
        box(x,16.69,15.47,3.73,2.01,3.29,0x78786F)
        box(x,17.76,15.47,3.92,.21,3.48,zinc)
        box(x,16.69,17.16,3.31,1.58,.15,gasket)
        for i in range(7):
            box(x,16.09+i*.19,17.29,3.29,.094,.25,frame)
        box(x,16.65,13.1,1.45,.98,2.69,grime)
    # Original booth roofs span Z=2..10. Avoid the existing lettering and
    # the centre of each front window with narrow folded sheet-metal hoods.
    for x in (-53,-32,-12,12,32,53):
        box(x,4.37,6,4.66,.21,7.66,enamel, **ENAMEL)
        box(x,4.51,6,4.75,.11,7.83,0x657577)
        for s in (-1,1):
            u = x+1.83*s
            box(u,2.24,2.49,.17,3.52,.19,frame)
            box(x+s*1.87,2.57,5.67,.14,1.65,4.76,gasket)
            box(x+s*1.954,2.57,5.67,.07,1.48,4.62,0x405054, **GLASS)
            for i in range(4):
                box(x+s*2.02,2.57,3.44+i*1.49,.096,1.53,.072,frame)
            box(x+s*1.97,1.73,5.67,.29,.128,5.05,grime)
            box(x+s*1.82,4.82,2.63,.1,1.34,.18,iron)
            box(x+s*1.82,5.33,2.36,.1,.11,.5,iron)
            box(x+s*2.23,4.3,6,.22,.52,7.66,frame)
        # Rain hoods and service vents on the reverse approach.
        box(x,3.75,9.81,4.02,.13,.91,frame)
        box(x,2.51,9.56,2.91,1.39,.18,gasket)
        for i in range(6):
            box(x,1.98+i*.21,9.73,2.86,.115,.25,enamel)
