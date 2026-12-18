"""35 mm reflex, soft leather case, straps and two Blender prop actions.

Author in millimetres in the same Y-up, -Z-forward frame as the sedan.
No animations on the exported skeleton compete with the door and hand solver.
"""
from math import pi, cos, sin
import bpy
from mathutils import Matrix
from wardrobe import tint, tinted, pigment


class Model:
    def __init__(self):
        self.v=[]
        self.f=[]
        self.c=[]
        self.slots=[]

    def vertex(self,p,color):
        x,y,z=p
        self.v.append((x*.001,-z*.001,y*.001))
        self.c.append(color)
        return len(self.c)-1

    def face(self,points,material=0):
        self.f.append(points)
        self.slots.append(material)

    def connect(self,a,b,material=0):
        for i in range(len(a)):
            self.face([a[i-1],a[i],b[i],b[i-1]],material)

    def case(self,center,dimensions,bevel,color,mat=0,top=1):
        # Four loops around a rounded box with gently polished edges.
        cx,cy,cz=center
        x,y,z=[a/2 for a in dimensions]
        r=min(bevel,x*.83,y*.83,z*.83)
        rows=[]
        for dy,e,s in [(-y,1,.68),(-y+r,0,.82),(y-r,0,1),(y,1,1.16)]:
            row=[]
            for i in range(4):
                for j in range(3):
                    a=-pi/2*(i+j/2)
                    u=1 if i in (0,3) else -1
                    w=1 if i in (2,3) else -1
                    xx=(x-r)*u+cos(a)*r*(1-e*.80)
                    zz=(z-r)*w+sin(a)*r*(1-e*.80)
                    row.append(self.vertex((cx+xx*(1 if dy<0 else top),cy+dy,cz+zz),tint(color,s)))
            if rows:self.connect(rows[-1],row,mat)
            rows.append(row)
        self.face(rows[0][::-1],mat)
        self.face(rows[-1],mat)

    def lathe(self,center,profile,color,axis='z',steps=24,mat=0,ribs=0):
        cx,cy,cz=center
        rows=[]
        for offset,radius,value in profile:
            row=[]
            for i in range(steps):
                a=2*pi*i/steps
                r=radius*(1-ribs*(i%2))
                x,z=cos(a)*r,sin(a)*r
                p=(cx+x,cy+offset,cz-z) if axis=='y' else (cx+x,cy-z,cz-offset)
                row.append(self.vertex(p,tint(color,value*(1-min(.41,6*ribs)*(i%2)))))
            if rows:self.connect(rows[-1],row,mat)
            rows.append(row)
        self.face(rows[0][::-1],mat)
        self.face(rows[-1],mat)

    def build(self,name,mats):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.f)
        pigment(mesh,self.c)
        for mat in mats:
            mesh.materials.append(mat)
        for f,idx in zip(mesh.polygons,self.slots):
            f.material_index=idx
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def camera():
    b=Model()
    black=(.019,.019,.021)
    silver=(.435,.461,.477)
    nickel=(.219,.232,.240)
    dark=(.005,.006,.008)
    # Leatherette shell, bottom plate and top casting.
    b.case((0,0,0),(139,69,41),5.4,black)
    b.case((0,-35,0),(140,6,42),2.1,nickel,1)
    b.case((0,31,0),(141,14,42),3.7,silver,1)
    b.case((0,43,-1),(57,28,42),2.7,silver,1,.54)
    b.case((0,57,1),(19,2,18),.9,dark)
    for i in (-1,1):
        b.case((i*9.5,58,1),(2.6,3,17),.7,nickel,1)
        b.case((i*39,27,22),(8,5,5),1.5,nickel,1)
        b.case((i*40,1,21),(49,45,2),.8,black)
    b.case((0,43,21),(25,16,9),1.3,dark)
    b.case((0,43,26),(15,9,2),.9,(.043,.058,.053),1)
    b.case((0,-2,-21),(64,58,9),2,black)
    b.lathe((0,-3,0),[(24,33,.71),(26,34,1.33),(29,34,.81),(31,32,1.08)],silver,mat=1)
    b.lathe((0,-3,0),[(31,31,.41),(36,29,.70),(37,31,1),(47,31,.84),(49,30,.51)],black)
    b.lathe((0,-3,0),[(49,29,.71),(51,31,1.27),(66,31,1.13),(68,30,.85)],black,steps=64,ribs=.041)
    b.lathe((0,-3,0),[(68,28,.81),(77,29,.77),(78,30,1.24),(81,30,.78),(81,26,.60),(76,24,.34)],black,steps=32)
    b.lathe((0,-3,0),[(76,23,.75),(78,19,.54),(79,12,.36),(79.5,7,.25)],(.027,.071,.084),steps=24,mat=1)
    b.lathe((0,-3,0),[(79.3,8,.58),(79.85,7,.23)],dark,mat=1)
    for x in (-48,36):
        b.lathe((x,38,0),[(0,12,.68),(2,14,.91),(6,14,.73),(7,12,1.24)],nickel,'y',32,1,.035)
        b.lathe((x,45,0),[(0,11,1),(1.8,10,1.2)],black,'y',20)
    b.lathe((58,37,-8),[(0,7,.54),(3,7,1.15),(5,5,.9)],silver,'y',16,1)
    b.case((49,41,14),(28,3,6),1.2,nickel,1)
    b.case((62,41,15),(14,4,8),1.4,black)
    b.case((-48,48,0),(19,3,4),1,nickel,1)
    for j in range(11):
        a=.13+j*.43
        b.case((36+8*cos(a),47,8*sin(a)),(1.2,.6,1.5),.18,silver,1)
    return b.build('Reflex',[tinted('Leatherette',.48),tinted('Brushed silver',.31,.68)])


def strap():
    # Bind stations run from the shoulder to the two camera lugs. Runtime
    # bends the same ribbon between the collar bone and the animated prop.
    b=Model()
    for side in (-1,1):
        last=None
        for i in range(15):
            t=i/14
            row=[]
            for dx,shade in [(-8,.57),(-6,1.45),(-4,1),(5,.87),(7,1.26),(8,.54)]:
                row.append(b.vertex((77*side+dx,1443-300*t,-11-173*t**.44),tint((.115,.051,.021),shade)))
            if last:
                for a,c,d,e in zip(last,last[1:],row,row[1:]):
                    b.face((a,c,e,d))
            last=row
    return b.build('Strap',[tinted('Bridle leather',.73)])


def basket():
    # Two bands of oblong wicker, with alternating over/under uprights.
    b=Model()
    willow=(.208,.109,.048)
    def point(i,j,height,over=0):
        a=i*pi/18
        scale=.84+.15*(height+68)/127
        r=scale*(1+.021*cos((i+j)*pi)+over)
        return (81*r*cos(a),height,46*r*sin(a))
    for j in range(11):
        bottom=-68+11*j
        levels=[]
        for y,strength,w in [(0,.42,-.02),(2,1.09,.01),(9,.81,.01),(11,.48,-.04)]:
            row=[b.vertex(point(i,j,bottom+y,w),tint(willow,strength*(.86+.18*sin(i*9)))) for i in range(36)]
            if levels:b.connect(levels[-1],row)
            levels.append(row)
        if j==0:b.face(levels[0])
    for i in range(0,36,2):
        last=None
        for j in range(12):
            row=[b.vertex(point(i+u,j,-65+11*j,.036),tint(willow,f)) for u,f in [(-.24,.72),(.24,.96)]]
            if last:b.face([*last,*row[::-1]])
            last=row
    # Arched handle, tied at both sides just clear of the rim.
    for side in (-1,1):
        b.case((side*73,69,0),(8,39,11),2,willow)
        b.case((side*68,89,0),(18,14,11),2,willow)
    b.case((0,96,0),(136,10,12),2,willow)
    return b.build('Case',[tinted('Willow creel',.75)])


def bag(book=False):
    b=Model()
    hide=(.067,.037,.035) if book else (.145,.064,.028)
    if book:
        # The clothbound register tucked into the open back compartment.
        b.case((0,10,41),(141,155,10),2,(.49,.36,.222))
        for z in (35,47):
            b.case((0,10,z),(146,159,2),.65,(.147,.045,.039))
        b.case((-71,10,41),(6,159,13),2,(.094,.025,.018))
        for y in (69,75):
            b.case((-71,y,41),(7,2,14),.7,(.35,.20,.057))
        b.case((0,43,49),(88,35,1),.38,(.38,.27,.17))
        for y in (38,46):
            b.case((0,y,50),(53,1,1),.25,(.048,.032,.017))
    brass=(.46,.273,.082)
    lining=(.072,.031,.014)
    b.case((0,0,0),(163,137,81),9,hide,top=.937)
    b.case((0,31,-1),(165,78,88),9,tint(hide,.77),top=.946)
    b.case((0,-3,-44),(154,3,3),1,tint(hide,1.8))
    for side in (-1,1):
        x=side*49
        b.case((x,1,-44),(17,88,4),1.9,lining)
        b.case((x,-12,-47),(21,16,3),1.1,brass)
        b.case((x,-12,-49),(15,10,2),.4,lining)
        b.lathe((x,34,-45),[(0,3,1),(2,2.8,1.25)],brass,steps=8)
        b.case((x,69,0),(13,5,21),1.2,brass)
        b.case((x,84,0),(6,30,15),2,lining)
    b.case((0,98,0),(104,7,16),3.3,lining)
    return b.build('Case',[tinted('Waxed saddle leather',.66)])


def action(obj,clip,keys):
    # Blender curves share a clock in seconds with the hand and seat markers.
    obj.rotation_mode='QUATERNION'
    for sec,x,y,z,yaw,pitch,bank in keys:
        obj.location=(x,-z,y)
        obj.rotation_quaternion=(Matrix.Rotation(yaw,3,'Z')@Matrix.Rotation(pitch,3,'X')@
                                 Matrix.Rotation(-bank,3,'Y')).to_quaternion()
        for key in ('location','rotation_quaternion'):
            obj.keyframe_insert(data_path=key,frame=1+round(sec*24))
    obj.animation_data.action.name=clip


def attach(person):
    bpy.context.scene.render.fps=24
    bpy.context.scene.frame_end=144
    # Keep the long silhouette of a case in the wide shot. A silver
    # crown over the lens is enough to read against the dark sweater.
    distant=tinted('Weathered silhouettes')
    if person in ('photographer','fisherman','teacher'):
        proxy=Model()
        proxy.case((0,0,0),(163,137,81),9,(.19,.091,.035),top=.95)
        proxy.case((0,84,0),(99,42,14),5,(.076,.03,.014))
        proxy.build('CaseMedium',[distant])
    if person=='photographer':
        proxy=Model()
        proxy.case((0,0,0),(141,75,42),4,(.078,.079,.081))
        proxy.case((0,35,0),(141,18,41),3,(.47,.48,.49))
        proxy.lathe((0,-3,0),[(15,31,1),(81,29,.66)],(.023,.021,.021),steps=10)
        proxy.build('ReflexMedium',[distant])
        strap()
        action(camera(),'Lower',[
          (0,-1.137,1.143,.481,-.96,-.14,0),
          (2.61,-.995,.904,-.25,.13,-.238,.096),
          (3.01,-.835,.85,-.235,.25,-.261,.196),
          (3.46,-.692,.818,-.219,.231,-.246,.215),
          (3.87,-.497,.792,-.237,.148,-.171,.181),
          (4.61,-.426,.784,-.283,.076,-.137,.086),
          (5.30,-.399,.77,-.286,-.067,-.111,.043),
          (5.95,-.403,.769,-.288,-.077,-.122,.027)])
    if person in ('photographer','fisherman','teacher'):
        action(basket() if person=='fisherman' else bag(person=='teacher'),'Stow',[
          (0,-1.47,.734,.381,-.58,0,.04),
          (1.12,-1.7,.75,.263,-.42,0,.05),
          (1.47,-1.473,.833,-.039,-.25,.097,.066),
          (1.77,-1.318,.852,-.149,-.23,.15,.08),
          (2.09,-1.066,.810,-.251,-.326,.206,.103),
          (2.38,-.928,.842,-.37,-.249,.085,.13),
          (2.72,-.801,.836,-.499,-.13,.045,.06),
          (3.15,-.699,.805,-.626,-.091,.059,.051),
          (3.55,-.659,.689,-.639,-.073,.015,.102),
          (3.96,-.659,.530,-.611,-.042,.116,.081),
          (4.26,-.665,.475,-.590,-.058,.072,.032),
          (5.95,-.665,.475,-.590,-.058,.072,.032)])
    bpy.context.scene.frame_set(1)
