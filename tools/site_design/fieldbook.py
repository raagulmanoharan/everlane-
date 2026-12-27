"""Offline field guide. Uses the archived game frames, studies and geometry checks."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import io
import subprocess
import json
import sys

base=Path(__file__).resolve().parents[2]/'docs/art-direction/site-design'
metrics=json.loads((base/'measurements.json').read_text())
fonts=Path('/usr/share/fonts/truetype/dejavu')
for name,suffix in [('body','Sans'),('book','Serif'),('caption','Sans-Bold')]:
    pdfmetrics.registerFont(TTFont(name,str(fonts/('DejaVu'+suffix+'.ttf'))))
W,H=408,758
c=canvas.Canvas(sys.argv[1] if len(sys.argv)>1 else str(base/'Elsewhere-Site-Guide.pdf'),
                pagesize=(W,H),invariant=1,pageCompression=1)
c.setTitle('Elsewhere   /   Sites of Mere County')
c.setAuthor('West Reach')
ink,faded,signal,paper='#ebe7dc','#aebbb6','#d7b781','#172122'
n=0


def line(x,y,text,font='body',size=13,tone=ink):
    c.setFillColor(HexColor(tone))
    c.setFont(font,size)
    assert x+pdfmetrics.stringWidth(text,font,size)<W-12,(text,x,y)
    c.drawString(x,H-y,text)


def paragraph(text,y,limit=3,size=13.1):
    words=text.split()
    for i in range(limit):
        chunk=words.pop(0)
        while words and pdfmetrics.stringWidth(chunk+' '+words[0],'body',size)<W-48:
            chunk+=' '+words.pop(0)
        line(24,y+i*18,chunk,'body',size)
        if not words:
            return
    raise ValueError(text)


def page(topic,heading):
    global n
    if n:
        c.showPage()
    n+=1
    c.setFillColor(HexColor(paper))
    c.rect(0,0,W,H,fill=1,stroke=0)
    line(24,30,topic.upper(),'caption',10,signal)
    line(24,68,heading,'book',24)
    c.setStrokeColor(HexColor('#3f4b49'))
    c.setLineWidth(.5)
    c.line(24,40,W-24,40)
    line(24,739,'E L S E W H E R E     /     W E S T   R E A C H','body',9,faded)
    line(359,739,str(n).zfill(2),'caption',10,faded)


def plate(file,y,h,width=W-48):
    source=base/file
    if source.suffix=='.webp':
        # Embed a JPEG stream instead of inflating the WebP into raw pixels.
        src=io.BytesIO(subprocess.check_output(['convert',str(source),'-quality','87','jpeg:-']))
    else:
        src=str(source)
    img=ImageReader(src)
    w0,h0=img.getSize()
    factor=min(width/w0,h/h0)
    w1,h1=w0*factor,h0*factor
    c.drawImage(img,(W-w1)/2,H-y-h1,w1,h1)


def pair(title,a,b):
    page('Desktop game    /    WebGPU',title)
    for j,(file,label,desc) in enumerate([a,b]):
        top=91+318*j
        plate(file,top,203)
        line(24,top+227,label,'caption',13,signal)
        paragraph(desc,top+248)


pair('An outdoor cinema',
     ('../../story/evidence/wr4-approach.jpg','Earlier approach',
      'The empty screen stood over the parking strip. At a distance, the plain rectangular face could pass for a roadside advertisement.'),
     ('desktop/cinema-approach.jpg','Greyhaven Picture Field',
      'A projection hut rises above the benches on the right. Follow the diagonal bay markings. The timber gate is for pedestrians.'))
pair('From the parking bay',
     ('desktop/cinema-sign.jpg','Last showing',
      'A deep red header sits above the film title. A narrow weather lip casts a shadow over the lettering. The screen stays blank.'),
     ('desktop/booth.jpg','Behind the last row',
      'The stepped foundations follow the slope. A wider cross aisle leads from the stair foot to the benches. Both projection ports are dark.'))
pair('The house on the return',
     ('../../story/evidence/wr2-cottage.jpg','Earlier cottage',
      'An earlier game capture with a similar viewpoint. The doorway was hard to distinguish from the windows behind the roadside wall.'),
     ('desktop/cottage.jpg','A small shelter from the rain',
      'A pitched hood, rain pipes and a metal letterbox frame the familiar door. All the fittings leave with the house when the story needs the plot empty.'))
pair('Into the hills',
     ('desktop/high-pass.jpg','High Pass',
      'The stone bothy sits low in the cut. The anemometer is tall enough to clear the ridge of the roof and register against the trees.'),
     ('desktop/west-reach.jpg','West Reach Tunnel',
      'Grilles shade the stopped fans. Ducts turn down from the intake, and a ladder gives access from the bank.'))
page('Desktop game    /    WebGPU','A working harbour')
plate('desktop/keeper_pier.jpg',91,203)
line(24,323,'Mere Lantern Wharf','caption',14,signal)
paragraph('A cable descends from the lattice jib. The empty hook hangs above the quiet quay. The lamp in the lighthouse still draws the eye across the water.',348,4)
line(24,470,'What these views show','caption',14,signal)
paragraph('The first five pages use game frames. The new views come from desktop Chromium at 1024 × 576 with WebGPU running in software. The camera was placed for inspection. Performance on a physical GPU remains unmeasured.',496,6)
paragraph('A measured plan of Greyhaven follows. The design studies are marked ImageGen. The final plates isolate each addition under plain light, without the weather and most of the surroundings.',624,5)

# Top view in the local frame of FIELD in v6-route.js. X increases back
# along the approach, Z towards the road. The parking apron is schematic.
page('Measured plan    /    Greyhaven','The projection line')
paragraph('The projectionist looked over six empty rows. The box sits on the high side of the field. The screen faces the bank, with the steelwork hidden behind it.',100,4)
def site_plan():
    c.saveState()
    c.translate(83,H-419)
    c.scale(9.45,-9.45)
    def bar(x,z,w,d,tone):
        c.setFillColor(HexColor(tone))
        c.rect(x-w/2,z-d/2,w,d,stroke=0,fill=1)
    green='#304438'
    bar(12.65,-10.9,37.4,21.8,'#263932')
    bar(12.65,2.47,37.4,4.94,'#313b3b')
    bar(19.8,-3.5,1.5,6.6,green)
    bar(18.5,-6.25,4,1.15,green)
    bar(17.18,-12.2,1.5,12,green)
    bar(12.5,-12.4,9,1.2,green)
    for lo,hi in [(-4.8,18.24),(21.36,30.5)]:
        bar((lo+hi)/2,-.42,hi-lo,.13,faded)
    bar(19.8,-.42,2.76,.33,signal)
    for side in [-1,1]:
        for row in range(6):
            bar(7.6+row*1.58,-12.4+side*3.28,.43,4.82,ink)
        bar(-1.91,-12.4+side*7.92,3.68,.21,faded)
    bar(0,-12.4,.42,15.6,signal)
    bar(23,-12.4,3,5.6,signal)
    bar(21,-12.4,.86,5.83,faded)
    for step in range(14):
        bar(23-.962-.26*step,-12.4+3.428,.17,1,faded)
    c.saveState()
    c.translate(4.8,-1.85)
    c.rotate(-1.18*180/3.14159)
    bar(0,0,5.4,.29,signal)
    c.restoreState()
    c.setLineWidth(.09)
    c.setStrokeColor(HexColor(signal))
    c.setDash(.33,.27)
    c.line(0,-12.4,20.5,-12.4)
    c.restoreState()
site_plan()
line(39,193,'15.6 m screen','caption',11,signal)
line(251,193,'Projection booth','caption',11,signal)
line(45,450,'Film board','caption',11,signal)
line(232,450,'Walking gate','caption',11,signal)
c.setStrokeColor(HexColor(faded))
c.setLineWidth(1.5)
c.line(28,H-494,75.25,H-494)
line(83,498,'5 m','body',11,faded)
line(160,498,'Road edge shown schematically','body',11,faded)
line(24,550,'A quiet way in','caption',14,signal)
paragraph('The two blocks of timber benches leave a central aisle. Behind the last row an open strip leads around the foot of the stair to the old gate. Drivers pull into the marked bay on the road side of the wall.',578,6)

page('Design review    /    Greyhaven','Finding the entrance')
plate('marquee.webp',91,203)
line(24,318,'ImageGen study    /    Film board','caption',13,signal)
paragraph('One reader thought the outdoor screen was an advertisement. This study tested the red header and the small break in the stone wall.',339,3)
plate('desktop/cinema-gate.jpg',409,203)
line(24,636,'Desktop game    /    Pedestrian gate','caption',13,signal)
paragraph('A second reader found the cinema and the bay but missed the entrance. We raised the gate and fitted timber slats between the stone posts.',657,3)
studies=[
    ('works','Working structures','Follow the load. A crane needs a drum, a cable route and an unobstructed landing area. The same idea gives the gauge house its twin lifting wheels.'),
    ('community','Public places','A glazed ridge admits light above the winter garden. The bathing pavilion and empty clock canopy recall the places where people used to wait.'),
    ('roads','Roadside silhouettes','Read the building in a few seconds. A drying tower, a projecting clock and an exposed red daymark make three very different ways to recognise a road.'),
    ('reach','The remembered road','The projection room and the small red house share roof details. Farther on, the buildings trade wood for dark louvres and exposed metal.')]
for key,title,desc in studies:
    page('ImageGen    /    Design reference',title)
    plate(key+'.webp',96,475)
    line(24,600,'Intent for the Blender build','caption',13,signal)
    paragraph(desc,627,5)

sets=[
 ('keeper_pier','Mere Lantern Wharf','Lattice jib and capstan cover'),
 ('north_observatory','North Meridian Observatory','Glazed instrument hall and loading hood'),
 ('last_mile_overlook','Last Mile Survey Terrace','Paired graduated sights'),
 ('reservoir_steps','Stillwater Gauge House','A winding head over the intake'),
 ('relay_garden','Hollow Relay Station','Horn antennas and signal feeds'),
 ('echo_underpass','Return Crossing','Control room above the toll islands'),
 ('blue_hour_lido','Blue Hour Baths','Wind shelters above the promenade'),
 ('departure_court','Mere Departure Court','Double-sided clock and hangers'),
 ('hollow_grove','Old-Growth Grove','Lean-to on the quiet spur'),
 ('orchard_screen','Orchard Picture Field','Stepped fins and the rear gallery'),
 ('sad_hill','Sad Hill Cemetery','The gate leaves fold back against the wall'),
 ('winter_conservatory','Morrow Winter Garden','Ridge vents and copper gutters'),
 ('high-pass','High Pass','Stone refuge and weather mast'),
 ('west-reach','West Reach Tunnel','Recessed extraction fans'),
 ('dunwich','Dunwich','Market clock and curved canopy'),
 ('sound','The Narrows','Open navigation mark'),
 ('crescent','Crescent Water','Octagonal lookout and copper roof'),
 ('crosstown','Crosstown Hill','Fire station and hose tower'),
 ('cinema','Greyhaven Picture Field','Projection room and the rear of the screen'),
 ('house','Red house','Porch truss and chimney pots'),
 ('photograph','Parish notice case','Folded zinc, hinges and lock'),
 ('recruitment','Research stop','Seamed cap and timber windbreak'),
 ('tourism','Headland board','A rolled edge around the original print'),
 ('fenwick','Fenwick board','Maintenance ladder and service ledge'),
 ('meridian','North Meridian annex','Intake, rooftop aerials and service boxes')]
assert set(metrics)=={s[0] for s in sets}
for j,(key,title,detail) in enumerate(sets):
    if not j%2:
        page('Geometry check    /    Studio lighting','Site details')
    y=92+j%2*316
    plate('models/'+key+'.jpg',y,225)
    line(24,y+248,title,'caption',14,signal)
    line(24,y+269,detail,'body',12.8)
    row=metrics[key]
    line(24,y+290,f"{row['triangles']:,} triangles    /    {row['bytes']/1000:.1f} kB compressed",'body',11,faded)
line(24,460,'What goes into the game','book',21)
paragraph('Each streamed addition uses a single mesh. The 25 files together take 1.32 MB in transit. The materials borrow existing stone and metal scans. Sky, lighting, road layout and handling stay in the game.',495,6)
paragraph('The driving check covered the six roadside sites in both directions. A full visual pass through every destination, in motion and across the weather cycle, remains open.',618,5)
c.save()
