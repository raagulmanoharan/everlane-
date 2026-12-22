"""Build the phone edition from archived, ungraded game frames and QA results.
python3 tools/narrative/west-reach-report.py [output.pdf]
The repo edition intentionally contains no account-specific links.
"""
import json
from pathlib import Path
from statistics import median
from sys import argv
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as fonts
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

root = Path('docs/story')
evidence = root/'evidence'
output = argv[1] if len(argv)>1 else str(root/'West-Reach-Field-Report.pdf')
audio = 'https://raw.githubusercontent.com/raagulmanoharan/everlane-/{}/public/audio/story-v6/loss08.mp3'
for tag,family in [('serif','DejaVuSerif'),('mono','DejaVuSansMono'),
                   ('text','LiberationSans-Regular'),('bold','LiberationSans-Bold')]:
    folder = 'dejavu' if family.startswith('DejaVu') else 'liberation'
    fonts.registerFont(TTFont(tag, f'/usr/share/fonts/truetype/{folder}/{family}.ttf'))

W,H = 390,744
pdf = canvas.Canvas(output,pagesize=(W,H),pageCompression=1, invariant=1)
pdf.setTitle('Elsewhere   /   West Reach     •     The second field review')
pdf.setAuthor('Elsewhere')

ink,paper,dim,amber,edge = map(HexColor,['#101C20','#F0EEE3','#B0C0BF','#F1C17C','#35494B'])
sea=HexColor('#83CCBB')
number=0

def read(stem):
    return json.loads((evidence/(stem+'.json')).read_text())

def line(x,y,end,col=edge):
    pdf.setStrokeColor(col)
    pdf.setLineWidth(.6)
    pdf.line(x,H-y,end,H-y)

def write(x,y,s,size=15,font='text',color=paper):
    assert x+fonts.stringWidth(s,font,size)<W-11,s
    assert y<H-9,s
    pdf.setFillColor(color)
    pdf.setFont(font,size)
    pdf.drawString(x,H-y,s)

def para(y,s,size=16,color=paper,maxY=685):
    row=''
    for w in s.split()+[None]:
        nxt=(row+' '+(w or '')).strip()
        if row and (not w or fonts.stringWidth(nxt,'text',size)>346):
            assert y<=maxY,(number,y,row)
            write(22,y,row,size,'text',color)
            y+=size*1.30
            row=w
        else: row=nxt
    return y

def start(tag,title,ids):
    global number
    if number: pdf.showPage()
    number+=1
    pdf.setFillColor(ink)
    pdf.rect(0,0,W,H,fill=1,stroke=0)
    pdf.bookmarkPage('p'+str(number))
    pdf.addOutlineEntry(title,'p'+str(number))
    write(22,30,'E L S E W H E R E',10,'mono',paper)
    write(267,30,'WEST REACH / '+f'{number:02}',10,'mono',dim)
    line(22,44,368)
    write(22,70,tag.upper(),11,'mono',amber)
    write(22,107,title,25,'serif')
    line(22,700,368)
    write(22,723,ids,11,'mono',dim)
    write(281,723,'STORY  /  V6',11,'mono',dim)

def photo(stem,y,caption,focus=None):
    # Match the full viewport. Only the optional callout is drawn on top.
    path=evidence/(stem+'.jpg')
    w,h=ImageReader(str(path)).getSize()
    sh=346*h/w
    assert sh<=161,(path,sh)
    pdf.drawImage(str(path),22,H-y-sh,width=346,height=sh)
    if focus:
        u,v,r=focus
        for weight,col in [(2.3,ink),(.95,amber)]:
            pdf.setStrokeColor(col)
            pdf.setLineWidth(weight)
            pdf.circle(22+346*u,H-y-sh*v,r)
    write(22,y+sh+19,caption,13,'bold',dim)

def pair(tag,title,ids,a,b,top,bottom,copy,fa=None,fb=None):
    start(tag,title,ids)
    photo(a,130,top,fa)
    photo(b,334,bottom,fb)
    para(554,copy)

def sub(y,title,s):
    write(22,y,title,12,'mono',sea)
    return para(y+25,s,15.5)+13

def listen(y):
    # Point to the original files in the two game revisions.
    for x,s,commit in [(22,'Play earlier line','e0a3300741e6ec3637468a35ed339a5bb3ab689a'),
                       (202,'Play revised line','12a80aa1a53acf4392f5294d0626673100a84225')]:
        write(x,y,s,16,'bold',amber)
        line(x,y+7,x+132,amber)
        pdf.linkURL(audio.format(commit),(x-2,H-y-14,x+158,H-y+27),relative=0,thickness=0)

def perf(name):
    m=read(name)
    f=m['frames']
    return m['loadMs']/1000,median(r['cpu'] for r in f),max(r['cpu'] for r in f),median(r['calls'] for r in f),median(r['triangles'] for r in f),max(r['graphics'] for r in f)/1e6,m['resources']['transferred']/1e6

start('Field review    /    Preview only','The West Reach drive','WR01 – WR13')
photo('wr2-bend',132,'Greywater Coast   /   5.2 km into the drive')
para(356,'Watch the photographer’s hand as he lifts his case into the car. Then look at the Stranger’s face. One change convinced all three reviewers. The other still needs work.',16.5)
write(22,476,'WHERE TO LOOK',12,'mono',sea)
for i,(txt,page) in enumerate([('The passengers','02'),('Cinema, red house and the research gate','04'),
    ('The bend and the trees','07'),('Last look, sound and the key  •  spoilers','09'),('Performance and open checks','12')]):
    y=505+i*31
    write(22,y,txt,14,'text')
    write(338,y,page,13,'mono',amber)
    pdf.linkRect('', 'p'+str(int(page)),(16,H-y-8,372,H-y+18),relative=0,thickness=0)
write(22,675,'Captured in the game   /   Landscape phone layout',13,'text',dim)

pair('01    /    Automatic pickup','Taking the weight','WR02    /    PHOTOGRAPHER',
     'wr-photographer-middle','wr2-photographer-middle',
     'Before    /    Fingers overlap at the open door.',
     'Revised    /    Follow the wrist, then the boot.',
     'All three blind AI reviewers picked the new entry. The wider view separates the hands and shows the step. The head still goes out of frame. The case reaches the mat in the rig test, but the seat partly hides that contact.',
     (.40,.50,22),(.48,.36,24))

pair('02    /    The passenger seat','The silent reaction','WR01    /    STRANGER',
     'wr-paper-cabin','wr2-paper-cabin',
     'Before    /    The shoulders and hand hold a pose.',
     'Revised    /    Same moment after the page turns.',
     'The fingers relax at different rates, but the reviewers could barely tell the two poses apart. I kept the earlier eye contact at the exit. The angular collar and the stare still need work. Watch the mirror when the seat empties.',
     None,None)

pair('03    /    Greyhaven','A screen from the road','WR05    /    GREYHAVEN',
     'wr-cinema-lane','wr2-cinema-lane',
     'Before    /    The screen looked like a roadside ad.',
     'Revised    /    The frame and seats give it scale.',
     'The line waits until the screen is in view. Signs alone stay silent. Sightline checks found four qualifying cockpit positions and three chase positions. The reverse approach had none. The seats still look simple at close range.')

pair('04    /    Greyhaven','The gap in the row','WR06    /    THE RED HOUSE',
     'wr2-empty','wr2-cottage',
     'First pass    /    Keep an eye on the iron gate.',
     'Later visit    /    Same gate, same camera position.',
     'The house waits until the plot is outside the camera and cabin mirrors. Reverse and saved returns passed. Reviewers disliked the busier windows behind the roof, so the two nearest mills kept their original masonry. These are staged return states.')

pair('05    /    The research road','Reading North Meridian','WR07    /    THE FACILITY',
     'wr-meridian','wr2-meridian',
     'Before    /    The door fades into the wall.',
     'Revised    /    Darker entry and a larger sign.',
     'Three reviewers preferred the new entrance. The sign cleared the projected size check at 25, 50 and 75 km/h in both directions and views. That measures time and size in frame. Whether someone reads it on a passing phone screen is still open.')

pair('06    /    Weather and timing','Let the road answer','WR08 – WR09    /    COAST',
     'wr2-trees-dry-0--15','wr2-trees-rain-0--15',
     'Dry    /    Greywater, looking into the bend.',
     'Rain    /    Same location and viewing direction.',
     'Distant crowns now vary in height and width without moving the trunks. A reply about the bend waits until that bend is visible. It stays quiet if you turn off, stop or reverse. The headland still has dense patches that need a moving check.')

pair('07    /    Remaining work','Above the ridge','WR09    /    THE COAST',
     'wr-continued','wr2-continued',
     'Before    /    Just to the right of the road.',
     'Revised    /    The same gap is still visible.',
     'A treetop appears to hang in the mist. It was there in the earlier build too. We need to follow this tree as the car approaches to see whether the trunk fades too soon or the tree sits above the ground.',
     (.628,.381,15),(.628,.361,15))

pair('08    /    Last look    •    Spoilers','Check the mirror','WR01    /    STRANGER',
     'wr2-stranger-last','wr2-stranger-vacant',
     'Last look    /    One eye in the mirror.',
     '1.6 seconds later    /    Empty seat and mirror.',
     'The reflection is gone in the second frame. The hard fold under his chin and his fixed stare still draw attention. These stills cannot tell us if the change is convincing in motion.',
     (.821,.289,16),(.821,.289,16))

start('09    /    Sound    •    Spoilers','The last call','WR03 – WR04   /   WR10')
write(22,150,'“June, can you hear me?”',22,'serif',amber)
para(186,'Four lines changed. The researcher’s two calls and closing words come from one continuous take. Each part keeps its original voice.',16)
listen(283)
write(22,316,'Audio excerpts   /   “We’ve lost her.”',13,'mono',dim)
y=sub(368,'WHAT THE LISTENERS HEARD','Three blind AI reviewers preferred the firmer second call. Two others split on June’s last word. We kept the softer release. The earlier Stranger reading and the earlier call during the revelation won out over retakes.')
y=sub(y+13,'WHEN THE PHONE IS INTERRUPTED','The game can resume an interrupted audio device from a touch or key. Chromium and WebKit each started the first line once and recovered engine idle without fetching the engine samples again. Tests simulated interruptions.')
assert y<715

pair('10    /    After the silence    •    Spoilers','Turn the key','WR11    /    THE RETURN',
     'wr-second-key','wr2-second-key',
     'Before    /    The key is hard to find in the dark.',
     'Revised    /    Light catches the hand and key.',
     'Moving the cabin light toward the key raised average brightness around the hand by 25% in this pair. The car waits for input and ignores an early press. Outdoor readability and grip contact still need a phone check.',
     (.37,.635,17),(.37,.635,17))

start('11    /    Measured cost','What the browser did','WR12    /    PERFORMANCE')
prev,now,again,after=[perf(name) for name in ['wr2control','wr2perf','wr2repeat','wr2after']]
write(22,144,'16 throttle frames   /   1080 × 499   /   Chromium',14,'bold',sea)
for x,h in [(22,'Measure'),(141,'Prior'),(201,'Run 1'),(261,'Run 2'),(321,'Run 3')]:
    write(x,183,h,13,'bold',amber)
for i,(name,formatting) in enumerate([
        ('Load, sec','.1f'),('CPU median, ms','.1f'),('CPU max, ms','.1f'),
        ('Draws, median',',.0f'),('Triangles',',.0f'),('Graphics, MB','.1f'),('Transfer, MB','.2f')]):
    y=220+i*34
    line(22,y-22,368)
    write(22,y,name,13)
    for x,A in [(141,prev),(201,now),(261,again),(321,after)]:write(x,y,format(A[i],formatting),11.5,'mono',paper)
para(480,'We retested the prior build just before run 3. Those starts were similar. The first two slow starts remain unexplained. Both builds had long frames.',15.5)
para(602,'Software rendering includes shader compilation on load. CPU measures frame submission. Only a real phone can tell us about sustained FPS or heat.',15.5,dim)

start('12    /    Verification    •    Spoilers','Where the tests end','WR13    /    REVIEW STATUS')
photo('wr2-return',129,'After the second ignition    /    The window returns.')
y=sub(354,'THE DRIVE','The route completed all 18 events and loaded 122 dialogue files. Opening the map at 52.36 km/h and returning preserved speed and position.')
y=sub(y+7,'THE RERUN','An earlier capture failed under memory pressure. The repeat reached the ending, as did a drive that missed both passengers. One phone layout check needed a retry.')
y=sub(y+7,'STILL OPEN','These are browser captures and AI reviews. Real iPhone and Mac drives, full-speed motion checks and three first-time human accounts are still missing. No new game score is claimed.')
assert y<716,y
pdf.save()
print(number,'portrait pages',output)
