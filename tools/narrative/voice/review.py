"""Make the ride mix and both caption tracks using the game audio and timing sheets.
The rehearsal drives a particular path. No part of this mix is loaded at play time.
"""
import base64, json, math, os, subprocess, sys
from pathlib import Path
import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
REF = Path('docs/elsewhere-narrative')
OUT = Path(os.getenv('STUDY_DIR','artifacts/voiced'))
OUT.mkdir(exist_ok=True,parents=True)
RATE = 24000
ff = ['ffmpeg','-v','error','-nostdin','-y','-threads','1']
node = ['node',str(HERE/'stems.mjs')]
meta = json.loads(subprocess.check_output(node+['inventory']))
f = lambda t: round(RATE*t)
db = lambda x: 10**(x/20)

def mono(path):
    raw = subprocess.check_output(ff+['-i',str(path),'-ac','1','-ar',str(RATE),'-f','f32le','pipe:1'])
    return np.frombuffer(raw,'<f4')

def seconds(ts):
    h,m,s=map(float,ts.split(':'))
    return h*3600+m*60+s

def level(x, target):
    return x * (db(target) / np.sqrt(np.mean(np.square(x))))

def add(t, x, pan=0., gain=1.):
    dest = mix[f(t):][:len(x)]
    theta = (pan+1)*math.pi/4
    for i,ratio in enumerate((math.cos(theta),math.sin(theta))):
        dest[:,i] += x[:len(dest)] * (gain*ratio)

def shape(points):
    return np.interp(clock,*zip(*points)).astype('f')

def cue(t, name, gain=1., speed=1.):
    fx = meta['sounds'][name]
    data = np.frombuffer(base64.b64decode(fx['pcm']),'<f4')
    pcm = signal.resample(data,round(len(data)*RATE/(fx['rate']*speed)))
    add(t,pcm,fx['pan'],gain)

def bed(name, points, pitch, target, pan=0, offset=0):
    clip = mono('public/assets/car-audio/'+name+'.ogg')
    # These are the game's looping recordings, read at continuous engine speed.
    pos = np.cumsum(shape(pitch),dtype=float)+offset
    x = np.interp(pos%len(clip),np.arange(len(clip)+1),np.append(clip,clip[0]))
    add(0,level(x.astype('f'),target)*shape(points),pan)

def cabin():
    weather = np.frombuffer(subprocess.check_output(node+[name]),'<f4').reshape(-1,2)
    mix[:] += level(weather,-40)
    speed=[(0,.88),(1.5,.86),(4.25,.34),(5.77,0),(23,0),(25.5,.49),(30,1),
           (42,.91),(54,.95),(63,.83),(73,1),(86,.93),(94,.87),(101,.97),(104,.94)]
    rpm=[(0,1.01),(2,.98),(4,.75),(5.5,1),(23,1),(24,1.33),(25.18,1.63),(25.65,.94),
         (28,1.3),(29,1.33),(29.5,1),(42,.91),(54,.95),(63,.83),(73,1),(86,.93),(94,.87),(101,.97),(104,.94)]
    bed('loop-wet-road',speed,[(0,.9),(5,.52),(23,.48),(30,1),(68,.91),(98,1.02)],-35,-.25)
    bed('loop-road',speed,[(0,.86),(5,.65),(23,.65),(30,1.08),(68,.95),(98,1.13)],-36,.24)
    bed('engine-bmw-cabin-0',[(0,.2),(3,.4),(5.6,.9),(15,1),(18.5,.83),(23,.83),
        (23.55,1.05),(24.9,.33),(25.9,.16),(30,.12)],rpm,-30.5)
    bed('engine-bmw-cabin-1',[(0,.85),(2,.55),(5,0),(23,0),(24.65,.97),(25.21,.6),
        (26,.87),(28,1.13),(29.5,.78),(44,.68),(63,.53),(73,.69),(91,.61),(101,.76)],rpm,-29)
    for i,t in enumerate((6.6,7.09,7.63,8.12,13.95,14.46,14.95,17.45)):
        cue(t,'step',(.42,.55,.69,.76,.91,.86,.63,.62)[i],1+.067*math.sin(i*3.51))
    cue(13.33,'hinge'); cue(14.64,'fabric')
    cue(16.16,'fabric',.82,.93); cue(16.46,'seat')
    cue(18.17,'door'); cue(19.18,'fabric'); cue(20.56,'buckle')
    for t in (.65,12.4,24.8,32,40,49,59,69,77.5,85.2,94.16,103.2):
        cue(t,'wipe',.39,1.26); cue(t+.51,'return',.38,1.26)
    cue(96.1,'shutter',.95)
    mix[:] *= shape([(0,0),(.075,1),(duration-.53,1),(duration,0)])[:,None]

def opening_rows():
    # Keep the archival sheet untouched. The current opening has a slate,
    # new lead-in times and two more lines under the ignition and title.
    for line in meta['opening']:
        begin,end = line['start'],line['end']
        assert line['recorded'] and f(end-begin)==len(mono('public'+line['file'])),line['id']
    assert meta['captions'], 'No opening captions'
    for card in meta['captions']:
        yield f"Dialogue: 0,0:00:{card['start']:05.2f},0:00:{card['end']:05.2f},Caption,,0,0,0,,{card['text']}\n"

def dialogue():
    sheet = (REF/(name+'.ass')).read_text()
    lines = iter(line for line in meta['lines'] if not opening and line['id'].startswith('B'))
    captions = sheet.split('Style: Caption,')[0]
    # ASS colour order is BBGGRR. Match the small yellow text in cinema.css.
    captions += ('Style: Caption,Liberation Sans,19,&H008AE2FF,&H00FFFFFF,&H5513100D,&H44100C09,0,0,0,0,100,100,0,0,1,0.7,1,2,92,92,53,1\n'
                 if opening else 'Style: Caption,Liberation Sans,30,&H00F5F6F8,&H00FFFFFF,&H95070809,&H80202328,0,0,0,0,100,100,0,0,1,1.05,1,2,92,92,45,1\n')
    captions += '''Style: Title,Liberation Sans,45,&H00F0F2F3,&H00FFFFFF,&HAF121617,&H8D14171B,0,0,0,0,100,100,16,0,1,0.5,1.2,8,20,20,119,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
'''
    if opening: captions += ''.join(opening_rows())
    for row in sheet.splitlines():
        if not row.startswith('Dialogue:'): continue
        fields = row.split(',',9)
        if fields[3]=='Caption':
            if opening: continue
            begin,end = map(seconds,fields[1:3])
            line = next(lines)
            speaker,words = fields[9].split('   ')
            assert (speaker,words)==(line['speaker'],line['text']), line['id']
            voice = mono('public'+line['file'])
            assert len(voice)==f(end-begin)
            add(begin,voice,.09 if speaker=='Driver' else -.30)
            words = words.replace('now, I can','now,\\NI can').replace('She’d say, put that thing down, you','She’d say, put that thing down,\\Nyou')
            fields[9] = r'{\fad(95,105)\blur0.65}'+words
        captions += ','.join(fields)+'\n'
    assert not next(lines,None)
    (OUT/(name+'.ass')).write_text(captions)

if __name__=='__main__':
    for name in sys.argv[1:]:
        opening = name=='Opening'
        assert name in ('Opening','Photographer')
        duration = 32 if opening else 104
        clock = np.arange(f(duration))/RATE
        mix = np.zeros((len(clock),2),dtype='f')
        dialogue()
        if opening: continue  # Audio is captured by print-opening.cjs.
        cabin()
        peak = np.max(np.abs(mix))
        mix *= min(1.47,.845/peak)
        print(name,'peak dBFS',20*np.log10(np.max(np.abs(mix))),flush=True)
        subprocess.run(ff+['-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0','-acodec','flac',
                           str(OUT/(name+'.flac'))],input=mix.tobytes(),check=True)
