"""Projected mechanisms for the Low Cloud windshield insert.

Call export(path, cam, width, height) in Blender. The 81 samples are angular
stations of one outstroke, not time samples. The compositor drives the crank
through them in both directions. No objects, materials or scenes are created.
"""
import json
from math import cos, exp, radians, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector


_ASSETS = Path(__file__).resolve().parents[2] / "public" / "assets"
# src/wiper-drive.js in glass U,V. Inner radius, outer radius, clocking
# in radians and signed offset normal to the radial line, in metres.
_BLADES = ((.159, .571, .128, .026), (.159, .564, .169, .026))
_TRAVEL = radians(75)

# Weather_Glass from uploaded-car.glb, projected on windshield.u, .v and
# .normalOut, measured to 0.01 mm. Only the front pane is relevant. Keep
# the original diagonals as the surface is slightly compound curved.
_PANE = (
    (-606.58, 39.64, -16.70), (-674.23, -299.30, -21.14), (-696.24, 59.67, -31.40),
    (-604.54, 339.56, -24.19), (-548.09, 333.48, -13.87), (-519.63, -318.52, 2.90),
    (-458.77, 10.84, 4.44), (-401.54, 322.33, 5.23), (-247.88, -11.98, 21.18),
    (-282.63, -334.70, 22.58), (.09, -337.14, 27.49), (-212.66, 313.51, 18.72),
    (.09, -14.65, 23.13), (.09, 313.17, 17.99), (212.67, 313.51, 18.72),
    (248.05, -11.98, 21.18), (401.87, 322.34, 5.23), (459.26, 10.84, 4.44),
    (282.80, -334.70, 22.58), (519.64, -318.52, 2.90), (548.10, 333.48, -13.87),
    (606.91, 39.65, -16.70), (674.72, -299.30, -21.14), (696.26, 59.68, -31.40),
    (604.55, 339.56, -24.19), (776.29, -283.08, -41.04), (-776.43, -283.09, -41.04),
)
_FACES = (
    (0,1,2),(3,0,2),(0,3,4),(5,1,0),(6,5,0),(7,6,4),(6,0,4),(8,6,7),
    (9,5,6),(9,6,8),(9,8,10),(11,8,7),(8,11,12),(8,12,10),(12,11,13),
    (12,13,14),(12,14,15),(12,15,10),(15,14,16),(15,16,17),(15,17,18),
    (15,18,10),(17,19,18),(20,17,16),(21,17,20),(22,19,21),(17,21,19),
    (23,21,24),(21,23,22),(20,24,21),(23,25,22),(2,1,26),
)


def _glass(x, y):
    """Depth in mm, with the same edge extrapolation as src/wiper-fit.js."""
    error = float('inf')
    for i, j, k in _FACES:
        u, v, h = _PANE[i]
        b, c = _PANE[j], _PANE[k]
        dx, dy, ex, ey = b[0]-u, b[1]-v, c[0]-u, c[1]-v
        det = dx*ey - dy*ex
        s = ((x-u)*ey - (y-v)*ex)/det
        t = ((y-v)*dx - (x-u)*dy)/det
        e = max(-s, -t, s+t-1, 0)
        if e < error:
            error = e
            z = h + s*(b[2]-h) + t*(c[2]-h)
            if not e:
                break
    return z


def _xyz(xyz):
    x, y, z = xyz  # glTF Y-up to Blender Z-up, forward is +Y
    return Vector((x, -z, y))


# Cool dusk light. Black rubber, enamel, spring steel and dark phosphate.
# Base sRGB brightness, reflected sky, width of reflected horizon, polished rim.
_RUBBER = (6, 6, 3, 7)
_PAINT = (10, 18, 15, 36)
_STEEL = (16, 30, 28, 66)
_CAST = (8, 13, 8, 22)


def _shade(normal, view, finish):
    base, sky, streak, rim = finish
    if normal.dot(view) < 0:
        normal = -normal
    inc = min(1, normal.dot(view))
    # Mirror the view through the actual facet. The upper sky wraps around
    # the sweep. A narrow lit break above the treeline catches rolled edges.
    reflected = normal*(2*inc) - view
    overcast = max(0, min(1, (reflected.z+.09)*1.65))
    strip = exp(-((reflected.z-.24+.08*reflected.x)/.108)**2)
    f = (1-inc)**5
    a = base*(.84+.24*normal.z)
    b = sky*overcast + streak*strip + rim*f*(.35+.65*overcast)
    return round(a+b*.83), round(a*1.05+b*.94), round(a*1.10+b)


class _Frame:
    def __init__(self, cam, width, height):
        self.size = width/2, height/2
        self.eye = cam.matrix_world.translation
        self.view = cam.matrix_world.normalized().inverted()
        self.projection = cam.calc_matrix_camera(
            bpy.context.evaluated_depsgraph_get(), x=width, y=height)
        self.triangles = []
        self.blades = []
        self.lips = []

    def project(self, p):
        local = self.view @ p
        clip = self.projection @ local.to_4d()
        if -local.z <= 0:
            raise ValueError("A wiper crossed the camera plane")
        x, y = self.size
        return (round(x*(1+clip.x/clip.w), 2),
                round(y*(1-clip.y/clip.w), 2), round(-local.z, 4))

    def loft(self, rings, finish):
        """Join matching profile rings with end caps, preserving topology."""
        points = [p for ring in rings for p in ring]
        screen = [self.project(p) for p in points]

        def tri(i, j, k):
            a, b, c = points[i], points[j], points[k]
            normal = (b-a).cross(c-a).normalized()
            view = (self.eye - (a+b+c)/3).normalized()
            self.triangles.append(screen[i]+screen[j]+screen[k]+_shade(normal, view, finish))

        n = len(rings[0])
        last = len(points)-n
        for i in range(1, n-1):
            tri(0, i+1, i)
            tri(last, last+i, last+i+1)
        for ring in range(0, last, n):
            for i in range(n):
                a, b = ring+i, ring+(i+1) % n
                tri(a, b, b+n)
                tri(a, b+n, a+n)

    def spindle(self, center, axis, radius_axis, steps, finish, sides=10):
        other = axis.cross(radius_axis)
        ring = [radius_axis*cos(tau*i/sides)+other*sin(tau*i/sides) for i in range(sides)]
        self.loft([[center+axis*(h*.001)+r*(d*.001) for r in ring]
                   for h, d in steps], finish)


def _linkage(frame, glass, mount, blade, amount):
    inner, outer, base, offset = blade
    pivot = _xyz(mount['pivot'])
    n = _xyz(mount['axis']).normalized()
    u, v = _xyz(glass['u']), _xyz(glass['v'])
    pos = (pivot - _xyz(glass['center']))*1000
    pu, pv, pn = pos.dot(u), pos.dot(v), pos.dot(n)
    angle = base+amount*_TRAVEL
    c, s = cos(angle), sin(angle)
    along = u*c+v*s
    across = v*c-u*s

    # Shop dimensions in mm about the factory spindle. Convert once at the
    # world boundary. Positive height points out of the glass.
    lo, hi, rail = inner*1000, outer*1000, offset*1000

    def point(x, y, z):
        return pivot+(along*x+across*y+n*z)*.001

    def bed(x):
        return _glass(pu+x*c-rail*s, pv+x*s+rail*c)-pn

    def beam(stations, finish, rolled=True):
        # Stampings get real rolled shoulders for subpixel glints.
        shape = ((-.68,-1),(.68,-1),(1,-.56),(1,.56),(.68,1),(-.68,1),
                 (-1,.56),(-1,-.56)) if rolled else ((-1,-1),(1,-1),(1,1),(-1,1))
        frame.loft([[point(x,y+a*w/2,z+b*h/2) for a,b in shape]
                    for x,y,z,w,h in stations], finish)

    def pin(x, y, z, width, radius):
        w = width/2
        frame.spindle(point(x,y,z), across, along,
            ((-w-.65,radius*.78),(-w,radius),(w,radius),(w+.65,radius*.78)),
            _STEEL, 6 if radius < 2.2 else 8)

    # The broad sweep follows the end points. Water contact uses all 13
    # projected toe centres, where the curved pane bows away from the chord.
    stations = [lo+(hi-lo)*i/12 for i in range(13)]
    heights = [bed(x) for x in stations]
    lip = [frame.project(point(x,rail,h+.8))[:2] for x,h in zip(stations,heights)]
    frame.lips.append(lip)
    frame.blades.append(lip[0]+lip[-1])

    # Vulcanised lip, neck and retaining channel follow the compound pane.
    # A pair of sprung rails nest just under the folded upper rubber flange.
    profile = ((-.34,.8),(.34,.8),(1.95,3.45),(.94,4.3),(4.12,4.7),
               (4.12,7.3),(-4.12,7.3),(-4.12,4.7),(-.94,4.3),(-1.95,3.45))
    frame.loft([[point(x,rail+y,h+z) for y,z in profile]
                for x,h in zip(stations,heights)], _RUBBER)
    for side in (-1,1):
        beam([(x,rail+side*4.3,h+5.9,1.4,1.25) for x,h in zip(stations,heights)], _STEEL, False)
    for a,b in ((lo-.45,lo+6.2),(hi-6.2,hi+.45)):
        beam([(x,rail,bed(x)+5.4,10.9,5.4) for x in (a,b)], _CAST)

    # Suspension. Two independent rockers each carry two crimped claws.
    # Their centre pins pitch with their own section of the curved blade.
    hub = 371 if outer > .57 else 370
    main = []
    for sign in (-1,1):
        left, right = sorted((hub+sign*50,hub+sign*174))
        joint = (left+right)*.5
        z = (bed(left)+bed(right))*.5+13.9
        main.append((joint,rail,z,8.5,4.7))
        for x in (left,right):
            beam([(k,rail,bed(k)+7.1,11.5,6.1) for k in (x-3.9,x+3.9)], _PAINT)
        for shift in (-4.85,4.85):
            beam([(left-2,rail+shift,bed(left)+9.0,1.85,3.55),
                  (left+21,rail+shift,bed(left+21)+11.9,1.85,3.75),
                  (joint,rail+shift,z,1.85,4.9),
                  (right-21,rail+shift,bed(right-21)+11.9,1.85,3.75),
                  (right+2,rail+shift,bed(right)+9.0,1.85,3.55)], _PAINT, False)
        pin(joint,rail,z,12.5,2.15)

    # Main bridge and removable slotted hook. Keep the openings between
    # bridges clear, particularly when the driver sees the wiper edge-on.
    top = bed(hub)+19.6
    beam([main[0],(hub-78,rail,bed(hub-78)+16.1,8.7,4.2),
          (hub-25,rail,top-.9,10.0,5.7),(hub,rail,top,10.2,5.9),
          (hub+25,rail,top-.9,10,5.7),(hub+78,rail,bed(hub+78)+16.1,8.7,4.2),
          main[1]], _PAINT)
    beam([(hub-12,rail,top-.65,13.1,9.2),(hub-7,rail,top,14.7,13.2),
          (hub+6,rail,top,14.7,13.2),(hub+11,rail,top-.65,12.9,9.2)], _CAST)
    pin(hub,rail,top,16,3.65)

    # Fixed scuttle grommet, driven hex boss and the lift-up service hinge.
    frame.spindle(pivot,n,along,((-14,14),(-6,14),(-4,12.3),(4,11.7)),_RUBBER,8)
    frame.spindle(pivot,n,along,((2,10.7),(12,10.7),(14.3,9.3)),_CAST)
    frame.spindle(pivot,n,along,((14.1,6.1),(17,6.1),(18,5.0)),_STEEL,6)
    beam([(-6,0,7.7,17,11),(7,0,8,19.7,14),(25,0,13,17.7,14),
          (33,1,13,16.9,12)], _CAST)
    pin(25,0,13,19,3.6)
    # The stamped channel pitches about the hinge. Its tip drives the
    # thinner spring strip that locks to the clip at the blade centre.
    elbow = bed(171)+21.1
    beam([(29,0,14,16.8,12.4),(43,.8,15,16.9,12.1),
          (134,7.4,elbow*.7+5.3,14.1,8.6),(171,10,elbow,12.3,6.3)], _PAINT)
    beam([(164,10,elbow,9.2,4.75),(224,14.2,elbow*.68+top*.32+1.9,8.8,4.5),
          (hub-22,23,top+3.4,8.5,4.1),(hub+4,25,top+3.6,8.4,4.2),
          (hub+10,25,top+.5,8.4,4.0)], _PAINT)


def export(path, cam, width, height):
    """Write a projected animation for a fixed perspective camera."""
    if cam.data.type != 'PERSP':
        raise ValueError("The linkage expects a perspective camera")
    with (_ASSETS / 'uploaded-car-surfaces.json').open() as f:
        sedan = json.load(f)
    bpy.context.view_layer.update()
    frame = _Frame(cam, width, height)
    with Path(path).open("w", encoding="utf8") as stream:
        stream.write("[")
        for index in range(81):
            frame.triangles.clear()
            frame.blades.clear()
            frame.lips.clear()
            for mount, blade in zip(sedan['wipers'], _BLADES, strict=True):
                _linkage(frame, sedan['windshield'], mount, blade, index/80)
            if len(frame.triangles) > 3000:
                raise ValueError("Linkage exceeds the compositing budget")
            if index:
                stream.write(",\n")
            json.dump(dict(blades=frame.blades, lips=frame.lips, triangles=frame.triangles),
                      stream, separators=(',', ':'), allow_nan=False)
        stream.write("]\n")
