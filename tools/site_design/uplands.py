"""Additional structures at human scale in the existing site coordinates.

The cut timber on the verge hints at a hidden fire lookout. The brass scope
at Last Mile faces the nearer survey arch. The gabled cemetery shelter stands
*beside* the old gate, preserving the full width of the driving avenue.
"""
from math import cos, sin, pi, tau
from random import Random

from kit import beam, box, cyl, group, panel, path, ring, rod

# Full widths in the same Y-up site coordinates as the kit. Triggers and
# additional map markers are intentionally absent. Fittings inside the existing
# solid glasshouse, masonry and rail wall use their original physical supports.
BOUNDS = {
    'hollow_grove': [
        [33, 3.45, 45.8, 5.52, 7.5, 5.52],
        [33.2, 2.55, 49.88, 7.33, 5.4, 1.46],
        [8.6, .75, -29.2, 3.27, 1.7, 5.7],
    ]
}
PAINT = dict(metal=.28, rough=.53)
STEEL = dict(metal=.59, rough=.46)
LIT = dict(metal=.98, rough=.41)
iron, zinc, oxide, brass = 0x353936, 0x8D9894, 0x794C3B, 0xB28C52
cream, blue, dark, crimson = 0xEBDFBE, 0x557476, 0x231F1C, 0x833F38
sides = (-1, 1)
woods = [0x78624C, 0x6E5C4C, 0x8B775F, 0x847663, 0x625440, 0x655A4A]
slates = [0x56595A, 0x4F5054, 0x5A6363, 0x4C4F52, 0x4A4742, 0x65655B]


def _lantern(x, y, z, length=.52, tint=0xFFD48C):
    """Pendant datum at the upper end of the stem."""
    with group(x, y, z):
        cyl(0, -.05, 0, .14, .1, iron, 8, **PAINT)
        cyl(0, -length/2, 0, .031, length, iron, 6)
        cyl(0, -length, 0, .29, .18, iron, 8, top=.085, **STEEL)
        cyl(0, -length-.27, 0, .152, .38, tint, 8, top=.216, **LIT)
        for dx in sides:
            for dz in sides:
                beam((dx*.163, -length-.09, dz*.163),
                     (dx*.122, -length-.46, dz*.122), .028, .028, iron)
        cyl(0, -length-.49, 0, .079, .099, iron, 8, top=.21, **STEEL)


def _woodpile(rng):
    """Fresh pale end grain on the only break in the shoulder."""
    with group(8.6, -.03, -29.2):
        bark = (0x4D4336, 0x655044, 0x433B30, 0x644936)
        for z in (-1.72, 1.7):
            box(0, .073, z, 3.29, .238, .285, 0x534B40)
            for s in sides:
                box(1.58*s, .63, z, .129, 1.56, .173, iron)
                box(1.58*s, 1.35, z, .141, .21, .19, crimson)
        for layer in range(3):
            for i in range(6-layer):
                x = .49*(i-(5-layer)/2)
                y = .423 + .417*layer
                r = rng.uniform(.224, .246)
                z = -2.48+rng.uniform(-.29, .11)
                end = 2.32+rng.uniform(-.16, .29)
                rod((x,y,z), (x+.044, y, end), r, rng.choice(bark), 9)
                rod((x,y,z+.016), (x,y,z-.011), r*.89, rng.choice((0xBFA179,0xC6A875,0x8E7358)), 9)
                if i%2:
                    rod((x,y,z-.012), (x,y,z-.019), r*.61, 0x95724A, 8)
                if (i+layer)%4==0:
                    box(x, y, z-.024, .136, .061, .017, 0xB45237)
        for z in (-1.1,1.24):
            path([(-1.51,.14,z), (-.91,1.52,z), (.91,1.52,z), (1.51,.14,z)],.032,oxide,5)


def hollow_grove():
    """A cedar fire lookout tucked above the gravel spur, not the highway."""
    rng = Random(931)
    wood = lambda: rng.choice(woods)
    _woodpile(rng)
    with group(33, 0, 45.8):
        # The front pair of feet sit down the embankment. Rear footings
        # are on the leveled shelf, just beyond the end of the parking spur.
        for sx in sides:
            for sz in sides:
                x,z = sx*2.48,sz*2.48
                base = -1.36 if sz<0 else -.245
                box(x, (base+.39)/2, z, .766, .39-base, .766, 0x786F60, bevel=.042)
                box(x, .415, z, .533, .213, .526, oxide, **PAINT)
                beam((x,.41,z), (sx*2.06,6.87,sz*2.06), .355, .361, wood())
        for n in range(4):
            with group(0,0,0,n*pi/2):
                for h0,h1,b0,b1 in ((.58,3.55,2.452,2.274),(3.57,6.80,2.265,2.063)):
                    box(0, h1, b1+.089, 2*b1+.53, .292, .315, wood())
                    for s in sides:
                        layer=.18+.084*s
                        beam((s*b0,h0,b0+layer), (-s*b1,h1,b1+layer), .137,.272, wood())
                        box(-s*b1, h1-.12,b1+.285,.297,.48,.055, oxide, **PAINT)
                        for dy in (0,-.22):
                            rod((-s*b1,h1+dy,b1+.304),(-s*b1,h1+dy,b1+.341),.054,iron,6)
                box(0, .61, 2.55, 5.23, .266, .185, wood())
                for s in sides:
                    beam((s*2.98,6.86,2.11),(s*2.19,5.44,2.14),.18,.194,wood())
        # Deck bearers and drainage gaps. The top flight arrives on a
        # landing projecting outwards at deck height.
        for i in range(11):
            box(0,6.92,(i-5)*.62,6.74,.34,.155,wood())
        for i in range(32):
            box((i-15.5)*.21,7.126,0,.202,.145,6.72,wood())
        box(-2.65,7.074,4.005,1.49,.245,1.38,wood())
        for x in (-3.26,-2.04):
            beam((x,6.96,4.55),(x*.72,5.44,2.14),.168,.158,wood())
        # External ship ladder, wooden treads fixed to matching stringers.
        for z in (3.49,4.65):
            for dy,w in ((-.103,.178),(.947,.082)):
                beam((-1.91,7.194+dy,z),(3.84,.153+dy,z),w,w*1.13,wood())
            for t in (0,.25,.50,.75,1):
                x,y=-1.91+5.75*t,7.194-7.041*t
                box(x,y+.412,z,.104,1.163,.104,wood())
            box(3.84,.055,z,.323,.377,.33,0x777367)
        for i in range(1,30):
            t=i/30
            box(-1.91+5.75*t,7.184-7.041*t,4.07,.244,.105,1.24,wood())
        for n in range(4):
            with group(0,0,0,n*pi/2):
                start=-1.9 if n==0 else -3.32
                for y in (7.35,7.755,8.186):
                    box((start+3.32)/2,y,3.32,3.32-start,.095,.102,wood())
                for i in range(5):
                    x=start+(3.32-start)*i/5
                    box(x,7.646,3.32,.117,1.245,.11,wood())
                    box(x,7.21,3.32,.147,.38,.138,oxide)
                # Enamelled siding below wrapping casements.
                for i in range(6):
                    box(0,7.30+i*.152,2.20,4.38,.157,.142, rng.choice((0xA8B6AA,0x9FB0A8,0x869B92,0x96A79F)))
                for i in range(5):
                    x=(i-2)*.864
                    # Large cold panes, an isolated lamplight inside one bay.
                    lit = (n,i) in [(0,1),(3,3)]
                    box(x,8.96,2.163,.84,1.685,.059,0xCD9054 if lit else rng.choice((0x374446,0x43494A,0x343E3F)),
                        **(LIT if lit else STEEL))
                    if lit:
                        box(x,9.38,2.207,.404,.114,.046,0xFFE3A2,**LIT)
                        box(x+.132,8.309,2.205,.36,.43,.045,0x6A543B)
                    box(x-.431,8.956,2.21,.083,1.772,.105,wood())
                for y in (8.145,9.33,9.819):
                    box(0,y,2.23,4.48,.095,.116,wood())
                box(2.18,8.486,2.17,.172,2.633,.182,wood())
                box(0,9.879,2.2,4.81,.186,.236,0x594832)
                # Four shallow folded metal roof faces, standing seams and edge returns.
                for x in (-2.12,-1.04,0,1.04,2.12):
                    beam((x,9.775,2.25),(x,9.645,3.02),.101,.146,wood())
                panel([(-3.12,9.78,3.12),(3.12,9.78,3.12),(0,11.085,0)], 0x554B43,thickness=.138)
                for x in (-3.12,-2.08,-1.04,0,1.04,2.08):
                    beam((x,9.859,3.12),(.08*x,11.07,.25),.049,.072,0x72635A,**PAINT)
                box(0,9.71,3.13,6.27,.209,.102,0x5F4B39)
        # Last corner return above the ladder, a solid access door, radio whip.
        for y in (7.49,8.18):
            box(-3.32,y,4.005,.113,.111,1.43,wood())
            box(-2.65,y,4.65,1.43,.111,.108,wood())
        box(-3.32,7.692,4.65,.134,1.181,.134,wood())
        box(-1.725,8.27,2.304,.93,2.14,.126,0x576659)
        box(-1.725,8.699,2.384,.70,.866,.047,0x303C40,**STEEL)
        box(-1.438,8.11,2.396,.079,.154,.081,brass,**STEEL)
        cyl(1.85,10.184,-1.346,.155,2.52,iron,9,**STEEL)
        cyl(1.85,11.395,-1.346,.235,.122,zinc,9,**STEEL)
        cyl(3.287,10.27,-3.287,.037,5.65,iron,6,**STEEL)
        for y in (10.94,11.50,12.06):
            box(3.287,y,-3.287,1.26,.042,.046,zinc,**STEEL)
        _lantern(-2.03,9.66,2.89,.285)


BOUNDS['sad_hill'] = [
    [10.6, 1.65, -153.6, 5.04, 3.7, 3.81],
    [-9.2, .43, -155.08, 3.56, 1.08, .69],
]


def sad_hill():
    """Mortuary shelter just behind the iron leaves, above an old stone seat."""
    rng = Random(443)
    reds = (0x743B32, 0x72362F, 0x854740, 0x65382F, 0x8C5042)
    stone = (0x928A76, 0x837961, 0xABA289, 0xB7AA8E, 0x868772)
    redwood = lambda: rng.choice(reds)
    moss = lambda: rng.choice((0x6F6A37, 0x72724B, 0x585536))
    # Two weathered limestone seats on the inner side of the old boundary.
    for x,z in [(-9.2,-155.08), (10.6,-152.19)]:
        for dx in (-1.26,0,1.29):
            box(x+dx,.06,z,.34,.72,.54,rng.choice(stone),bevel=.034)
        for dx in (-.91,.88):
            box(x+dx,.508,z,1.767,.202,.684,rng.choice(stone),bevel=.036)
        for k in range(9):
            box(x+rng.uniform(-1.46,1.47),.612,z+rng.uniform(-.30,.03),
                rng.uniform(.084,.375),.018,.081,moss(),yaw=rng.uniform(-.41,.46))
    with group(10.6,0,-153.6):
        # Four short stone piers, tapering rain caps, oak posts bedded in iron.
        for sx in sides:
            for sz in sides:
                with group(sx*2.078,0,sz*1.48):
                    box(0,.29,0,.69,1.037,.676,0x4F493D)
                    for layer in range(4):
                        h=-.094+.247*layer
                        box(0,h,0,.79,.242,.776,rng.choice(stone),bevel=.023,
                            yaw=rng.uniform(-.036,.032))
                    box(0,.851,0,.882,.197,.878,rng.choice(stone),bevel=.039)
                    cyl(0,1.037,0,.548,.253,0xA49981,8,top=.312)
                    box(0,2.31,0,.332,2.394,.318,redwood(),bevel=.013)
                    for h in (1.249,2.33,3.368):
                        box(0,h,0,.375,.088,.366,iron,**PAINT)
                    for j in range(6):
                        xx=rng.uniform(-.129,.128)
                        box(xx,1.37+1.32*rng.random(),.158*sz,.022,rng.uniform(.105,.38),.01,
                            rng.choice(woods))
                    for s in sides:
                        cyl(.128*s,3.32,0,.028,.174,oxide,6)
                    beam((0,2.48,0),(-sx,3.39,0),.175,.21,redwood())
                    beam((0,2.65,0),(0,3.38,-.71*sz),.157,.198,redwood())
            box(2.078*sx,3.452,0,.233,.294,4.064,redwood())
            box(2.618*sx,3.19,0,.12,.19,4.154,redwood())
        # Through-tenoned king-post frames, under-rafter corbels.
        for z in (-1.79,0,1.79):
            box(0,3.54,z,5.445,.247,.216,redwood())
            box(0,4.446,z,.201,2.046,.226,redwood())
            for s in sides:
                beam((0,5.579,z),(2.856*s,3.166,z),.203,.189,redwood())
                beam((.052*s,3.779,z),(.895*s,4.688,z),.107,.189,redwood())
                beam((1.238*s,3.601,z),(1.238*s,4.393,z),.148,.189,redwood())
                for k in range(2):
                    rod((s*(.38+1.68*k),3.536,z-.145),(s*(.38+1.68*k),3.536,z+.148),.041,iron,6)
        box(0,5.578,0,.286,.239,4.37,redwood())
        for side in sides:
            def point(x,z,lift=0):
                return (side*x,5.79-.848*x+lift,z)
            panel([point(0,-2.07),point(2.991,-2.07),point(2.991,2.07),point(0,2.07)],
                  0x433B31,thickness=.115)
            for j in range(7):
                x=.34+j*.38
                box(x*side,5.664-.848*x,0,.125,.127,4.121,0x54362F)
            for z in (-2.12,2.12):
                beam(point(0,z,-.103),point(3.108,z,-.103),.155,.296,redwood())
                box(0,5.71,z,.176,.56,.143,redwood())
            # Narrow Welsh slate in staggered courses. A few split ends take moss.
            for row in range(10):
                a=row*.297
                b=a+.339
                for i in range(11):
                    z0=max(-2.065,-2.068+.413*i-.196*(row%2))
                    z1=min(2.065,z0+.405 if i or row%2==0 else -1.866)
                    if z1-z0<.036:continue
                    h=.132+rng.uniform(-.029,.013)
                    panel([point(a,z0,.084),point(b,z0,h),point(b,z1,h),point(a,z1,.084)],
                          rng.choice(slates),thickness=.053)
                    if rng.random()<.105:
                        beam(point(b-.058,z0,h+.051),point(b-.058,z1,h+.051),.077,.069,moss())
        for i in range(12):
            z=-2.112+i*.352
            rod((0,5.918,z),(0,5.918,z+.346),.168,moss() if i%5==1 else 0x515142,8)
        # Central lantern, short bell on an axle towards the far side.
        _lantern(0,3.437,0,.597)
        for s in sides:
            box(.289*s,3.199,1.759,.081,.55,.129,iron)
        rod((-.437,3.041,1.76),(.437,3.041,1.76),.049,zinc,8,**STEEL)
        cyl(0,2.786,1.76,.292,.516,brass,14,top=.167,**STEEL)
        cyl(0,2.478,1.76,.414,.121,0x8D744C,14,top=.287,**STEEL)
        cyl(0,2.402,1.76,.061,.193,iron,8)
        path([(.429,3.043,1.76),(.422,2.391,1.73),(.46,1.683,1.81)],.023,0xD1C09B)
        ring(.46,1.583,1.81,.097,.024,0xD1C09B,12,axis='z',sides=4)


BOUNDS['last_mile_overlook'] = [
    [36.25,.28,78.72,14.38,.63,6.24],
    [40,.19,75.135,3.28,.44,1.24],
    [30.35,1.63,78.7,2.58,3.32,5.74],
    [36,1.25,79,.76,1.92,.83],
    [41.16,1.25,80.39,.76,1.92,.83],
    [36.25,1.01,81.54,14.28,1.18,.2],
    [-14.5,.48,-17,8.01,.98,3.48],
    [14.5,.48,-17,8.01,.98,3.48],
]


def _scope(pitch):
    """Local optical axis is forward along negative Z, pitch is rise/run."""
    cyl(0,.078,0,.408,.156,0x69513A,12,**STEEL)
    cyl(0,.194,0,.302,.155,0x8E6E4C,12,top=.186,**STEEL)
    cyl(0,.707,0,.171,.976,blue,12,top=.129,**PAINT)
    for h in (.276,1.182,1.295):
        cyl(0,h,0,.216,.055,0xA58152,12,**STEEL)
    cyl(0,1.245,0,.18,.119,iron,12)
    rod((-.331,1.474,0),(.331,1.474,0),.068,zinc,10,**STEEL)
    for s in sides:
        box(s*.249,1.39,0,.063,.278,.101,0x837654,**STEEL)
        beam((s*.249,1.267,0),(0,1.234,0),.06,.119,iron)
        cyl(s*.27,.16,0,.037,.072,iron,6)
        rod((s*.283,1.474,0),(s*.355,1.474,0),.103,brass,10,**STEEL)
        def optic(a,b,r,c,finish):
            def pos(t):
                return (s*.11,1.474+pitch*t,-t)
            rod(pos(a),pos(b),r,c,12,**finish)
        optic(-.473,.265,.094,0x688483,PAINT)
        optic(.265,.388,.098, brass,STEEL)
        optic(.389,.404,.077,0x1B2728,STEEL)
        optic(-.51,-.37,.08,brass,STEEL)
        optic(-.568,-.477,.062,dark,PAINT)
        optic(-.217,-.196,.103,iron,STEEL)
        optic(.201,.218,.098,iron,STEEL)


def last_mile_overlook():
    """A tiny public sighting deck behind the instrument court, on its own slab."""
    rng=Random(19)
    wood=lambda:rng.choice(woods)
    with group(36.25,0,78.72):
        for i in range(8):
            box(-6.94+i*1.986,.171,0,.173,.439,6.16,wood())
        for j in range(32):
            box(0,.436,(j-15.5)*.192,14.28,.127,.185,wood())
        for z in (-3.092,3.092):
            box(0,.306,z,14.353,.395,.104,0x595347)
        for i in range(3):
            box(3.75,.124+i*.121,-3.943+.319*i,3.25,.114,.316,wood())
        for dx in (-1.33,0,1.33):
            box(3.75+dx,.103,-3.629,.144,.264,.95,0x443D36)
        # Stay a clear metre in front of the existing valley rail.
        for i in range(9):
            x=-7.02+i*1.755
            box(x,.953,2.825,.166,1.258,.166,wood())
            box(x, .504,2.825,.193,.385,.199,oxide,**STEEL)
        for z in (-2.86,2.87):
            box(7.02,.99,z,.172,1.16,.172,wood())
        for y in (.857,1.567):
            box(0,y,2.825,14.26,.114,.17,wood())
            box(7.02,y,-.002,.17,.114,5.72,wood())
        # An open-backed lean-to, with a slatted bench under the deep eave.
        for x in (-6.92,-4.966):
            for z in (-2.716,0,2.716):
                h=3.409+(x+6.92)*.281
                box(x,h/2,z,.20,h,.18,wood())
                box(x,.562,z,.223,.314,.206,iron)
                for s in sides:
                    if abs(z+s*.6)<2.74:
                        beam((x,h-.657,z),(x,h-.144,z+s*.539),.111,.137,wood())
                beam((x,h-.695,z),(x+(-.63 if x>-6 else .63),h-.317,z),.135,.131,wood())
            box(x,3.315+(x+6.92)*.281,0,.214,.205,5.838,wood())
        for j in range(18):
            box(-6.971,.557+.119*j,0,.085,.101,5.541,wood())
        for j in range(10):
            z=(j-4.5)*.619
            beam((-7.245,3.375,z),(-4.31,4.202,z),.121,.142,wood())
        for i in range(20):
            z=-3.087+i*.308
            panel([(-7.29,3.479,z),(-4.272,4.327,z),(-4.272,4.327,z+.305),(-7.29,3.479,z+.305)],
                  rng.choice(slates),thickness=.098,**PAINT)
            beam((-7.29,3.54,z),(-4.272,4.388,z),.042,.061,oxide,**PAINT)
        box(-4.283,4.222,0,.121,.283,6.284,wood())
        for z in (-2.27,-.736,.806,2.231):
            box(-6.26,.74,z,.112,.536,.143,iron,**PAINT)
            box(-6.421,.872,z,.712,.107,.101,iron,**PAINT)
            beam((-6.658,.866,z),(-6.776,1.765,z),.119,.114,iron)
        for i in range(5):
            box(-6.62+i*.114,.963,0,.109,.08,4.921,wood())
            box(-6.602-.021*i,1.16+i*.132,0,.071,.121,4.921,wood())
        _lantern(-5.085,3.74,-1.34,.288)
    # A deliberate clue. One telescope faces the mountain. The other
    # points backwards, directly up at the 23.92 m optical centre.
    with group(36,.5,79):
        _scope((23.92-1.974)/44)
    with group(41.16,.5,80.39,pi):
        _scope(-.046)
    for side in sides:
        with group(14.5*side,0,-17):
            # Worn aggregate survey benches and painted levelling staves bracket
            # the approach and give a human scale to the enormous optical sights.
            box(0,.152,0,7.93,.328,3.392,0x776F5E)
            for i in range(7):
                x=(i-3)*1.128
                box(x,.375,0,1.115,.164,3.38,rng.choice((0x918976,0x908576,0x89816F)),bevel=.021)
            for x in (-3.56,3.56):
                box(x,.838,0,.548,.928,2.832,0x766E5F)
                box(x,1.312,0,.705,.136,3.024,0xAFAB9A)
                for j in range(10):
                    box(x,1.516+.287*j,-.968,.132,.288,.119,0xB74B31 if j%2 else cream)
                box(x,4.245,-.968,.233,.416,.188,crimson)
            for x in (-2.47,0,2.47):
                box(x,.612,.042,.242,.452,.921,0x6A665D)
            for j in range(6):
                box(0,.857,(j-2.5)*.157,5.967,.096,.145,wood())
            for z in (-1.356,1.356):
                box(0,.419,z,6.57,.116,.065,brass, **STEEL)


BOUNDS['winter_conservatory'] = [
    [0, 4.61, -13.896, 16.64, 9.33, .91],
    [-5.746, 3.25, -20.04, .897, 6.53, .892],
    [ 5.746, 3.25, -20.04, .897, 6.53, .892],
    [-7.742, 1.05, -20.496, 1.57, 2.26, 1.57],
    [ 7.742, 1.05, -20.496, 1.57, 2.26, 1.57],
]


def _fronds(rng,x,y,z,radius,count,steps,spread=.138):
    """Tapered and folded leaflets. Backfaces stay dark against the windows."""
    top=(0x4C7137,0x698341,0x3A623B,0x446137,0x89944E,0x66783F)
    shade=(0x2B4E35,0x34522D,0x445A38,0x566433,0x586235)
    for i in range(count):
        a=i*2.399963+rng.uniform(-.13,.13)
        # New fronds stand high. Older leaves droop outside the crown.
        age=i/(count-1)
        length=radius*(.50+.46*sin(age*2.26))*rng.uniform(.89,1.09)
        reach=radius*spread*(.71+.29*abs(sin(2.5*i)))
        bend=rng.uniform(.74,1.012)
        skew=.38*cos(13*a)
        tint=rng.choice(top)
        mid,edges=[],[[],[]]
        for k in range(steps+1):
            t=k/steps
            dx=length*t*(.60+.37*sin(t*pi/2))
            dy=radius*bend*(.884*t*(1-age)+.458*sin(t*pi)-.552*age*t*t)
            mid.append((x+cos(a)*dx,y+dy,z+sin(a)*dx))
            w=reach*(.02+.98*sin(pi*t)**.72)
            for side,e in zip(sides,edges):
                px,py,pz=mid[-1]
                lateral=w*(1+.17*sin(i*4+k*4.5+side))
                e.append((px+side*lateral*sin(a),py-(.46+skew*side)*w,pz-side*lateral*cos(a)))
        for side_index,edge in enumerate(edges):
            below=rng.choice(shade)
            for k in range(steps):
                # The sharp fold reads through glazing at lane distance.
                face=[mid[k],edge[k],edge[k+1],mid[k+1]]
                if side_index==1:face.reverse()
                panel(face,tint)
                panel(face[::-1],below)


def _palm(rng,x,h,z,r,lean):
    """All trunks root in existing planter depths, clear of the glazed roofs."""
    trunk=(0x564934,0x766449,0x625341,0x796843)
    def p(t):
        return (x+lean*(.28*t+.72*t*t),h*t,z+.047*h*sin(pi*t))
    for j in range(6):
        t=j/6
        rod(p(t),p((j+1)/6),r*(.091-.044*t),rng.choice(trunk),7,top=r*(.091-.044*(j+1)/6))
    _fronds(rng,*p(1),r,13 if h>12 else 9,5 if h>12 else 3)


def winter_conservatory():
    """Palm house, scalloped entrance canopy and a flowering east arcade."""
    rng=Random(1875)
    ivory,aged,jade=0xE1D6BA,0xA09C89,0x326256
    # The highest fronds stay below the ellipsoidal roof. Each wing has
    # gaps behind its specimen cabinets to retain the view of the far hills.
    _palm(rng,-6.2,22.8,17.6,7.64,-1.665)
    _palm(rng,7.4,18.6,15.5,7.179,1.291)
    _palm(rng,.8,12.4,11.7,5.02,-1.373)
    for s in sides:
        for j,(x,h,z,r) in enumerate(((30,7.4,17,3.89),(43,6.38,19,4.03),(56,7.25,16,4.16),(67,6.47,18,3.76))):
            _palm(rng,x*s,h+.604*s*cos(3.1*j),z,r,.77*s*(-1)**j)
            _fronds(rng,(x+2.55)*s,1.66,z-2.29,2.629,7,3)
        for x in (34,49,63):
            box(x*s,.638,12.126,12.934,1.362,.881,0x77705B)
            box(x*s,1.318,12.126,13.002,.145,.931,aged)
            box(x*s,8.048,11.492,9.849,.212,.358,iron,**STEEL)
            box(x*s,7.963,11.35,9.612,.108,.101,0xCC995F,**LIT)
    # Three bays of timber door joinery and a graduated glazed fan.
    for x in (-5,0,5):
        box(x,1.435,-13.799,3.155,2.912,.175,jade)
        for s in sides:
            xx=x+s*.667
            box(xx,1.396,-13.94,1.282,2.75,.176,ivory)
            box(xx,.591,-14.04,.977,.81,.075,aged)
            box(xx,1.887,-14.04,1.073,1.462,.087,0x504534 if x else 0xE6AD66,
                **(STEEL if x else LIT))
            for dz in (-.175,.175):
                box(xx+dz,1.893,-14.092,.034,1.48,.038,aged)
            box(xx,1.833,-14.092,1.087,.044,.038,aged)
            box(x+.147*s,1.197,-14.127,.066,.337,.102,brass,**STEEL)
    for x in (-8.24,-6.67,-3.323,-1.66,1.66,3.323,6.67,8.24):
        box(x,4.706,-13.82,.171,9.452,.31,ivory)
        box(x,.46,-13.863,.392,.889,.47,aged)
    for h in (2.952,4.402,6.053,7.259,9.267,9.642):
        box(0,h,-13.897,16.826,.133,.236,ivory)
    for s in sides:
        beam((0,13.789,-14.132),(s*9.147,9.54,-14.132),.275,.291,ivory)
        for i in range(1,9):
            x=.90*i
            beam((0,9.695,-14.103),(x*s,13.76-x*.459,-14.103),.083,.117,aged)
    ring(0,11.668,-14.25,1.203,.104,ivory,24,axis='z')
    # A cast-iron porch shelters the centre doors. The roof is open rib work
    # against the light. The existing transparent material stays on the house.
    for s in sides:
        with group(s*5.746,0,-20.04):
            box(0,.693,0,.881,1.403,.887,aged,bevel=.049)
            box(0,1.385,0,.986,.176,.942,ivory,bevel=.021)
            cyl(0,3.613,0,.215,4.484,ivory,10,top=.162,**PAINT)
            for h in (1.606,1.881,5.45,5.687,5.898):
                cyl(0,h,0,.308,.116,aged,10,**PAINT)
            for z in (-.063,.063):
                beam((0,4.731,z),(-s*1.367,5.889,z),.129,.144,ivory)
            beam((0,4.731,0),(0,5.888,1.268),.124,.147,ivory)
            ring(-s*.895,5.497,0,.33,.071,aged,12,axis='z',sides=4)
        box(s*5.746,5.964,-17,.224,.254,6.928,ivory)
        for z in (-20.34,-19.05,-17.754,-16.463,-15.174,-13.87):
            front=z==-20.34
            br=ivory if front else aged
            beam((s*6.213,5.905,z),(0,8.93,z),.164 if front else .097,.206,br)
        for j in range(4):
            box(s*(.21+j*1.52),8.78-j*.736,-17.092,.109,.172,6.644,aged)
        for j in range(5):
            x=(j+.4)*1.068
            h=2.838-x*.473
            box(x*s,6.089+h/2,-20.325,.095,h,.144,ivory)
        _lantern(s*4.07,5.947,-19.074,.716)
        with group(7.742*s,0,-20.496):
            cyl(0,.194,0,.597,.411,0x873E2B,12,top=.662)
            cyl(0,.743,0,.661,.87,0xB36443,12,top=.834)
            cyl(0,1.124,0,.871,.164,0xCC8564,12)
            cyl(0,1.22,0,.813,.065,0x32291D,12)
            _fronds(rng,0,1.202,0,1.5,10,4)
            _fronds(rng,0,1.329,0,1.68,8,4)
    box(0,6.025,-20.316,12.254,.193,.256,ivory)
    box(0,8.963,-17.19,.241,.172,6.727,brass,**STEEL)
    cyl(0,9.532,-20.31,.145,1.386,brass,8,top=.026,**STEEL)
    # Most of the beds in the drive-through gallery have gone dormant.
    # Just the inner pair have flowered around the high steel hoops.
    for z in (8.2,11.8,24.2,27.8):
        _fronds(rng,100,2.257,z,.715,7,3)
        for i in range(7):
            t=tau*i/7
            x,y=100+.417*cos(t),3.777+.887*sin(t)
            beam((100,2.224,z),(x,y,z),.039,.042,jade)
            for k in range(3):
                a=tau*k/3
                cyl(x+.129*cos(a),y+.156*sin(a),z,.167,.46,
                    rng.choice((0xB84844,0xB36959,0xD17068)),5,top=.03)
