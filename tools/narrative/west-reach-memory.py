"""Build a pocket review from the archived desktop frames. Run from repo root."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.lib.utils import simpleSplit

folder = Path('docs/story')
source = folder / 'evidence'
for family, name in [('book','dejavu/DejaVuSerif'), ('body','liberation/LiberationSans-Regular'),
                     ('mono','dejavu/DejaVuSansMono')]:
    pdfmetrics.registerFont(TTFont(family, '/usr/share/fonts/truetype/' + name + '.ttf'))

pages = [
    ('The road he remembers', 'STORY MODE    /    SPOILERS', [
        ('caption', 'The first question', 'A voice asks where they were going. The answer sits in small yellow type against the windscreen.'),
        ('departure', 'Headland Approach', 'A minute into the drive, there is just one name on the map. There is no list of places to work through.')
    ]),
    ('The passenger side', 'THE COAST', [
        ('window', 'Before the sea comes into view', 'The driver hears the sound she remembers. The game saves the approach where the glass came down.'),
        ('coast', 'The open window', 'A physical act becomes a place. The survey grows around the roads actually driven. The other stretches stay indistinct.')
    ]),
    ('The last ten minutes', 'GREYHAVEN', [
        ('bay', 'About 19.67 km from ignition', 'Pull in on the right below the outdoor screen. The camera here is at eye height in the new bay. Jolt tests entered and left in both directions.'),
        ('field', 'Where they used to watch', 'Passing gives the cinema a name. Driving into the viewing bay makes it a place the driver remembers for himself.')
    ]),
    ('A lift changes the map', 'TWO DRIVES', [
        ('rider', 'The photographer', 'The map on page two came from a survey that missed both lifts. This driver gave the photographer a ride.'),
        ('passenger-map', 'The lay-by', 'On this drive the coast has one more memory. The game records the particular place where the passenger got in.')
    ]),
    ('When he chooses', 'THE UPLANDS', [
        ('inspect', 'A thought, anywhere on the drive', 'Tap or hover over an underlined name. The map here remembers the sea while the car stays by Greyhaven.'),
        ('heights', 'A road she does not know', 'A stop at any of the 18 county destinations can change when the interview turns to the driver.')
    ]),
    ('An unscheduled stop', 'DETOURS', [
        ('detour', 'Blue Hour Baths', 'A separate test put the driver on the access road during the interview. He stopped and waited. Nobody said “There he goes.”'),
        ('meridian', 'Back on the main drive', 'The voices notice North Meridian as it comes into view. The approach and the direction of travel both matter.')
    ]),
    ('The return', 'ENDING SPOILERS', [
        ('loss', 'Something is slipping away', 'The field grows faint on this drive. He went past it. A separate save test kept the field after a visit to the bay.'),
        ('return', 'Her window', 'The voices fall quiet. The bend beside the sea has a new name. He can keep driving.')
    ]),
    ('The other way home', 'ENDING SPOILERS', [
        ('last-pane', 'The same view', 'Back with the driver who took both passengers. The camera returns to the empty seat and the window opens again.'),
        ('ride-return', 'The two lifts', 'The voices are gone. Both places where he gave someone a lift remain, along with the place he decided to stop.')
    ]),
    ('Find the screen', 'FREE ROAM    /    DRIVE NOTES', [
        ('free', 'Places    /    Greyhaven Picture Field', 'Choose the theatre to route from your car. Orchard Picture Field is a separate stop.'),
        ('cinema', 'In Story Mode', 'Follow the Greyhaven signs inland. The driver passed the screen at 52 km/h. This run preceded the raised sign and parking paint on page three.')
    ])
]
width, height = 396, 762
pdf = canvas.Canvas(str(folder / 'West-Reach-Memory.pdf'), pagesize=(width,height),
                    pageCompression=1, invariant=1)
pdf.setTitle('Elsewhere  /  The road he remembers')
pdf.setAuthor('Elsewhere')

def text(x, y, font, size, value, color='#eee9da'):
    pdf.setFont(font,size)
    pdf.setFillColor(HexColor(color))
    assert x + pdfmetrics.stringWidth(value,font,size) < width - 10, value
    pdf.drawString(x,height-y,value)

for index,(title,tag,frames) in enumerate(pages,1):
    pdf.setFillColor(HexColor('#131f21'))
    pdf.rect(0,0,width,height,stroke=0,fill=1)
    text(19,24,'mono',9,'E L S E W H E R E    /    ' + tag,'#b8c7c4')
    text(19,59,'book',23,title)
    for row,(slug,heading,description) in enumerate(frames):
        picture=ImageReader(str(source/('wr4-'+slug+'.jpg')))
        w,h=picture.getSize()
        top=80+row*314
        photoH=width*h/w
        assert photoH<=248
        pdf.drawImage(picture,0,height-top-photoH,width,photoH)
        base=top+photoH+18
        text(19,base,'book',13.6,heading,'#f1d58e')
        lines=simpleSplit(description,'body',12.5,width-38)
        for n,line in enumerate(lines):
            last=base+17+n*14
            text(19,last,'body',12.5,line)
        assert last < top+310, (slug,last-top)
    pdf.setStrokeColor(HexColor('#354344'))
    pdf.line(19,44,width-19,44)
    text(19,736,'mono',8.5,'DESKTOP    /    ENGINE FRAMES + SURVEY MAPS', '#a6b8b6')
    text(342,736,'mono',9.2,f'{index:02} / {len(pages):02}', '#eee9da')
    pdf.showPage()
pdf.save()
