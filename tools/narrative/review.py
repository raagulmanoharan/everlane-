"""Export a local, offline review of the committed WebGPU samples.
Run from the game root with ReportLab and DejaVu fonts installed.
"""
from pathlib import Path
from sys import argv
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as typefaces
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

root = Path('docs/elsewhere-narrative/progress')
out = Path(argv[1]) if len(argv) > 1 else Path('artifacts/narrative/Elsewhere.pdf')
out.parent.mkdir(parents=True, exist_ok=True)
for key, family in [('head', 'Serif'), ('copy', 'Sans'), ('small', 'SansMono')]:
    typefaces.registerFont(TTFont(key, f'/usr/share/fonts/truetype/dejavu/DejaVu{family}.ttf'))
w, h = 1120, 800
c = canvas.Canvas(str(out), pagesize=(w, h), pageCompression=1)
c.setTitle('Elsewhere   /   Mere County    •    In-engine review')
c.setAuthor('Elsewhere')
paper, quiet, bronze = '#e1e4dc', '#9eadaf', '#d4b992'

def text(x, y, s, size=15, face='copy', color=paper):
    assert typefaces.stringWidth(s, face, size) + x < w - 24, s
    c.setFillColor(HexColor(color))
    c.setFont(face, size)
    c.drawString(x, y, s)

def heading(no, label, title):
    c.setFillColor(HexColor('#11191b'))
    c.rect(0, 0, w, h, stroke=0, fill=1)
    text(40, 758, 'E L S E W H E R E     /     M E R E   C O U N T Y', 12, 'small', quiet)
    text(835, 758, f'{no:02d}   /   {label.upper()}', 12, 'small', bronze)
    text(39, 704, title, 32, 'head')

def photo(stem, x, y, width):
    c.drawImage(str(root/'captures'/(stem+'.jpg')), x, y, width=width, height=width*9/16,
                preserveAspectRatio=True, anchor='c')

def grid(no, label, title, cells, note):
    heading(no, label, title)
    for i, (image, legend) in enumerate(cells):
        x, y = 40+524*(i%2), 402-319*(i//2)
        photo(image, x, y, 504)
        text(x, y-18, legend, 12, 'small', paper)
    text(40, 24, note, 13, 'copy', quiet)
    c.showPage()

def pair(no, label, title, cells, notes):
    heading(no, label, title)
    for i, (image, legend) in enumerate(cells):
        x = 40+524*i
        photo(image, x, 387, 504)
        text(x, 358, legend, 14, 'small', bronze)
    for i,(name,line1,line2) in enumerate(notes):
        y = 284-i*87
        text(40,y,name,14,'small',bronze)
        text(223,y,line1,16)
        text(223,y-26,line2,16,'copy',quiet)
    c.showPage()
grid(1, 'WebGPU   /   opening', 'What’s the first thing you remember?', [
    ('dark', '00.0–05.0   /   A01    A voice in the dark'),
    ('rain', '05.0–10.0   /   A02    “It was raining.”'),
    ('wheel', '10.0–13.0   /   A03    A grille and a wheel'),
    ('bonnet', '13.0–16.0   /   A04    Almost white')
], 'Sampled in the running game with its timeline stepped between images. The opening and first ride have voices. The other 73 cues have captions.')
grid(2, 'WebGPU   /   opening', '“He was.”', [
    ('bend', '16.0–24.0   /   A05    The road returns'),
    ('key', '24.0–26.5   /   A06    The key turns'),
    ('wipe', '26.5–29.0   /   A07    The first sweep'),
    ('title', '29.0–32.0   /   A08    Back to the driver')
], 'The title settles into the selected driving view. The inspection used chase. Settings can replay the memory from the parked car.')
pair(3,'WebGPU   /   memory', 'The passenger window', [
    ('closed', '01   /   Approaching the crest'), ('sea', '02   /   The glass slides down')
], [
    ('GLASS', 'Eight vertices on the sedan move along the left door guides.', 'The regulator catches once before the pane drops by 11.6 cm.'),
    ('SOUND', 'Wind, tyres, rain and sea come through the gap.', 'The director remembers the approach, direction and sound.'),
    ('RETURN', 'The last time the window opens there is no recorded line.', 'These stills use the same test station to isolate the moving glass.')
])
grid(4, 'WebGPU   /   approach', 'A figure on the left', [
    ('waiting', 'B01   /   Greywater'),
    ('wave', 'B02   /   One raised hand'),
    ('request', 'B03   /   An offer through the glass'),
    ('door', 'B04   /   The near door opens')
], 'Surveyed review positions and selected viewpoints. During play, steering, braking and the decision to offer a lift belong to the driver.')
grid(5, 'WebGPU   /   ride', 'Between the photographs', [
    ('seat', 'B05   /   “Lovely light today.”'),
    ('slr', 'B07   /   A thumb near the lever'),
    ('looking', 'B10   /   A glance across'),
    ('watch', 'B11   /   Holding the gaze')
], 'The harness advances the dialogue with test speed between these stills. The continuous Jolt run was measured separately.')
pair(6,'WebGPU   /   glance', 'The same seat', [
    ('watch','01   /   Before looking away'), ('empty','02   /   Looking back')
], [
    ('OCCLUSION', 'His face in a stale mirror kept him seated on the first test.', 'The next pass refreshed the mirror before measuring time out of sight.'),
    ('ON THE ROAD', 'The continuous simulation covered 1.29 km with no recovery.', 'It measured one shutter after 2.17 seconds unseen. Rendering and audio were stubbed.'),
    ('LIMITS', 'These stills show composition at sampled moments.', 'Motion, pacing and hardware frame times still need a real-time playtest.')
])

grid(7, 'Revision   /   WebGPU', 'What changed in the second pass', [
    ('first-rain', 'Earlier   /   Trees read through the early rain'),
    ('rain', 'Now   /   The landscape waits until the bonnet'),
    ('first-request', 'Earlier   /   The roof cuts through his hair'),
    ('request', 'Now   /   He bends down to meet the driver')
], 'Same authored beats. The simulation, weather timing and the passenger’s pose vary between takes.')
grid(8, 'In the car', 'The driver’s hands', [
    ('turn', 'A06   /   Left hand at the ignition'),
    ('key', 'A06   /   The hand returns to the wheel'),
    ('handoff', 'A08   /   The selected view at 32 seconds'),
    ('roadlook', 'B11   /   Looking forward during the ride')
], 'The first three images follow the opening. The final image is a voluntary glance during the photographer rehearsal.')
grid(9, 'County   /   WebGPU', 'Places that change between visits', [
    ('bakery', 'Orchard   /   A shop remembered opposite the screen'),
    ('house', 'The reservoir   /   The fisherman’s red house'),
    ('pool', 'Blue Hour   /   Sunshades on wet concrete'),
    ('meridian', 'Meridian   /   One amber pane in the forecourt')
], 'The inspection activated each local change at a surveyed position. In ordinary play the timing depends on the journey.')
c.save()
print(out)
