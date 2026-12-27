"""Phone field notes from the real survey and desktop game captures."""
from pathlib import Path
import json
import subprocess
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

root=Path(__file__).resolve().parents[2]
base=root/'docs/art-direction/site-design'
frames=base/'drives'
data=json.loads(subprocess.check_output(['node','tools/site_design/access-survey.mjs'],cwd=root))
for key,font in [('plain','Sans'),('bold','Sans-Bold'),('title','Serif')]:
    pdfmetrics.registerFont(TTFont(key,'/usr/share/fonts/truetype/dejavu/DejaVu'+font+'.ttf'))
W,H=392,706
doc=canvas.Canvas(str(sys.argv[1] if len(sys.argv)>1 else base/'Visitor-Drives.pdf'),
    pagesize=(W,H),pageCompression=1,invariant=1)
doc.setTitle('Elsewhere    /    The roads in')
doc.setAuthor('Mere County    /    West Reach')
ink='#eeede3'
pale='#b2c0b9'
ground='#172425'
gold='#ddba85'
accent='#88b2ae'


def line(x,y,text,font='plain',size=13,tone=ink):
    assert x+pdfmetrics.stringWidth(text,font,size)<W-15,text
    doc.setFillColor(HexColor(tone))
    doc.setFont(font,size)
    doc.drawString(x,H-y,text)


def paragraph(y,text,rows=4):
    words=text.split()
    for i in range(rows):
        run=words.pop(0)
        while words and pdfmetrics.stringWidth(run+' '+words[0],'plain',13.1)<W-42:
            run+=' '+words.pop(0)
        line(21,y+i*18,run,size=13.1)
        if not words:
            return
    raise ValueError(text)


def begin(n,heading,guide):
    if n>1:
        doc.showPage()
    doc.setFillColor(HexColor(ground))
    doc.rect(0,0,W,H,stroke=0,fill=1)
    line(21,32,guide.upper(),'bold',10,gold)
    line(21,70,heading,'title',24)
    line(21,H-19,'E L S E W H E R E    /    W E S T   R E A C H','plain',9,pale)
    line(W-41,H-19,f'{n:02}','bold',10,gold)


def plate(path,top):
    doc.drawImage(str(path),0,H-top-W*9/16,W,W*9/16,preserveAspectRatio=True)


def plan(p):
    points=p['main']+[p['mark']]+[e[k] for e in p['edges'] for k in ('l','r')]
    x,y=zip(*points)
    scale=min(334/(max(x)-min(x)),86/(max(y)-min(y)))
    def xy(q):
        return (W/2+scale*(q[0]-(min(x)+max(x))*.5),H-487-scale*(q[1]-(min(y)+max(y))*.5))
    def trace(points,fill,width=0):
        path=doc.beginPath()
        path.moveTo(*xy(points[0]))
        for q in points[1:]:
            path.lineTo(*xy(q))
        if width:
            doc.setStrokeColor(HexColor(fill))
            doc.setLineWidth(width)
            doc.drawPath(path,stroke=1,fill=0)
        else:
            path.close()
            doc.setFillColor(HexColor(fill))
            doc.drawPath(path,stroke=0,fill=1)
    doc.setLineJoin(1)
    doc.setLineCap(0)
    trace(p['main'],'#637574',p['width']*scale)
    doc.setDash(5,5)
    trace(p['main'],pale,.65)
    doc.setDash()
    edges=p['edges']
    trace([e['l'] for e in edges]+[e['r'] for e in reversed(edges)],accent)
    trace([e['t'] for e in edges if e['stop']],ink,3.0)
    doc.setFillColor(HexColor(gold))
    doc.circle(*xy(p['mark']),3.8,stroke=0,fill=1)
    line(21,567,'●  '+entries[p['id']][1],'plain',11,gold)
    line(213,567,'—   Stopping area','plain',11,ink)
    line(21,598,f"{p['length']:.0f} m",'title',20)
    line(213,598,f"{p['offset']:.1f} m",'title',20)
    line(21,615,'Length along the lane','plain',11,pale)
    line(213,615,'Furthest edge from road','plain',11,pale)


entries={
'greyhaven_field':('Greyhaven Picture Field','Cinema screen','Turn uphill at the Picture Field board. The fork curls over a bank and widens opposite the outdoor screen. The old viewing strip is still open below.','cinema-drive','Follow the lane back down into the lower bay.'),
'sound':('The Narrows','Daymark','The red triangle appears between the two roads. The gravel lane runs below the main road on the water side of the timber frame.','sound-drive','Pause beyond the marker and climb out the far end.'),
'high-pass':('High Pass','Weather station','Follow the inside of the bend uphill. The lane folds back towards the road by the snow fence. The stone bothy stands just beyond the stop.','high-pass-drive','Keep the anemometer in sight as you round the bend.'),
'crescent':('Crescent Water','Shelter','The copper-roofed shelter sits in a shallow recess in the trees. The car can leave the moving lane without crossing the timber steps or the parallel road.','crescent-drive','Either end leads back to the same road.'),
'west-reach':('West Reach','Fan house','The service apron has room for a brief stop by the fan house. Following the tunnel itself also counts as reaching West Reach.','west-reach-drive','The plant yard beyond the wall stays closed.')}
begin(1,'The roads in','Mere County     /     Site notes')
plate(frames/'cinema-bay.jpg',94)
paragraph(350,'At Greyhaven, follow the right fork uphill to watch from the terrace or stay on the coast road to find the old viewing strip pictured above. Both lead back to the same road.')
line(21,446,'READING THESE PLANS','bold',10,gold)
paragraph(476,'The plans use the actual road edges in the game. Each is turned to fit the page. Grey is the main road. Green is the visitor lane. The small dot locates the building or landmark.')
paragraph(574,'The images on these pages are desktop game captures. Some use a high inspection camera so that you can see both ends of the drive.')
for i,p in enumerate(data,2):
    title,_,body,photo,closing=entries[p['id']]
    begin(i,title,'Visitor drives     /     '+('Gravel' if p['gravel'] else 'Asphalt'))
    plate(frames/(photo+'.jpg'),90)
    paragraph(340,body,5)
    plan(p)
    line(21,654,closing,'plain',12,pale)
begin(7,'Return Crossing','Second Bell     /     Booth parking')
plate(frames/'echo_underpass.jpg',90)
paragraph(341,'Pull off before the booths. The three new spaces use the concrete already laid beside the canopy. The centre space lies 40 metres from the through lane.')
paragraph(441,'This is a place to back out slowly. After leaving the space, continue under the canopy and follow the road below the trunk.')
line(21,542,'HOW WE CHECKED','bold',10,gold)
paragraph(571,'The tests steered the Touring sedan from both directions, stopped on wet pavement and rejoined the road. The views here are separate stills. No frame-rate claim is based on these tests.',5)
begin(8,'The upper terrace','Greyhaven     /     Finding a place to stop')
plate(frames/'blocked-court.jpg',88)
paragraph(334,'One reviewer thought the projection booth was a garage. It stood between the car and the screen. Our first test only checked the height of the hill.',3)
plate(frames/'cinema-court.jpg',390)
paragraph(632,'The booth is now set to one side and angled back towards the screen. The first tread sits 15 cm above the bank. The seats still face the same way.',3)
begin(9,'A second chance','Greyhaven     /     Choosing the fork')
plate(frames/'early-fork.jpg',88)
paragraph(334,'The first board was too easy to pass. A second reader thought the road on the right led to a pull-off. They would have stayed on the main road.',3)
plate(frames/'cinema-fork.jpg',390)
paragraph(632,'The turn now has its own enamel board on the island. The first sight of the screen can come before the driver knows the name of the place.',3)
begin(10,'Lantern Quay','At the wheel     /     Same car and position')
plate(base/'desktop/lantern-quay-before.jpg',88)
paragraph(334,'The driver could see the crane. The old sign pointed straight on. The only name for the quay faced the driver after they had turned.',3)
plate(base/'desktop/lantern-quay-after.jpg',390)
paragraph(632,'The board on the left now gives the driver a choice before the turn. Both photographs were taken 27 metres short of the junction.',3)
doc.save()
