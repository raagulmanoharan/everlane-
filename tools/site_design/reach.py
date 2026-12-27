"""The seven sets that share transforms and life cycles with story scenes."""
from math import pi, atan2
from random import Random

from kit import box, beam, cyl, group, rod, path, panel, ring

tin=dict(metal=.55,rough=.51)
paint=dict(metal=.21,rough=.64)
iron=0x464943
zinc=0x838980
salt=0xb8b6a4
rust=0x71483a
slate=0x464b4a
pine=0x625846
tar=0x292d29
void=0x131c1d


def _ladder(x,z,y0,y1):
    for k in [-1,1]:
        u=x+k*.287
        path([(u,y0,z),(u,y1+.72,z),(u,y1+.92,z-.21),(u,y1+.92,z-.44)],.032,iron,**tin)
        for y in [y0+.23,y1-.3,(y0+y1)/2]:
            box(u,y,z-.22,.056,.079,.44,rust,**paint)
    n=round((y1-y0)/.295)
    for i in range(n):
        rod((x-.27,y0+(y1-y0)*(i+1)/n,z),(x+.27,y0+(y1-y0)*(i+1)/n,z),.023,zinc,6,**tin)


def _booth():
    rng=Random(740)
    # Offset foundations disappear into the measured bank. The low landing
    # sits under the entrance, level with the top of the concrete footings.
    for x in [-2.58,0,2.58]:
        for z in [-1.31,1.32,2.26]:
            # A longer toe reaches through the new slope off the
            # projection axis, including the exposed stair corner.
            base=-2.06+.04*z
            box(x,(base+1)/2,z,.375,1-base,.38,0x79766a,bevel=.034)
            box(x,base-.1,z,.55,.48,.58,0x514f44)
            box(x,.91,z,.47,.13,.47,0x64635e)
    for x in [-2.58,0,2.58]:
        box(x,1.01,.5,.24,.22,4.08,iron)
    for z in [-1.49,1.55,2.52]:
        box(0,1.045,z,5.91,.23,.15,0x675c4f)
    beam((-2.63,-.8,2.26),(.03,.94,2.26),.13,.14,pine)
    beam((.02,.94,2.26),(2.59,-1.14,2.26),.13,.14,pine)
    for i in range(6):
        box(0,1.16,1.565+i*.165,5.88,.066,.159,0x776b57)
    # Recessed paired ports, individual lapped boards and corner trim.
    box(0,2.45,0,5.6,2.65,2.98,tar)
    box(0,3.85,0,5.6,.25,1.55,tar)
    for i in range(16):
        y=1.235+i*.166
        for side in [-1,1]:
            for left,right in ([(-2.81,-1.43),(-.68,.68),(1.43,2.81)] if side==1 and 7<=i<=10 else [(-2.81,2.81)]):
                box((left+right)*.5,y,side*1.518,right-left,.159,.085,rng.choice([0x998d7b,0x948a7b,0x8c8171,0x9a9082]))
            box(2.83*side,y,0,.08,.162,3.02,rng.choice([0x665e51,0x756a59,0x695f54]))
            if i==0:
                box(2.835*side,2.48,1.535,.105,2.73,.14,0xb5ac94)
    for x in [-1.055,1.055]:
        box(x,2.643,1.498,.738,.64,.01,void,rough=.32)
        for s in [-1,1]:
            box(x+s*.414,2.65,1.61,.085,.76,.15,0x777263)
            box(x,2.646+s*.362,1.62,.92,.083,.19,0x857969)
            box(x+s*.299,2.57,1.72,.05,.61,.055,iron,**paint)
        box(x,2.263,1.704,.99,.07,.37,zinc,**tin)
        box(x,3.075,1.66,.92,.06,.35,iron,**paint)
    # The feed for the old work lamp follows the outer jamb. No emission.
    path([(2.26,1.28,1.612),(2.26,3.42,1.612),(2.87,3.517,1.612)],.022,iron,**tin)
    box(2.26,2.911,1.705,.224,.306,.163,iron,bevel=.023,**paint)
    cyl(2.26,2.918,1.809,.11,.269,0xb8ae94,10,rough=.43)
    cyl(2.26,3.061,1.803,.186,.092,slate,10,.119,**tin)
    for i in range(4):
        ring(2.26,2.786+i*.079,1.809,.123,.012,iron,12,**tin)
    box(2.266,1.552,1.628,.293,.364,.126,0x606558,bevel=.012,**paint)
    for i in range(7):
        box(-2.19,2.856+i*.064,1.592,.428,.041,.097,iron,**paint)
    # External stair leading to the locked plank door.
    box(2.763,2.208,.14,.33,2.12,1.07,tar)
    for i in range(6):
        box(2.94,2.202,-.233+.15*i,.084,1.98,.144,0x50594b)
    for s in [-1,1]:
        box(3,2.23,.14+s*.51,.113,2.14,.099,0x978c75)
        box(3,2.23+s*.72,-.145,.04,.092,.36,iron,**tin)
    box(3,3.317,.14,.16,.112,1.12,0xafaa96)
    box(3.01,2.06,.464,.13,.19,.055,zinc,**tin)
    box(3.362,1.077,.14,1.173,.16,1.46,iron,**paint)
    for x in [2.995,3.858]:
        beam((x,1.144,.8),(x,-1.88,4.52),.116,.165,iron,**paint)
        # Terminate the handrail over the last newel instead of a free
        # stub in front of it. Return the exposed end into the post.
        beam((x,2.166,.82),(x,-.59,4.2),.06,.055,zinc,**tin)
        path([(x,-.59,4.2),(x,-.59,4.38),(x,-.64,4.43),
              (x,-.8,4.43),(x,-.85,4.38),(x,-.85,4.2)],.03,zinc,**tin)
        box(x,-1.798,4.201,.19,.096,.234,0x786956,**paint)
        box(x,1.658,-.49,.063,1.085,.06,iron,**paint)
        for j in [0,7,13]:
            box(x,1.585-.212*j,.82+.26*j,.058,1.14,.058,iron,**paint)
        box(x,-.655,-.381,.131,3.51,.131,iron)
        box(x,-1.592,-.381,.33,.969,.34,0x6a6a5e)
        box(x,-1.091,-.381,.28,.064,.292,0x655549)
        for j in [0,7,13]:
            box(x,2.166-.212*j,.82+.26*j,.086,.065,.086,0xaaa390,**tin)
    for j in range(14):
        box(3.428,1.026-j*.211,.962+.26*j,1,.079,.262,0x715f4c if j%4 else 0x54473a)
    for i in range(5):
        box(-2.811+1.407*i,1.7,2.479,.06,1.07,.06,iron,**paint)
    for y in [1.68,2.187]:
        box(0,y,2.479,5.76,.051,.052,zinc,**tin)
        box(3.408,y,-.49,.95,.056,.062,zinc,**tin)
        box(3.858,y,.165,.057,.056,1.333,zinc,**tin)
        box(-2.81,y,2,.06,.055,1.02,iron,**paint)
    box(-2.81,1.686,1.61,.07,1.04,.07,iron)
    # Shallow gable, standing seams, drip edges and outfall.
    for s in [-1,1]:
        panel([(2.81*s,3.67,-1.52),(2.81*s,3.67,1.52),(2.81*s,4.217,0)],pine,thickness=.113)
        panel([(-3.17,4.23,0),(-3.17,3.748,1.92*s),(3.17,3.748,1.92*s),(3.17,4.23,0)],slate,thickness=.098,**paint)
        for j in range(17):
            x=(j-8)*.389
            beam((x,4.286,0),(x,3.802,1.92*s),.033,.038,zinc if j%5 else iron,**tin)
        box(0,3.691,s*1.899,6.377,.154,.113,0x857e6e)
        for x in [-3.149,3.149]:
            beam((x,4.241,0),(x,3.738,1.978*s),.102,.15,0xafa894)
    box(0,4.278,0,6.478,.102,.144,zinc,bevel=.019,**tin)
    path([(-2.62,3.71,1.894),(-2.62,3.4,1.67),(-2.62,.55,1.67),(-2.62,.34,1.96)],.062,iron,**paint)


def cinema():
    # Keep the channels slightly proud of the two-post county letterboard.
    with group(4.8,0,-1.85,1.18):
        for x in [-2.695,2.695]:
            box(x,0,.061,.082,3.011,.143,iron,bevel=.015,**paint)
            for y in [-1.391,-.696,0,.691,1.369]:
                rod((x,y,.112),(x,y,.156),.025,0x90745c,7,**tin)
        for y in [-1.462,-.687,.043,1.471]:
            box(0,y,.072,5.473,.045,.149,0x756d5e,bevel=.009,**tin)
        box(0,1.571,.045,5.626,.054,.347,0x62564a,bevel=.019,**tin)
    # East end of the cross-aisle. The two ports still point at the
    # middle of the screen, leaving an unobstructed view from the cars.
    with group(24,1.43,-28.4,-atan2(24,16)):
        _booth()
    # The outer screen frame is exposed on the reverse approach. A light
    # steel gallery runs along its back, just under the top chord.
    with group(0,0,-12.4,pi/2):
        box(0,7.992,0,16.861,.132,.18,iron,**paint)
        for s in [-1,1]:
            x=s*8.32
            box(x,3.718,-.181,.11,8.71,.145,iron,**paint)
            for i in range(11):
                a,b=(x,7.92*s) if i%2 else (7.92*s,x)
                beam((a,-.56+.766*i,-.175),(b,.206+.766*i,-.175),.063,.064,zinc,**paint)
            box(x,8.286,0,.13,.59,.124,iron)
            box(x,8.612,.06,.937,.318,.393,slate,bevel=.056,**paint)
            box(x,8.586,.261,.755,.191,.031,0x292f2c,**paint)
        for j in range(16):
            u=-7.92+j*.99
            beam((u,7.94,-.347),(u+.5,8.318,-.347),.05,.055,zinc,**tin)
            beam((u+.5,8.318,-.347),(u+.99,7.94,-.347),.05,.055,iron,**paint)
        box(0,8.337,-.35,15.93,.069,.083,slate,**paint)
        box(0,6.38,-.774,15.367,.082,.873,iron,**paint)
        for i in range(9):
            x=(i-4)*1.898
            box(x,6.908,-1.136,.048,1.123,.05,slate,**paint)
            beam((x,5.46,-.158),(x,6.339,-1.158),.074,.084,iron,**paint)
        for y in [6.558,6.972,7.418]:
            box(0,y,-1.136,15.324,.063,.064,zinc,**tin)
        with group(-6.775,0,-1.562,pi):
            _ladder(0,0,-2.38,6.413)


def house():
    # The original ridge has a brick chimney. Sleeve the existing two
    # square stubs with salt-glazed flues and a dark lead apron.
    for x in [2.962,3.362]:
        cyl(x,8.49,-.77,.192,.57,0x894f35,14,.156)
        for y in [8.354,8.708]:
            cyl(x,y,-.77,.189,.063,0x995f45,14)
        cyl(x,8.787,-.77,.133,.026,tar,14)
    box(3.162,7.958,-.77,.95,.105,.858,0x5e4942)
    for z,y in [(-1.178,6.246),(-.391,6.843)]:
        box(3.162,y,z,.958,.252,.112,0x585b5b,**tin)
    for s in [-1,1]:
        box(0,4.019,s*3.826,11.042,.131,.132,iron,**paint)
        for x in [-5.469,5.469]:
            beam((x,6.937,0),(x,4.013,s*3.865),.138,.219,0xb2ac96)
        for i in range(13):
            box((i-6)*.89,4.017,s*3.848,.049,.159,.157,0x7c7564,**tin)
        u=s*4.82
        for y in [.66,1.94,3.62]:
            box(u,y,3.751,.226,.089,.171,zinc,**tin)
        path([(u,4.044,3.845),(u,3.708,3.756),(u,.452,3.756),(u,.31,3.924)],.081,iron,**paint)
        # Painted timber hood, with a ventilated truss over the path.
        panel([(0,3.979,3.554),(s*1.34,2.868,3.554),(s*1.34,2.868,5.102),(0,3.979,5.102)],slate,thickness=.135)
        for z in [4.99,3.89]:
            beam((0,3.939,z),(s*1.278,2.821,z),.14,.15,salt)
        beam((s*1.031,2.174,3.629),(s*1.032,2.914,4.977),.127,.139,0x999480)
        box(s*1.027,2.966,4.317,.161,.14,1.502,0xada68f)
        box(s*1.029,2.597,3.733,.169,.969,.168,0xaba891)
        for j in range(6):
            x=s*(.123+j*.219)
            beam((x,4.058-abs(x)*.83,3.58),(x,4.058-abs(x)*.83,5.112),.04,.052,0x585b53)
        for j in range(20):
            # Exposed end-grain along both gables.
            box(s*5.128,.464+j*.188,0,.086,.18,6.891,0x803425 if j%3 else 0x742e27)
    box(0,3.059,4.995,2.314,.126,.12,salt)
    box(0,3.46,4.992,.132,.908,.152,0xaba791)
    box(0,4.043,4.289,.185,.104,1.728,zinc,bevel=.03,**tin)
    box(-1.268,1.666,3.68,.343,.471,.229,0x424c40,bevel=.035,**paint)
    box(-1.268,1.777,3.802,.265,.049,.039,tar)
    box(-1.268,1.916,3.715,.417,.042,.335,zinc,**tin)



def photograph():
    for s in [-1,1]:
        panel([(-1.411,.923,-.134),(-1.411,.766,-.134+s*.441),
               (1.411,.766,-.134+s*.441),(1.411,.923,-.134)],slate,thickness=.04,**tin)
        x=1.255*s
        box(x,0,-.063,.094,1.49,.296,pine,bevel=.008)
        box(x,0,.093,.07,1.395,.038,0x918269)
        box(s*1.217,0,.039,.026,1.343,.039,iron,**paint)
        panel([(x,.925,-.134),(x,.73,.283),(x,.73,-.528)],pine,thickness=.099)
        box(0,s*.711,.048,2.473,.078,.109,0x786854,bevel=.008)
        for u in [-.82,-.39,.39,.82]:
            box(u,-.711,.108,.093,.022,.012,tar)
        for y in [.58,-.58,0]:
            rod((x,y,.1),(x,y,.126),.014,zinc,7,**tin)
    for j in range(6):
        box((j-2.5)*.431,0,-.259,.428,1.48,.054,0x615443 if j%3 else pine)
    for y in [-.475,.465]:
        box(-1.248,y,.123,.102,.169,.02,0x7a653d,**tin)
        cyl(-1.302,y,.12,.022,.187,0x9c8558,8,**tin)
        for s in [-1,1]:
            rod((-1.245,y+s*.058,.124),(-1.245,y+s*.058,.14),.011,tar,6)
    box(1.252,.02,.12,.076,.17,.031,iron,bevel=.012,**tin)
    rod((1.25,.032,.132),(1.25,.032,.159),.031,0x9c8558,10,**tin)
    box(1.25,.033,.16,.009,.04,.006,tar)
    box(0,.928,-.134,2.856,.035,.081,zinc,**tin)


def recruitment():
    for s in [-1,1]:
        x=1.617*s
        box(x,-.265,.6,.064,.091,1.38,0x605f4d)
        beam((x,.327,-.078),(x,.824,.55),.06,.079,iron,**paint)
        beam((x,.461,1.219),(x,.862,.907),.067,.078,pine)
        for i in range(8 if s<0 else 3):
            u=x+s*.071
            z=i*.162+.002
            box(u,-.284,z,.071,2.38,.119,0x5a5749 if i%4 else 0x766956,yaw=.22)
            for y in [-1.26,.673]:
                rod((u,y,z),(u+s*.067,y,z),.017,0x857967,6,**tin)
        box(1.78*s,.975,.59,.111,.149,1.81,0x898576,**paint)
        box(0,.97,.606+.864*s,3.638,.162,.071,0x72736c,**paint)
        box(0,-.932,.4+s*.121,2.738,.063,.23,0x685948)
        beam((s*1.174,-1.06,.319),(s*1.174,-.577,.173),.064,.073,iron)
        box(s*1.628,-1.409,.576,.178,.193,1.46,0x767366)
        box(s*1.317,-.621,.136,.081,1.273,.11,0x424a3d)
    for y in [-.82,-.684]:
        box(0,y,.241,2.76,.12,.063,0x786456 if y<-.75 else 0x645846)
    for j in range(10):
        x=(j-4.5)*.364
        box(x,.986,.581,.364,.067,1.757,slate,**paint)
        box(x-.181,1.029,.58,.024,.045,1.771,zinc,**tin)
    path([(-1.583,.967,-.248),(-1.583,-1.301,-.248),(-1.615,-1.39,-.382)],.047,iron)
    box(0,.659,.047,2.071,.064,.178,slate,**paint)
    box(0,.615,.077,2.013,.03,.117,0xaaa788)


def meridian():
    # Set intake above the coping and well behind the sign.
    with group(3.561,0,-3.12):
        for s in [-1,1]:
            box(0,1.082,s*1.047,4.464,.639,.277,0x7b7869)
            for x in [-1.979,0,1.979]:
                box(x,2.167,s*1.334,.122,1.824,.126,zinc,**tin)
            for j in range(9):
                y=1.42+j*.161
                box(0,y,s*1.318,4.24,.089,.197,0x878679 if j%3 else 0x6e756e,**paint)
                box(2.045*s,y,0,.173,.083,2.617,zinc,**tin)
        box(0,2.164,0,3.999,1.702,2.441,0x252c2a)
        box(0,2.988,0,4.474,.14,2.873,slate,bevel=.033,**paint)
        box(0,1.293,0,4.458,.147,2.799,0x4c4d44,**paint)
        path([(-2,1.731,0),(-2.84,1.731,0),(-2.84,1.128,0),(-4.15,1.128,0)],.276,0x777c75,10,**tin)
    for x,z in [(-.47,-4.5),(-1.785,-4.5),(-5.76,-4.434)]:
        box(x,1.112,z,.869,.593,.869,0x585953)
        cyl(x,1.864,z,.246,.932,0x878379,**tin)
        cyl(x,2.201,z,.36,.171,iron,**paint)
        cyl(x,2.386,z,.394,.207,zinc,12,.158,**tin)
        for y in [1.49,1.925]:
            ring(x,y,z,.248,.024,0x4a4f48,**paint)
    for x,h in [(-6.614,5.31),(-4.597,4.361)]:
        box(x,1.142,-1.056,.657,.624,.605,0x777567)
        cyl(x,(1.22+h)/2,-1.056,.047,h-1.22,iron,8,.024,**tin)
        for z in [-.76,-1.334]:
            rod((x,2.636,-1.056),(x,1.219,z),.026,zinc,6,**tin)
        for y in [h-.43,h-.28]:
            rod((x-.66,y,-1.056),(x+.66,y,-1.056),.022,zinc,6,**tin)
        for n in range(5):
            u=x+(n-2)*.29
            rod((u,h-.747,-1.056),(u,h+.011,-1.056),.02,iron,6,**tin)
        path([(x,3.166,-1.056),(x+.218,1.24,-1.056),(x+.218,1.135,-.24),
              (x+.218,-1.653,-.24)],.034,tar,6)
    for s in [-1,1]:
        x=s*6.63
        box(x,-1.864,-.151,.921,1.32,.351,0x595e55,bevel=.047,**paint)
        box(x,-1.876,.028,.795,1.239,.044,0x71766b,**paint)
        for j in range(5):
            box(x,-2.354+.067*j,.064,.673,.033,.064,iron,**tin)
        box(x,-1.96,.071,.146,.139,.09,0x434439)
        for i in [-.252,.252]:
            path([(x+i,-2.431,-.111),(x+i,-3.152,-.111),(x+i,-3.19,-.48)],.043,slate)
        for i in range(4):
            u=x+(i-1.5)*.183
            cyl(u,-1.108,-.124,.046,.255,0x867466,8,**paint)
            ring(u,-1.091,-.124,.058,.016,salt,12)
    for z in [-6.767,-.263]:
        box(0,.955,z,15.6,.209,.205,0x939183)
        box(0,1.073,z,15.702,.067,.294,zinc,**tin)


def _hoarding(w,s):
    # Channel flanges protect the old print from the wind. Keep the lowest
    # 1.3 m of the ladder out of reach, on the uphill back of each sign.
    h=w*352/768
    edge=h*.5
    for y in [-edge-.095,edge+.13]:
        box(0,y,-.149,w+.291,.039,.419,0x706958 if y<0 else zinc,**tin)
    for k in [-1,1]:
        box(k*(w/2+.089),0,-.094,.091,h+.355,.245,iron,**paint)
        box(k*(w/2+.098),0,.051,.057,h+.124,.051,0x988970,**paint)
        box(k*w*.34,-.697,-.538,.137,h+.871,.211,0x47473e)
    box(0,-edge-.278,-.911,w+.115,.1,.883,0x615548)
    for j in range(6):
        x=(j-2.5)*w/5.3
        box(x,0,-.396,.069,h,.194,iron,**paint)
        beam((x,-edge+.59,-.519),(x,-edge-.27,-1.329),.101,.082,iron,**paint)
        box(x,-edge+.202,-1.28,.051,1.034,.052,zinc,**tin)
        beam((x,-edge,-.506),(x-w/6 if j>0 else x+w/6,edge,-.506),.069,.052,0x6b5a49)
    for y in [-edge+.287,-edge+.701]:
        box(0,y,-1.29,w+.117,.043,.044,iron,**paint)
    with group(s*w*.403,0,-.856,pi):
        _ladder(0,0,-edge-.171,edge+.13)
        for y in [edge-.54,edge-.068]:
            ring(0,y,.178,.43,.021,iron,16,**paint)
        for x in [-.409,0,.409]:
            box(x,edge-.323,.586 if x==0 else .303,.031,.521,.031,zinc,**tin)


def tourism():
    _hoarding(8.4,1)


def fenwick():
    _hoarding(7.1,-1)
