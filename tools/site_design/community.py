"""Six original additions to the surveyed West Reach sites, in local metres."""
from math import pi, sin, cos
from random import Random
from kit import box, rod, beam, cyl, ring, path, panel, group

TAU = 2*pi
PAINT = dict(metal=.24, rough=.57)
STEEL = dict(metal=.62, rough=.47)
RUST = dict(metal=.29, rough=.79)
iron, rust, zinc = 0x343A39, 0x764634, 0x797E7B
cream, bone, red = 0xD0C9B6, 0xBBB6AA, 0x763E39
green, copper, black = 0x385955, 0x5B776B, 0x212828
sides = (-1, 1)


def orchard_screen():
    """Blank field on the front, occupied service frame behind."""
    rng = Random(157)
    for side in sides:
        for i, height in enumerate((37.5, 30.5, 23.5, 16.5)):
            x = side*(42.125+i*2.25)
            box(x, height/2-.1, 82, 2.25, height+.2, 1.52, bone)
            box(x, height-.09, 82, 2.28, .24, 1.73, iron, **RUST)
            box(x, height+.36, 82, 2.33, .81, 1.84, red, **PAINT)
            for face in sides:
                for j in range(3):
                    xx = x+.74*(j-1)
                    tint = rng.choice([0xBAB7A8, 0xAEAC9F, 0xC3BFAE, 0xB5B19F])
                    box(xx, height/2, 82+face*.765, .72, height, .06, tint)
                    run = rng.uniform(.55, 3)
                    box(xx+.26, height-run/2-.14, 82+face*.8, .093, run, .024, 0x918778)
            box(x, .57, 82, 2.25, 1.19, 1.69, 0x807F72)
    # Rain cap with folded drip edges, seams and bleached enamel patches.
    box(0, 43.29, 82, 82.18, .78, 1.74, red, **PAINT)
    for side in sides:
        box(0, 42.98, 82+side*.88, 82.18, .13, .082, 0x563C34, **RUST)
        for i in range(23):
            x = -39.6+i*3.6
            box(x, 43.3, 82+side*.884, .125, .79, .064, 0x985C4E, **PAINT)
            box(x+.2, 43.51, 82+side*.889, rng.uniform(.09, .52), .08, .047, 0xAF7663)
    # Tie rods clear the existing raking buttresses on their inner side.
    for i in range(9):
        x = -38+9.5*i
        box(x, 22.5, 82.79, .27, 41, .33, zinc, **STEEL)
        for y in (9.4, 22, 35):
            if i < 8:
                beam((x, y-5.95, 82.69), (x+9.5, y+5.95, 82.69), .08, .08, iron)
                beam((x, y+5.95, 82.69), (x+9.5, y-5.95, 82.69), .08, .08, iron)
        support = -14.4 if i == 3 else x
        beam((support, 7.69, 82.77), (support, 9.24, 84.43), .14, .17, rust, **RUST)
        box(support, 9.19, 83.6, .23, .26, 1.8, iron, **STEEL)
    # The top of the stair emerges through a cut-out in the deck.
    for x, w in ((-27, 26), (16, 48)):
        box(x, 9.33, 83.62, w, .14, 1.72, 0x5A5047, **RUST)
    for z in (82.82, 84.43):
        box(0, 9.4, z, 80, .28, .11, rust, **RUST)
        for y in (9.95, 10.52):
            box(0, y, z, 80, .061, .061, 0x904D2B, **RUST)
        for i in range(33):
            box(i*2.5-40, 9.97, z, .073, 1.16, .073, iron, **RUST)
    # Access stair rises from the gravel, with two steel stringers.
    for i in range(48):
        t = (i+.5)/48
        box(-14*t, (i+1)*9.4/48-.04, 83.67, .305, .08, 1.35,
            rng.choice([0x716453, 0x644D43, 0x8B6345]), **RUST)
    for z in (83, 84.34):
        beam((-14, 9.18, z), (0, -.17, z), .19, .16, rust, **RUST)
        for i in range(9):
            box(-14*i/8, .52+9.4*i/8, z, .056, 1.23, .056, iron)
        for y in (.56, 1.12):
            beam((-14, 9.4+y, z), (0, y, z), .065, .065, rust, **RUST)
    # Narrow access ladder between gallery and cap, with a safety cage above.
    for x in (39.06, 39.82):
        box(x, 27, 83.26, .092, 35.3, .09, iron, **STEEL)
    for i in range(97):
        box(39.44, 9.7+i*.36, 83.26, .78, .045, .057, rust, **RUST)
    for i in range(9):
        ring(39.44, 12+i*4, 83.51, .56, .038, rust, n=10, sides=4, **RUST)
    for x in (39.02, 39.86):
        box(x, 28, 83.88, .047, 32, .047, rust, **RUST)


def _clock_face():
    """Local face looking towards -Z. The second dial turns with its hands."""
    rod((0, 0, -.27), (0, 0, -.341), 2.31, 0xD9CEAF, 48)
    ring(0, 0, -.31, 2.33, .108, 0x735747, n=48, axis='z', sides=5, **RUST)
    for j in range(60):
        a = TAU*j/60
        big = j%5 == 0
        length = .31 if big else .13
        x, y = (2.17-length/2)*sin(a), (2.17-length/2)*cos(a)
        def mark(dx, dy):
            return (x+dx*cos(a)+dy*sin(a), y-dx*sin(a)+dy*cos(a), -.356)
        r, t = (.052 if big else .021), length/2
        panel([mark(-r,-t), mark(r,-t), mark(r,t), mark(-r,t)], black, thickness=.035)
    # Raised, tapered black metal hands and brass cap.
    for a, length, w, depth in ((TAU*(2+17/60)/12, 1.3, .115, -.396),
                                 (TAU*17/60, 1.86, .075, -.45)):
        def pt(t, dx):
            return (-sin(a)*t-cos(a)*dx, cos(a)*t-sin(a)*dx, depth)
        panel([pt(-.26, -w), pt(.78*length, -w*.74), pt(length, 0),
               pt(.78*length, w*.74), pt(-.26, w)], black, thickness=.046, **PAINT)
    rod((0, 0, -.35), (0, 0, -.52), .18, iron, 16, **STEEL)
    rod((0, 0, -.51), (0, 0, -.56), .086, 0xB69A5F, 10, **STEEL)


def departure_court():
    rng = Random(947)
    # Folded fascia fixed to the lip of the existing sheet roof.
    box(0, 12.21, -36.72, 151.1, 1.17, .34, green, **PAINT)
    for y in (11.59, 12.84):
        box(0, y, -36.75, 151.32, .122, .55, zinc, **STEEL)
    for i in range(216):
        x = -75.25+.7*i
        box(x, 12.19, -36.94, .19, 1.16, .16,
            rng.choice([0x5B7771, 0x55746B, 0x637975, 0x455E54]), **PAINT)
        if i%8 == 0:
            box(x+.16, 11.84, -36.905, .13, .52, .07, 0x8D7360, **RUST)
    for x in (-70, -50, -30, -10, 10, 30, 50, 70):
        # Rust-red plinth bands around the original rectangular columns.
        box(x, .75, -30, 1.02, .86, 1.23, red, **PAINT)
        for y in (1.16, 10.72):
            box(x, y, -30, 1.11, .125, 1.34, bone)
    with group(0, 8.9, -35.4):
        # The weight is carried by both hangers through a bolted steel yoke.
        box(0, 2.77, 0, 6.5, .49, .29, 0x4E5352, **STEEL)
        for side in sides:
            box(0, 2.77+side*.234, 0, 6.65, .085, .56, iron, **STEEL)
            box(1.12*side, 2.8, 0, .22, 1.33, .33, iron, **STEEL)
            box(1.12*side, 2.77, -.175, .42, .43, .105, rust, **RUST)
            for dx in (-.118, .118):
                rod((1.12*side+dx, 2.77, -.2), (1.12*side+dx, 2.77, -.273),
                    .065, zinc, 6, **STEEL)
        rod((0, 0, -.29), (0, 0, .29), 2.45, iron, 48, **STEEL)
        _clock_face()
        with group(0, 0, 0, pi):
            _clock_face()
    for x in (-60, -40, -20, 20, 40, 60):
        for dx in (-1.85, 1.85):
            box(x+dx, 10.83, -32, .073, 2.93, .095, iron, **STEEL)
        box(x, 8.8, -32, 5.28, 1.56, .21, 0xB5A88D, **PAINT)
        for j in range(4):
            y = 8.29+j*.34
            box(x, y, -32.01, 5.08, .29, .235, 0x2B3534, **PAINT)
            box(x-1.98, y, -32.134, .64, .095, .03, 0x716F5D)
        for dx in (-1.51, 1.51):
            box(x+dx, 8.8, -32, .053, 1.42, .263, zinc, **STEEL)


def blue_hour_lido():
    """A pair of round wind shelters on the promenade above the arcade."""
    rng = Random(1958)
    for side in sides:
        # Step the wall back down to the outer corners. The end returns pick
        # up the alignment of the existing arcaded gallery below.
        for j, h in enumerate((2.12, 1.62, 1.13, .6)):
            for direction in sides:
                x = side*(33.3+direction*(9.2+2.42*j))
                box(x, 14.82+h/2, 58.05, 2.46, h, 2.62, bone)
                box(x, 14.82+h, 58.05, 2.51, .17, 2.84, cream)
        box(side*40, 14.96, 56.55, 55, .26, .83, 0xA39D8C)
        for y in (15.6, 16.15):
            box(side*40, y, 56.55, 55, .086, .086, green, **PAINT)
        for i in range(23):
            x = side*(12.5+2.5*i)
            box(x, 15.64, 56.55, .106, 1.15, .106, copper, **PAINT)
            if i%3 == 1:
                box(x, 14.71, 56.07, .185, .65, .21, 0x78796C)
        with group(side*33.3, 14.86, 65):
            # Progressively projecting white cast-concrete rings with
            # a shadow line at the junction of the plinth and iron louvres.
            for i in range(3):
                cyl(0, .27+i*.54, 0, 8.76-i*.52, .57, bone if i%2 else cream, 28)
            cyl(0, 1.84, 0, 7.08, .55, cream, 28)
            cyl(0, 3.73, 0, 6.62, 3.48, 0x1F3432, 28, **PAINT)
            for i in range(8):
                cyl(0, 2.19+i*.409, 0, 6.97, .23, green if i%2 else copper,
                    28, top=6.69, **PAINT)
            for i in range(14):
                a = TAU*i/14
                box(7.14*sin(a), 3.48, 7.14*cos(a), .35, 3.96, .5, cream, yaw=a)
                if i%2 == 0:
                    box(8.09*sin(a), 3.26, 8.09*cos(a), .24, 4.55, .32, bone, yaw=a)
            cyl(0, 5.48, 0, 8.73, .25, 0x847E6F, 32)
            cyl(0, 5.83, 0, 9.02, .6, cream, 32)
            cyl(0, 6.17, 0, 9.06, .14, 0x586D61, 32, **PAINT)
            cyl(0, 6.28, 0, 8.92, .23, 0x71746C, 32, top=1.3)
            for i in range(32):
                a = TAU*(i+.5)/32
                h = rng.uniform(.13, .54)
                box(8.996*sin(a), 6.1-h/2, 8.996*cos(a), rng.uniform(.08, .21),
                    h, .058, 0x979581, yaw=a)


def _crest(x, y, z, h=1.0):
    cyl(x, y+h*.31, z, .095*h, .67*h, iron, 6, **PAINT)
    cyl(x, y+h*.56, z, .24*h, .26*h, copper, 6, top=.135*h, **PAINT)
    cyl(x, y+h*.86, z, .13*h, .52*h, iron, 6, top=0, **PAINT)


def winter_conservatory():
    """Ventilation lights and oxidised ironwork over the existing glass."""
    # The drum has a 24 m radius and an ellipsoidal 22 m rise, ending at
    # y=39.3. Bed this crest around the existing conical weather cap.
    ring(0, 39.74, 24, 5.48, .23, copper, n=32, sides=6, **PAINT)
    ring(0, 41.08, 24, 5.48, .086, iron, n=32, sides=4, **PAINT)
    for j in range(0, 16, 2):
        a = j*TAU/16
        x, z = 5.48*sin(a), 24+5.48*cos(a)
        _crest(x, 39.75, z, 2.03 if j%4 else 2.97)
        # Sloping lightning strap tied into the cap.
        beam((x, 41.1, z), (x*.82, 40.88, 24+(z-24)*.82), .105, .105, iron)
    ring(0, 17.36, 24, 24.19, .305, copper, n=48, sides=5, **PAINT)
    for side in sides:
        # Louvres sit over the clear panels and purlins. Keep the existing
        # transparent roof underneath so that the wings transmit skylight.
        for z in (19.5, 34.5):
            with group(49*side, 12.76, z):
                for dz in sides:
                    box(0, .24, 5.6*dz, 45.6, .55, .39, green, **PAINT)
                    box(0, 2.52, 3.15*dz, 45.6, .13, .15, copper, **PAINT)
                box(0, 3.92, 0, 45.7, .29, .46, copper, **PAINT)
                for j in range(10):
                    x = -22.5+j*5
                    for dz in sides:
                        beam((x, .35, dz*5.6), (x, 2.5, dz*3.15), .21, .24, zinc, **STEEL)
                        beam((x, 2.5, dz*3.15), (x, 3.92, 0), .21, .24, zinc, **STEEL)
                for x in (-15, 0, 15):
                    box(x, 4.95, 0, 9.52, 2.03, 1.56, 0x223733)
                    for dz in sides:
                        for j in range(4):
                            box(x, 4.25+j*.45, .884*dz, 9.63, .211, .337, copper, **PAINT)
                    for xx in (x-4.81, x+4.81):
                        box(xx, 4.93, 0, .24, 2.16, 2.24, zinc, **STEEL)
                        _crest(xx, 6.06, 0, 1.23)
                    box(x, 6.04, 0, 10.43, .24, 2.5, green, **PAINT)
                    for k in range(0, 5, 1 if z<25 else 2):
                        xx = x+(k-2)*1.76
                        cyl(xx, 6.49, 0, .16, .74, iron, 5, top=0, **PAINT)
                    box(x, 6.35, 0, 9.73, .076, .08, iron, **PAINT)
        box(49*side, 12.67, 10.41, 52, .44, .51, green, **PAINT)
        for j in range(6):
            x = side*(24+j*10)
            box(x, 6.28, 11.24, .37, 12.6, .36, copper, **PAINT)
            box(x, 11.92, 11, .79, .8, .73, zinc, **STEEL)
            box(x, 1.13, 11.19, .83, 2.29, .64, 0xA09D87)
            for dx in sides:
                if (j==0 and dx==-side) or (j==5 and dx==side):
                    continue
                beam((x, 10.03, 11.23), (x+dx*2.38, 12.53, 11.23),
                     .146, .156, green, **PAINT)


def hollow_grove():
    """Cantilevered forestry shelter. The existing bench stays in place."""
    rng = Random(711)
    timber = [0x6A5945, 0x82725C, 0x766453, 0x605748, 0x746955, 0x76634F]
    slate = [0x494741, 0x4F534D, 0x565647, 0x505255, 0x54504A, 0x605B4F]
    with group(41.6, 0, 63.65):
        def roof(x):
            return 2.79+.27*x
        def tile(x, z, h=0):
            return (x, roof(x)+h, z)
        # Timber shoes, short grain at waterline, angle brackets and bolts.
        for x in (-1.3, 1.3):
            h = roof(x)-.23
            box(x, .066, 0, .287, .305, .296, 0x747367, bevel=.019)
            box(x, h/2+.079, 0, .193, h-.158, .208, 0x756452, bevel=.009)
            box(x, .265, 0, .21, .24, .22, 0x444937, **RUST)
            for side in sides:
                box(x+side*.097, h-.245, 0, .023, .43, .17, zinc, **STEEL)
                for y in (.297, h-.18, h-.39):
                    rod((x+side*.092, y, 0), (x+side*.123, y, 0), .03, iron, 6, **RUST)
            box(x, h+.014, -.456, .183, .19, 2.42, 0x705B46)
            beam((x, h-.58, -.052), (x, h-.014, -.896), .135, .133, 0x6E5949)
            box(x, h-.421, -.105, .139, .349, .029, zinc, **STEEL)
            rod((x,h-.48,-.11),(x,h-.48,-.136),.023,rust,6,**RUST)
        # Dressed rear boards follow the fall of the roof. A narrow vent
        # remains around the upper board ends instead of a sealed box.
        for x in (-1.3, 1.3):
            for y in (.27, 1.21, 2.03):
                box(x*.5, y, .034, 1.36, .095, .096, timber[3])
        for i in range(17):
            x = (i-8)*.165
            h = roof(x)-.23
            box(x, h/2+.067, .135, .159, h-.14, .086, rng.choice(timber))
            for j in range(2):
                xx, ht = x+rng.uniform(-.062, .062), rng.uniform(.07, .48)
                box(xx, .14+ht/2, .18, rng.uniform(.014, .038), ht, .012, 0x494939)
        # Staggered split shakes nailed over the inner face. Keep the
        # windward side slatted so the seat remains visible from the spur.
        for i in range(7):
            for j in range(9):
                x = (j-4)*.257
                y = .35+i*.267
                box(x, y, .078, .252, .26+rng.uniform(-.012, .021), .05, rng.choice(timber))
        for z in (-1.63, -1.18, -.61, -.07, .38, .86):
            beam(tile(-1.67,z,-.082), tile(1.86,z,-.082), .129, .136, 0x665747)
        # Roof boards and staggered, individually pitched overlapping shakes.
        panel([tile(-1.67,-1.73), tile(-1.67,.93), tile(1.87,.93), tile(1.87,-1.73)],
              0x403E38, thickness=.061)
        for i in range(15):
            x0 = -1.684+.234*i
            x1 = x0+.318
            for j in range(12):
                z0 = -1.722+.224*j+rng.uniform(-.008, .008)
                z1 = z0+.216
                lo = rng.uniform(.059, .074)
                hi = .037
                x = x0+rng.uniform(-.02, .019)
                panel([tile(x,z0,lo), tile(x,z1,lo), tile(x1,z1,hi), tile(x1,z0,hi)],
                      rng.choice(slate), thickness=.043)
                if rng.random()<.26:
                    # Moss takes hold on the shaded edges of lifted slates.
                    box(x+.022, roof(x)+lo+.026, z0+.106, .057, .035,
                        rng.uniform(.052, .164), rng.choice([0x66643A, 0x535637, 0x505938]))
        for z in (-1.703, .912):
            beam(tile(-1.695,z,-.065), tile(1.905,z,-.065), .09, .167, 0x806A53)
        for x in (-1.66, 1.86):
            box(x, roof(x)-.061, -.41, .098, .145, 2.71, 0x63563E)
        # Narrow side lattice above the passenger sightline.
        for i in range(4):
            box(1.28, 2.19+.158*i, -.488, .063, .134, .97, rng.choice(timber))
        box(1.28, 2.47, -.961, .086, .78, .09, timber[0])


def sad_hill():
    """Iron leaves folded flat against the wall. Maintain the clear avenue."""
    rng = Random(533)
    dark = 0x4B3830
    scale = [0x653D2E, 0x4E3930, 0x624331, 0x543D2F, 0x755138]
    rock = [0x87816D, 0x928C77, 0xA49C82, 0x978D74, 0x787361]
    for side in sides:
        y = 1.62 if side<0 else 1.89
        x = 6.7*side
        # A weathered cornice with a broken split cap and small deposits.
        box(x, y+.101, -157, 1.282, .226, 1.28, rng.choice(rock), bevel=.044)
        for j in sides:
            box(x+.29*j, y+.258, -157, .56, .18, 1.126, rng.choice(rock),
                yaw=rng.uniform(-.066,.052), bevel=.05)
        for j in range(3):
            box(x+.098*j*side, y+.397+.112*j, -156.98, .84-.177*j, .165,
                .68-.08*j, rng.choice(rock), yaw=side*.293+j*.21, bevel=.064)
        for j in range(12):
            xx = x+rng.uniform(-.537,.537)
            h = rng.uniform(.025,.134)
            box(xx, y+.21-h/2, -157.643, .053, h, .016, 0x646542)
        # Gate pivots stand on the side facing the approach. The lower
        # strap spans the outer stones, staying inside the wall footprint.
        cyl(7.17*side, 1.134, -157.55, .078, 1.78, iron, 8, **RUST)
        for h in (.53, 1.4):
            box(6.992*side, h, -157.481, .414, .197, .184, rust, **RUST)
            cyl(7.17*side, h, -157.56, .116, .185, dark, 8, **RUST)
            for dx in (-.12, .035):
                rod(((6.99+dx)*side,h,-157.55), ((6.99+dx)*side,h,-157.621),
                    .04, iron, 6, **RUST)
        sag = .22 if side==1 else .036
        def point(u, level, dz=0):
            return (side*(7.169+5.924*u), level-sag*u, -157.565+.183*u+dz)
        def top(u):
            return 1.772+.189*cos(pi*u)+.085*cos(TAU*u)
        n = 24
        for i in range(n+1):
            u = i/n
            if side == 1 and i in (12, 13, 16, 19):
                continue
            end = i in (0,n)
            w = .092 if end else .036
            lean = -.021 if side==1 and i in (11,14,18) else 0
            pt = point(u+lean, top(u)+(.255 if end else .13))
            mat = rng.choice(scale)
            beam(point(u,.272), pt, w, w, mat, **RUST)
            if end or i%2==0:
                cap = .089 if end else .055
                cyl(*pt, cap, .085, dark, 6, **RUST)
                cyl(pt[0], pt[1]+cap*1.36, pt[2], cap*.93, cap*2.37, mat, 5, top=0, **RUST)
            if i%3==0:
                rod(point(u,.687,-.015), point(u,.687,-.069), .038, rust, 6, **RUST)
        for level in (.283, .691):
            beam(point(0,level), point(1,level), .068, .077, dark, **RUST)
        for i in range(12):
            u, v = i/12, (i+1)/12
            for dh in (0, -.216):
                if dh and side==1 and i>=5:
                    continue
                beam(point(u,top(u)+dh), point(v,top(v)+dh), .06, .06, dark, **RUST)
            if side<0 or i<5:
                mid = (u+v)/2
                ring(*point(mid,top(mid)-.108), .105, .022,
                     rng.choice(scale), n=8, axis='z', sides=4, **RUST)
            if side==1 and i in (4,7):
                continue
            # Patchwork lower plates. Rust colour varies at each cold joint.
            panel([point(u,.284,.02),point(v,.284,.02),point(v,.666,.02),
                   point(u,.666,.02)],rng.choice(scale),thickness=.043,**RUST)
            for j in range(3):
                dx = (i+rng.random())/12
                beam(point(dx,.328,-.014), point(dx,.328+rng.uniform(.05,.308),-.014),
                     .031,.041,rng.choice([0x894F30,0x69402D]),**RUST)
