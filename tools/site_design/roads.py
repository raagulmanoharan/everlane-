# Six small works along the county roads. X positive into the lot, Y up.
from math import sin, cos, pi, sqrt
from random import Random
from kit import box, rod, beam, cyl, ring, path, panel, group

zinc = dict(metal=.62, rough=.47)
paint = dict(metal=.24, rough=.56)
iron, rust, lead = 0x353834, 0x724835, 0x747A7A
chalk, shadow, pane = 0xD9CDB1, 0x191D1B, 0x465354
tau = 2*pi


def circle(i, n, r, y=0):
    angle = i*tau/n
    return r*cos(angle), y, r*sin(angle)


def hip(cx, cz, w, d, y, rise, color):
    """Hipped roof with a series of overlapping courses and hip flashings."""
    a, b = w/2, d/2
    def point(i, t):
        return (cx+(1 if i in [0, 3] else -1)*a*(1-t),
                y+t*rise, cz+(1 if i in [0, 1] else -1)*b*(1-t))
    for i in range(4):
        j = (i+1) % 4
        for k in range(8):
            p, q = k/8, (k+1)/8
            corners = [point(i,p), point(j,p), point(j,q)]
            if k < 7:
                corners.append(point(i,q))
            panel(corners, color if k % 2 else color+0x060505, thickness=.046)
        rod(point(i,0), point(i,1), .052, lead, 6, **zinc)
    cyl(cx, y+rise+.12, cz, .12, .3, lead, 8, top=.036, **zinc)


def high_pass():
    rng = Random(419)
    rock = [0x68625A, 0x766F60, 0x5E5C53, 0x565248, 0x77776E, 0x878072]
    red, timber = 0x803D32, 0x6C5D4A
    # The hillside comes up to the top courses of the east wall.
    box(0,.15,0,4.4,3.5,5.6,0x49463F)
    for side in [-1, 1]:
        z = side*2.79
        panel([(-2.2,1.88,z), (2.2,1.88,z), (0,3.77,z)], rock[0], thickness=.1)
        for row in range(16):
            y = -1.12+row*.306
            half = min(2.16, (3.76-y)*1.15)
            n = max(1,int(half*2.8) + row%2)
            for i in range(n):
                x = half*((i+.5)*2/n-1)
                if side < 0 and -1.78 < x < -.4 and -.31 < y < 1.38:
                    continue
                box(x,y,z+side*.035,half*2/n-.015,.289,rng.uniform(.1,.17),rng.choice(rock))
        for row in range(11 if side < 0 else 4):
            y = 1.72-row*.292
            n = 7+row%2
            for i in range(n):
                z = 5.6*((i+.5)/n-.5)
                if side < 0 and abs(z)<.68 and y<1.49:
                    continue
                box(side*2.215,y,z,rng.uniform(.13,.2),.279,5.6/n-.02,rng.choice(rock))
        for i in range(13):
            x, u = side*2.53*i/13, side*2.53*(i+1)/13
            y, v = 3.85-i*.168, 3.85-(i+1)*.168
            panel([(x,y,-3.04),(u,v,-3.04),(u,v,3.04),(x,y,3.04)],
                  rng.choice([0x434749,0x494C4F,0x373D40]),thickness=.064)
        beam((0,3.84,side*3.03),(-2.55,1.63,side*3.03),.115,.12,lead)
        beam((0,3.84,side*3.03),(2.55,1.63,side*3.03),.115,.12,lead)
    rod((0,3.86,-3.12),(0,3.86,3.12),.092,lead)
    for i in range(6):
        box(0,3.33+i*.23,-2.54,.96,.227,.79,rng.choice(rock))
    box(0,4.68,-2.54,1.09,.16,.89,0x494944)
    box(0,4.79,-2.54,.65,.09,.45,shadow)
    # Divided gable light, lintel and sill.
    box(-1.08,.45,-2.92,.84,1.2,.095,shadow)
    for x in [-1.5,-1.08,-.66]:
        box(x,.45,-2.99,.053,1.2,.06,timber)
    for y in [-.15,.45,1.05]:
        box(-1.08,y,-3.01,1.03,.055 if y==.45 else .15,.16,rock[-1])
    box(-2.32,.24,0,.18,2.09,1.3,shadow)
    box(-2.35,1.39,0,.31,.21,1.69,rock[-1])
    for i in range(7):
        box(-2.42,.24,(i-3)*.165,.092,1.98,.157,red+rng.randint(0,10)*0x010101)
    for y in [-.52,1.01]:
        box(-2.49,y,.29,.046,.065,.59,iron,**paint)
    rod((-2.45,.09,-.47),(-2.59,.09,-.47),.055,iron)
    box(-2.63,-1.025,0,.82,.53,1.59,rock[1])
    box(-3.16,-1.106,0,.51,.46,1.7,rock[2])
    path([(-2.52,-1.37,-2.48),(-2.52,1.59,-2.48),(-2.52,1.59,-3.08),
          (-2.52,1.59,3.08)],.071,lead,**zinc)
    # Three-legged galvanized weather mast and cup rotor.
    with group(.35,.04,4.81):
        for j in range(3):
            def leg(k, i):
                return circle(i,3,.43-.026*k,.81*k)
            rod(leg(-1,j),leg(10,j),.047,iron,6)
            for k in range(10):
                beam(leg(k,j+k%2),leg(k+1,j+1-k%2),.046,.046,lead)
                if k%2==0:
                    beam(leg(k,j),leg(k,j+1),.048,.048,iron)
            rod(leg(8,j),circle(j,3,1.92,-.68),.014,iron,4)
            a = j*tau/3
            tip = circle(j,3,.72,8.67)
            rod((0,8.67,0),tip,.034,iron,5)
            rod(tip,(tip[0]+.18*sin(a),8.67,tip[2]-.18*cos(a)),.163,iron,9,**zinc)
        cyl(0,8.4,0,.07,.9,lead,**zinc)
        box(-.36,4.3,0,.31,.63,.49,0x86837A)
    for lo, hi in [(-6.9,-3.2),(2.14,5.91)]:
        for k in range(10):
            z = lo+(hi-lo)*k/9
            beam((-3.3,-1.6,z),(-3.28,-.11+rng.uniform(-.17,.21),z+.25),.108,.098,timber)
        for y in [-.96,-.37]:
            box(-3.22,y,(lo+hi)/2+.12,.09,.107,hi-lo+.12,0x554A3E)


def west_reach():
    concrete, slab, stain = 0x787871, 0x898881, 0x575950
    rng = Random(518)
    # The two plinths return deeply into the rear bank of the cutting.
    box(0,.42,0,5.82,6.7,9.54,concrete)
    box(.02,-1.57,0,6.08,2.51,9.82,0x53534C)
    box(1.71,4.76,0,2.66,4.6,9.53,concrete)
    box(1.71,7.08,0,2.83,.22,9.72,slab)
    box(-1.31,3.81,0,3.51,.2,9.68,slab)
    # Discoloured casting lifts and downstreaks on shuttered concrete.
    for x,y,h in [(-2.915,1.69,3.93),(.375,5.46,3.01)]:
        for i in range(13):
            z = (i-6)*.73
            box(x,y,z,.028,h,.716,rng.choice([0x83847C,0x7A7A71,0x717169]))
            depth = rng.uniform(.3, h*.8)
            box(x-.021,y+(h-depth)*.5,z+rng.uniform(-.27,.27),.012,depth,
                rng.uniform(.021,.139),stain)
    for z in [-2.31,2.31]:
        # Set the grille proud of the cast rim so that it reads at grazing angles.
        rod((-2.97,1.65,z),(-2.91,1.65,z),1.831,shadow,40)
        for i in range(9):
            def vane(radius, offset):
                a = (i+offset)*tau/9
                return -2.995,1.65+radius*cos(a),z+radius*sin(a)
            panel([vane(.25,0),vane(1.71,.05),vane(1.67,.56),vane(.28,.31)],
                  0x50312A,thickness=.013,**paint)
        rod((-3.04,1.65,z),(-2.94,1.65,z),.34,0x463E39,12,**zinc)
        ring(-3.12,1.65,z,1.829,.11,lead,36,axis='x',sides=6,**zinc)
        for i in range(-13,14):
            d = i*.128
            size = 2*sqrt(1.804**2-d*d)
            w = .072 if i==0 else .018
            box(-3.075,1.65+d,z,w,w,size,0x757778,**zinc)
            box(-3.086,1.65,z+d,w,size,w,lead,**zinc)
        for i in range(12):
            a = i*pi/6
            box(-3.224,1.65+1.83*sin(a),z+1.83*cos(a),.07,.086,.086,rust,**zinc)
        # Quarter torus elbows with rolled seams and separate flanges.
        def elbow(k,j):
            t, a = k*pi/12, j*pi/8
            r = 1.49-.73*cos(a)
            return -.19-r*cos(t), 4.29+r*sin(t), z+.73*sin(a)
        for k in range(6):
            for j in range(16):
                panel([elbow(k,j),elbow(k+1,j),elbow(k+1,j+1),elbow(k,j+1)],
                      0x81888D,**zinc)
        for k in [0,3,6]:
            path([elbow(k,j) for j in range(17)],.042,0x545A5D,4,**zinc)
        cyl(-1.68,4.01,z,.735,.65,lead,16,**zinc)
        cyl(-1.68,3.98,z,.803,.135,stain,16,**zinc)
        rod((-.23,5.78,z),(.46,5.78,z),.734,lead,16,**zinc)
        rod((.19,5.78,z),(.34,5.78,z),.831,stain,16,**zinc)
        for i in range(10):
            a = i*pi/5
            box(.167,5.78+.798*sin(a),z+.798*cos(a),.068,.055,.055,rust)
        ring(-3.064,-.68,z*1.76,.125,.031,rust,10,axis='x',sides=4)
    # The caged ladder is on the end seen by drivers arriving from the east.
    box(1.04,.56,-5.29,2.04,2.11,1.22,concrete)
    for x in [.77,1.4]:
        rod((x,1.31,-5.041),(x,8.03,-5.041),.039,lead,6,**zinc)
        for y in [2.17,4.18,6.64]:
            box(x,y,-4.92,.052,.075,.51,iron)
    for i in range(19):
        box(1.084,1.86+i*.283,-5.04,.643,.044,.047,lead,**zinc)
    for y in [3.74,5.14,6.54,7.96]:
        ring(1.084,y,-5.41,.552,.033,lead,12,sides=4,**zinc)
    for i in range(5):
        dx,_,dz = circle(i,10,.55)
        box(1.084+dx,5.85,-5.41-dz,.04,4.23,.04,lead,**zinc)
    box(-1.55,1.29,-4.89,.96,1.08,.34,0x687272,**paint)
    for x in [-1.71,-1.51]:
        rod((x,-2.23,-4.93),(x,.91,-4.93),.045,lead,6,**zinc)


def crosstown():
    brick, red, cap, slate = 0x794E42, 0x823E34, 0xBDAE92, 0x45494C
    rng = Random(516)
    # The service side faces the deeper part of the sloping lot.
    box(.11,3.44,-1.51,8.89,9.54,6.38,brick)
    box(-.67,6.15,3.12,7.52,15,2.89,0x754837)
    hip(.11,-1.51,9.27,6.83,8.26,2.03,slate)
    hip(-.67,3.12,7.91,3.31,13.76,1.08,slate)
    for x,z,w,d in [(.11,-1.51,8.97,6.49),(-.67,3.12,7.57,2.98)]:
        box(x,-.59,z,w,1.13,d,0x62594A)
        box(x,-.055,z,w+.18,.18,d+.14,0x84796B)
    for y in [5.51,9.17,11.49,13.33]:
        box(-.67,y,3.12,7.74,.39,3.15,cap)
    for z in [1.81,4.42]:
        box(-4.481,6.5,z,.161,13.88,.3,0x805143)
    for y in [7.34,10.32,12.41]:
        for x,z,yaw in [(-4.45,3.12,0),(-2.58,4.59,pi/2),(-2.58,1.65,-pi/2)]:
            with group(x,y,z,yaw):
                box(0,0,0,.147,1.21,.951,shadow)
                for j in range(-4,5):
                    box(-.113,.127*j,0,.114,.069,.901,0x504337)
                box(-.091,-.65,0,.216,.075,1.14,lead)
    cyl(-.67,15.39,3.12,.024,1.4,iron,6,**zinc)
    box(-.67,15.76,3.12,.73,.035,.035,lead,**zinc)
    for y,h,w in [(5.51,.397,.24),(8.09,.16,.34)]:
        box(-4.42,y,-1.51,w,h,6.52,cap)
    box(-4.44,6.59,-1.51,.27,1.44,5.09,shadow)
    for k in range(10):
        box(-4.61,5.96+.134*k,-1.51,.09,.065,5.04,0x683931)
    for z in [-3.98,-2.74,-1.5,-.26,.98]:
        box(-4.66,6.59,z,.122,1.49,.085,0x623732)
    for i in range(-7,8):
        z, y = -1.51+i*.355, 7.64-.00585*i*i
        box(-4.54,y,z,.25,.403,.346,cap if i in [-7,0,7] else brick)
    # Four folding leaves with rain-flashed rails, glazed lights and cross braces.
    box(-4.47,2.69,-1.51,.3,5.27,5.186,shadow)
    for i in range(4):
        z = -1.51+(i-1.5)*1.255
        box(-4.651,2.666,z,.117,5.062,1.225,red)
        for j in range(-3,4):
            box(-4.721,1.96,z+j*.154,.035,3.47,.149,red+rng.randrange(13)*0x010101)
        for s in [-1,1]:
            box(-4.754,2.66,z+s*.56,.08,5.062,.115,red)
        for y in [.211,1.881,3.61,5.06]:
            box(-4.76,y,z,.096,.141,1.158,red)
        for k in range(2):
            delta = .5*(-1)**(k+i)
            beam((-4.769,.23+1.69*k,z+delta),(-4.769,1.87+1.69*k,z-delta),.09,.078,0x914A3C)
        for s in [-1,1]:
            for k in [4.021,4.656]:
                box(-4.728,k,z+s*.256,.039,.546,.433,pane,rough=.28)
        for y in [.39,2.06,4.91]:
            box(-4.832,y,z+.399*(-1)**(i+1),.054,.056,.363,iron,**paint)
    for z in [-4.48,1.46]:
        cyl(-4.53,3.67,z,.067,9.25,lead,8,**zinc)
        for y in [.8,3.57,7.57]:
            cyl(-4.53,y,z,.096,.086,iron,8)
    # Scattered header bricks and rain splash at the sill.
    for j in range(82):
        y = .17*rng.randrange(1,78)
        z = rng.choice([2.18,4.05]) + rng.uniform(-.12,.12)
        if all(abs(y-k)>.31 for k in [5.51,9.17,11.49,13.33]):
            box(-4.447,y,z,.059,.148,.31,rng.choice([0x6A3E34,0x825141,0x794B39]))
    for z in [-4.247,2.045]:
        box(-4.64,3.2,z,.58,.067,.083,iron)
        cyl(-4.862,3.38,z,.122,.337,0x917D56,6,top=.153,rough=.36)
        cyl(-4.862,3.64,z,.161,.189,iron,6,top=.039)
        cyl(-4.862,3.134,z,.062,.128,iron,6,top=.146)
    box(-4.479,1.52,3.34,.15,.76,.73,cap)
    for j in range(5):
        box(-4.771,-.357,-3.56+1.025*j,.45,.802,1.018,0x847A69)
    for j in range(4):
        box(-4.559,1.62-.073*j,3.34,.012,.019,.39,0x786B58)


def crescent():
    cream, copper, copper_edge = 0xDCCDAA, 0x61877F, 0x3B6359
    wood, stone, pine = 0x42342B, 0x716F63, 0x34544D
    # The open facets facing down the bend share one flight of worn stone steps.
    with group(0,0,-.62):
        cyl(0,.085,0,2.94,1.13,stone,8)
        cyl(0,.656,0,2.96,.16,0x8B8875,8)
        for i in range(3):
            box(0,.32-.195*i,-3.06-.344*i,2.379,.464,.56,
                [0x868373,0x736F61,0x666456][i])
        for side in [-1,1]:
            for j in range(3):
                box(1.334*side,.054,-2.71-j*.485,.348,1.4-.3*j,.49,stone)
        # Tapered turned posts. Each post stands at the junction of two eave bays.
        for i in range(8):
            x,_,z = circle(i,8,2.37)
            cyl(x,1.22,z,.17,1.006,pine,8,**paint)
            cyl(x,2.581,z,.091,1.864,cream,8,top=.072)
            for y,r,h in [(1.68,.17,.093),(1.774,.122,.115),(3.29,.113,.116),(3.47,.133,.21)]:
                cyl(x,y,z,r,h,cream,8,**paint)
            # Thin curved hip flashing follows the flare of the copper sheets.
            roof = [(2.875,3.77),(1.88,4.104),(.84,4.628),(.173,5.176)]
            path([circle(i,8,r,y+.026) for r,y in roof],.042,copper_edge,5,**paint)
            for k in range(3):
                r,y = roof[k]
                u,v = roof[k+1]
                panel([circle(i,8,r,y),circle(i,8,u,v),circle(i+1,8,u,v),circle(i+1,8,r,y)],
                      copper+[0,0x050506,0x070604][(k+i)%3],thickness=.065,**paint)
            with group(0,0,0,-(i+.5)*pi/4):
                box(2.57,3.64,0,.198,.255,2.12,cream)
                box(2.615,3.784,0,.178,.096,2.201,copper_edge,**paint)
                box(2.19,3.544,0,.13,.152,1.918,cream)
                for dz in [-.78,-.39,0,.39,.78]:
                    box(2.587,3.491,dz,.12,.159,.086,cream)
                # Open spandrels between real sloped knees and turned columns.
                for s in [-1,1]:
                    beam((2.19,2.867,s*.84),(2.19,3.512,s*.23),.082,.079,cream)
                    ring(2.191,3.347,s*.728,.112,.028,cream,8,axis='x',sides=4)
                    beam((2.19,3.06,s*.84),(2.578,3.602,s*.975),.052,.06,cream)
                if i in [0,1,2,7]:
                    box(2.18,1.147,0,.24,.864,1.67,stone)
                    box(2.18,1.59,0,.324,.097,1.736,0x948D7C)
                if i in [0,1,7]:
                    for j in range(4):
                        box(1.529+.134*j,1.201,0,.12,.064,1.289+.109*j,wood)
                        box(1.964+.031*j,1.343+.127*j,0,.067,.111,1.579,wood)
                    for s in [-1,1]:
                        box(1.59,.967,.57*s,.076,.511,.077,iron)
                        box(1.918,1.182,.68*s,.082,.942,.082,iron)
                        box(1.728,1.128,.603*s,.497,.084,.093,iron)
        cyl(0,5.143,0,.241,.18,lead,10,top=.179,**zinc)
        cyl(0,5.32,0,.074,.34,iron,8)
        cyl(0,5.426,0,.164,.175,0x7B735D,10,top=.104,**zinc)
        cyl(0,5.695,0,.08,.381,lead,8,top=.013,**zinc)


def sound():
    white, red, tar = 0xD4D1BC, 0x963D32, 0x343537
    flake, concrete = 0x978E79, 0x716D61
    rng = Random(625)
    # The bank falls seaward. The three cast shoes carry independent levels.
    def leg(i, y):
        return circle(i,3,3.31*(1-y/11.34),y)
    for i in range(3):
        foot = [-.14,.69,.74][i]
        x,_,z = leg(i,foot)
        cyl(x,foot-.61,z,.8,1.22,concrete,8,top=.619)
        cyl(x,foot-.042,z,.63,.147,0x827F70,8,top=.592)
        box(x,foot+.041,z,.804,.084,.793,iron,yaw=-i*tau/3,**zinc)
        for j in range(4):
            a = (j+.5)*pi/2+i*tau/3
            cyl(x+.433*cos(a),foot+.122,z+.433*sin(a),.044,.16,rust,6)
        beam(leg(i,foot),leg(i,9.94),.423,.423,white)
        # Narrow remnants of older paint follow the taper of the post.
        for j in range(11):
            y = 2.05+.53*j
            a,b = leg(i,y),leg(i,y+rng.uniform(.084,.493))
            dx,dz = rng.choice([(-.218,.051),(.024,-.22),(.024,.213)])
            # Match beam()'s horizontal and vertical transverse axes.
            angle = i*tau/3
            dx,dz = dx*cos(angle)-dz*sin(angle),dx*sin(angle)+dz*cos(angle)
            beam((a[0]+dx,a[1],a[2]+dz),(b[0]+dx,b[1],b[2]+dz),
                 rng.uniform(.017,.049),.039,flake)
        for y,h in [(foot+.568,1.15),(5.37,.34),(8.819,.241)]:
            beam(leg(i,y-h/2),leg(i,y+h/2),.46,.46,tar)
        for y in [foot+.21,foot+.89,5.37,8.82]:
            x,_,z = leg(i,y)
            rod((x-.324,y,z),(x+.324,y,z),.048,rust,6,**zinc)
        beam(leg(i,5.4),leg(i+1,5.4),.146,.206,iron)
        beam(leg(i,1.51),leg(i+1,5.25),.093,.105,flake)
        if i==0:
            beam(leg(i+1,1.51),leg(i,5.25),.093,.105,flake)
        # The light gaps between the dayboards survive in silhouette.
        with group(0,0,0,-(i+.5)*tau/3):
            beam((.737,8.91,-1.23),(.053,11.601,-.04),.113,.122,tar)
            beam((.737,8.91,1.23),(.053,11.601,.04),.113,.122,tar)
            for j in range(8):
                width = 2.84-.341*j
                x,y = .817-.089*j,8.986+.335*j
                box(x,y,0,.114,.229,width,red+(j%3)*0x040401)
                for s in [-1,1]:
                    box(x+.065,y,s*(width/2-.16),.041,.049,.049,iron,**zinc)
    cyl(0,10.21,0,.114,3.121,white,8)
    cyl(0,11.797,0,.134,.211,iron,8,top=.024)
    for j in range(12):
        box(-1.557,5.454,(j-5.5)*.245,1.435,.1,.231,0x685C4C)
    for s in [-1,1]:
        box(-1.573,5.347,1.423*s,1.582,.15,.131,iron)
        for x in [-2.24,-.917]:
            box(x,6.03,s*1.418,.06,1.27,.06,iron,**zinc)
        for y in [6.045,6.636]:
            box(-1.57,y,1.418*s,1.432,.051,.051,iron,**zinc)
            box(-2.236,y,.894*s,.051,.051,1.073,iron,**zinc)
        box(-2.312,3.32,.349*s,.088,6.7,.064,iron,**zinc)
    for j in range(19):
        box(-2.32,.599+j*.311,0,.058,.056,.734,lead,**zinc)
    for x,y,z in [(2.12,.003,4.07),(-1.43,.552,5.252),(.32,.446,-4.58)]:
        cyl(x,y-.38,z,.613,.82,concrete,7,top=.439)
        for d in [-.21,.21]:
            cyl(x+d,y+.124,z,.037,.227,rust,6)
            cyl(x+d,y+.168,z,.074,.093,iron,6)


def dunwich():
    green, brass, porcelain = 0x243E38, 0xA58A5B, 0xDED6BE
    # The masonry steps back by 9.5% of the podium depth at the third storey.
    # The wall plate and ties reach the upper face, the canopy springs below.
    box(.05,5.643,0,.407,.243,11.09,green,**paint)
    box(-1.872,4.599,0,.162,.279,11.042,green,**paint)
    box(-1.894,4.704,0,.183,.051,11.136,brass,**zinc)
    def canopy(i,z):
        a = i*pi/12
        return -1.893*sin(a),4.64+1.111*cos(a),z
    for i in range(9):
        z = (i-4)*1.362
        path([canopy(j,z) for j in range(7)],.051,green,5,**paint)
        if i<8:
            for j in range(6):
                panel([canopy(j,z),canopy(j+1,z),canopy(j+1,z+1.362),canopy(j,z+1.362)],
                      [0x758788,0x697F80,0x5D7375,0x526669,0x485D5C,0x3D504F][j],
                      thickness=.024,metal=.11,rough=.32)
        if i%2==0:
            box(-.187,4.485,z,.494,.64,.144,green,**paint)
            beam((-.26,4.208,z),(-1.614,4.558,z),.069,.071,green,**paint)
            box(-1.922,4.512,z,.132,.33,.165,brass,**zinc)
            rod((-.07,5.639,z),(2.385,6.259,z),.046,green,6,**paint)
        for x in [-.071,-1.858]:
            cyl(x,5.895 if x>-.5 else 4.86,z,.083,.242,green,6,top=.012)
    with group(0,7.689,-2.724):
        # The scroll and counter-scroll brace a deep cantilever, clear of the pavement.
        box(2.242,-.248,0,.31,2.617,.356,green,**paint)
        box(1.09,.251,0,2.27,.23,.221,green,**paint)
        for y in [.164,.344]:
            box(1.084,y,0,2.248,.029,.245,brass,**zinc)
        for z in [-.093,.093]:
            path([(.073+2.104*sin(j*pi/20),-1.392+1.464*cos(j*pi/20),z)
                  for j in range(11)],.056,green,5,**paint)
        for x,y,r in [(1.631,-.32,.424),(1.075,-.059,.182),(.573,.043,.099),(2.022,.63,.244)]:
            path([(x+r*(1-j/29)*sin(j*pi/8),y+r*(1-j/29)*cos(j*pi/8),0)
                  for j in range(22)],.042,green,4,**paint)
            rod((x,y,-.111),(x,y,.111),.059,brass,6,**zinc)
        box(-.879,0,0,1.841,1.852,1.841,0xB6AA91)
        for s in [-1,1]:
            box(-.879,.942*s,0,1.991,.116,1.991,brass,**zinc)
            box(-.879,.868*s,0,1.925,.049,1.925,green,**paint)
            for j in [-1,1]:
                box(-.879+.895*s,0,.895*j,.106,1.795,.106,brass,**zinc)
        for i in range(4):
            a = pi/4+i*pi/2
            b = a+pi/2
            for s in [-1,1]:
                panel([(-.879+1.389*cos(a),s,1.389*sin(a)),
                       (-.879+1.389*cos(b),s,1.389*sin(b)),(-.879,1.421*s,0)],
                      0x615E48,thickness=.061,**paint)
        for s in [-1,1]:
            cyl(-.879,1.435*s,0,.118,.283,brass,8,top=.084,**zinc)
        for yaw in [0,pi/2,-pi/2]:
            with group(-.879,0,0,yaw):
                rod((-.909,0,0),(-.941,0,0),.843,porcelain,36)
                ring(-.951,0,0,.821,.031,brass,32,axis='x',sides=4,**zinc)
                ring(-.952,0,0,.753,.011,green,28,axis='x',sides=3,**paint)
                def dial(a,r,x=-.965):
                    return x,r*cos(a),r*sin(a)
                for i in range(12):
                    for j in ([-.042,.042] if i%3==0 else [0]):
                        a = i*pi/6+j
                        beam(dial(a,.563),dial(a,.739),.032,.037,iron)
                beam(dial(-pi/3,.411,-.982),dial(-pi/3,-.11,-.982),.038,.067,iron)
                beam(dial(.85,.607,-.997),dial(.85,-.137,-.997),.048,.034,iron)
                rod((-1.023,0,0),(-.947,0,0),.08,iron,8,**paint)
