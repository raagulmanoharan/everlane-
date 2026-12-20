"""Riveted suspension tower. All coordinates are metres in the local deck frame."""

WEB = '596963'
FLANGE = '455550'
REVEAL = '333e3b'
PLATE = '51605a'
EDGE = '69736a'
OXIDE = '715849'
RIVET = '838579'


def portal(b, station):
    """Build one complete portal, including both plinths and paired rope saddles."""
    def block(l, h, depth, width, height, finish):
        b.box((station, l, h), (depth, width, height), finish)

    def span(l1, h1, l2, h2, depth, width, finish):
        b.beam((station, l1, h1), (station, l2, h2), depth, width, finish)

    # A through-bolt shows a head on both approaches.
    def bolt(l, h, depth, radius=.044, finish=RIVET):
        half = depth * .5 + .035
        b.rod((station - half, l, h), (station + half, l, h), radius, finish)

    for side in (-1, 1):
        foot, crown = side * 6.46, side * 6.12
        # Battered concrete shoe above the pier, with a recessed drip course
        # beneath the coping. The innermost edge is 5.66 m from centreline.
        block(foot, -.56, 2.10, 1.60, 1.28, '696a60')
        block(foot, .19, 2.03, 1.55, .22, '757568')
        block(foot, 1.11, 1.93, 1.48, 1.62, '8a8779')
        block(foot, 1.96, 1.90, 1.46, .08, '585b4e')
        block(foot, 2.10, 2.04, 1.58, .20, '959080')
        # Iron bed and sole plate.
        block(foot, 2.245, 1.63, 1.52, .09, REVEAL)
        block(foot, 2.34, 1.53, 1.48, .10, OXIDE)
        block(foot, 2.47, 1.32, 1.43, .16, FLANGE)
        for edge in (-1, 1):
            bolt(foot + edge * .57, 2.47, 1.32, .057)
            bolt(foot + edge * .21, 2.47, 1.32, .057, OXIDE)
            for face in (-1, 1):
                x = station + face * .696
                y = foot + edge * .52
                b.rod((x, y, 2.38), (x, y, 2.54), .058, '625a4d')

        # The overlapping outer webs slide behind the centre plate. Their
        # tapered outside edges carry continuous raised angle irons.
        lo, hi = 2.53, 19.10
        span(foot, lo, crown, hi, 1.00, .74, WEB)
        for edge in (-1, 1):
            span(foot + edge * .486, lo, crown + edge * .25, hi,
                 .982, .346, '54645f')
            span(foot + edge * .610, lo, crown + edge * .376, hi,
                 1.075, .128, FLANGE)
            span(foot + edge * .661, lo, crown + edge * .427, hi,
                 1.13, .034, REVEAL)
            for i, h in enumerate((3.12, 4.17, 5.22, 6.27, 7.36, 8.49,
                                   9.62, 10.75, 11.89, 13.02, 14.15, 15.28,
                                   16.41, 17.54, 18.64)):
                t = (h - lo) / (hi - lo)
                l = foot + (crown - foot) * t + edge * (.601 - .234 * t)
                bolt(l, h, 1.075, .039, OXIDE if (i + edge * side) % 6 == 0 else EDGE)

        for h in (5.75, 11.34, 15.91):
            t = (h - lo) / (hi - lo)
            l = foot + (crown - foot) * t
            width = 1.404 - .468 * t
            block(l, h, 1.156, width, .18, PLATE)
            block(l, h - .103, 1.17, width + .016, .042, OXIDE if h < 6 else REVEAL)
            # The inner end of the highest strap is covered by the truss joint.
            for u in ((0, .39) if h > 15 else (-.39, 0, .39)):
                bolt(l + side * width * u, h, 1.156)

        # A transversely mounted roller carries two 204 mm ropes at
        # (station, crown +/- .13, 19.60). The cheek plates clear both.
        block(crown, 19.095, 1.27, 1.04, .24, REVEAL)
        b.rod((station, crown - .36, 19.138), (station, crown + .36, 19.138),
              .36, '706e62', sides=12)
        block(crown, 19.45, .79, .038, .68, REVEAL)
        for edge in (-1, 1):
            l = crown + edge * .373
            block(l, 19.51, 1.18, .231, .76, PLATE)
            block(l, 19.90, 1.23, .247, .077, FLANGE)
            bolt(l, 19.32, 1.18, .063, OXIDE)
            bolt(l, 19.72, 1.18, .054)

    # Four truss panels, with the diagonals meeting high at midspan.
    bottom, top = 15.90, 19.10
    nodes = (-5.91, -2.955, 0, 2.955, 5.91)
    for h in (bottom, top):
        block(0, h, .556, 11.84, .344, FLANGE)
        block(0, h - .18, .724, 11.86, .066, REVEAL)
        block(0, h + .18, .724, 11.86, .066, PLATE)
    for i, l in enumerate(nodes):
        if 0 < i < 4:
            span(l, bottom, l, top, .45, .246, WEB)
        if i < 4:
            start, end = (top, bottom) if i % 2 == 0 else (bottom, top)
            span(l, start, nodes[i + 1], end, .353, .238, PLATE)
        for h in (bottom, top):
            # End connections splice directly into the deeper post cells.
            end_joint = i in (0, 4)
            depth = 1.202 if end_joint else .76
            y = l * .95 if end_joint else l
            block(y, h, depth, .527, .466, FLANGE if end_joint else PLATE)
            for u in (-.152, .152):
                bolt(y + u, h, depth, .047)

    for side in (-1, 1):
        span(side * 5.96, 14.94, side * 4.86, 15.83, .432, .226, FLANGE)
        block(side * 4.96, 15.714, .646, .375, .247, PLATE)
        bolt(side * 4.96, 15.667, .646)
