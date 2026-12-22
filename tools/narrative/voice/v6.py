"""Build an entire West Reach cast offline with one pinned Pocket model.

python3 tools/narrative/voice/v6.py PATH_TO_PINNED_CHECKOUT [--cache DIR]
The optional cache holds raw waveforms only, keyed by the full synthesis
request. The shipping bank is replaced only after all five parts pass.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

import numpy as np
import generate as g

RATE = 24000
STEPS = 4
MODEL = 'english_2026-04'
# One immutable synthetic reference per role. Tune reference range once,
# before conditioning, never the pitch or playback rate of individual lines.
# Reference, register, temperature, delivery speed.
CAST = {
    'researcher': ('Researcher', 1.17, .73, .965),
    'driver': ('Driver', 1.07, .73, .976),
    'june': ('Mere', .973, .77, .952),
    'stranger': ('Stranger', .976, .795, .949),
    'photographer': ('West', 1.01, .80, .975)
}
# Direction is punctuation and emphasis only. The actual words are checked
# against the same cue table used by the game on every build.
DIRECTION = {
    'opening02': "I... don't know where to start.",
    'opening09': "Well, almost white!",
    'opening12': "He was.",
    'opening14': "I can't remember...",
    'opening15': "I think I'd recognise it, if I saw it.",
    'window03': "I used to wind the window down...",
    'window04': "You could hear the sea... before you could see it.",
    'familiarity03': "Yes!",
    'familiarity04': "Exactly like that...",
    'photographer02': "Lovely.",
    'photographer08': "I can only remember... the photographs.",
    'photographer12': "Sorry!",
    'house01': "There used to be a little red house, here.",
    'house04': "Or perhaps... I'm thinking of somewhere else.",
    'cinema03': "Because you could see the screen, from the road!",
    'stranger05': "Yeah...",
    'stranger06': "Took me a while to notice that too.",
    'stranger07': "Do you ever wonder what happens to you when nobody's thinking about you?",
    'stranger10': "Somewhere else, someone remembers you as an old friend.",
    'stranger11': "There must be hundreds of versions of you, walking around inside other people's heads.",
    'stranger13': "What happens to all those people, when the last person remembers them for the last time?",
    'stranger16': "Wait...",
    'stranger19': "I wouldn't let him know you can hear him.",
    'road02': "No?",
    'road05': "Then... why are we here?",
    'stop04': "There he goes!",
    'meridian03': "I remember this place!",
    'destination02': "Nowhere!",
    'destination08': "I can't remember a single thing we talked about...",
    'destination09': "I remember being... very happy.",
    'reveal03': "There's something I'd like to check first...",
    'reveal12': "He's been gone, nearly forty years.",
    'reveal13': "June, can you hear me?",
    'reveal14': "Yes?",
    'reveal16': "That wasn't me!",
    'reveal17': "Can you hear us?",
    'reveal23': "Leave it running...",
    'loss04': "There was... someone with me.",
    'loss05': "I can't remember... who.",
    'loss07': "June! Can you hear me?",
}
SEEDS = {
    'opening02':4262, 'opening04':4262, 'opening07':4262, 'opening12':8271,
    'opening15':4263, 'stranger02':4262, 'stranger06':4828, 'stranger07':4262,
    'stranger10':4264, 'stranger13':4263, 'stranger19':4262, 'reveal01':4262,
    'reveal12':4263, 'reveal13':4263, 'reveal14':4263, 'reveal17':4262,
    'reveal18':4264, 'reveal21':4263, 'loss05':4821
}
# A linked performance is split in the silent gaps between lines. The
# director still controls both captions and the other character's reply.
# A missing in point means that prompt line only provides context.
LINKED = [
    # Keep both calls and the last answer in the same take. Split
    # only in the recorded pauses so the second call can build naturally.
    (540,"June? June, can you hear me? We've lost her.",
     [('loss06',0,.61),('loss07',1.85,3.54),('loss08',4.25,None)]),
    (540, "Take your time. What's the first thing you remember?",
     [('opening01',0,1.02),('opening03',1.90,None)]),
    (879, "I used to photograph absolutely everything. My wife hated it.",
     [('photographer04',0,3.26),('photographer05',None,None)]),
    (912, 'My wife hated it! She\'d say, "Put that thing down! You\'re missing the whole thing!"',
     [('photographer05',0,1.82),('photographer06',1.934,None)]),
    (771, "I can't remember what she looked like between them. Does that make sense?",
     [('photographer09',0,3.39),('photographer10',3.40,None)]),
    (4262, 'How long have you been driving? Where did you start?',
     [('stranger01',0,1.57),('stranger03',2.24,None)]),
    (1048, "Oh! That's his voice!",
     [('reveal19',0,1.54),('reveal20',1.54,None)])
]
OUT = g.ROOT/'public/audio/story-v6'


def ffmpeg(*args):
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y',*args],check=True)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def synthesizer(repo):
    g.verify(repo/'pocket_tts_onnx.py',g.BANK['runtimeSHA256'])
    for name,digest in g.BANK['modelSHA256'].items():
        g.verify(repo/'onnx'/MODEL/name,digest)
    if g.ort.__version__ != g.BANK['onnxruntime']:
        raise ValueError('Use onnxruntime '+g.BANK['onnxruntime'])
    sys.path.insert(0,str(repo))
    from pocket_tts_onnx import PocketTTSOnnx

    class LocalVoice(PocketTTSOnnx):
        def _make_session_options(self):
            opts=g.ort.SessionOptions()
            opts.intra_op_num_threads=opts.inter_op_num_threads=1
            return opts

        def prepare_voice_state(self,voice):
            # The flow decoder clones this initial state for each utterance.
            # No text, noise or previous speaker can bleed into the next line.
            if voice != getattr(self,'reference',None):
                self.initial=super().prepare_voice_state(voice)
                self.reference=voice
            return self.initial

    return LocalVoice(models_dir=str(repo/'onnx'),language=MODEL,
                      precision='fp32',device='cpu',lsd_steps=STEPS)


def script():
    js='import {LINES} from "./src/narrative/v6-lines.js";console.log(JSON.stringify(LINES))'
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=g.ROOT))


def raw(voice,ref,words,seed,cache):
    fingerprint=[g.BANK['modelSHA256'],g.BANK['runtimeSHA256'],g.BANK['onnxruntime'],
                 MODEL,STEPS,sha(ref.read_bytes()),words,seed,voice.temperature,4]
    key=sha(json.dumps(fingerprint,sort_keys=True).encode())
    path=cache/(key+'.wav')
    if not path.exists():
        np.random.seed(seed)
        samples=voice.generate(words,str(ref),frames_after_eos=4)
        g.sf.write(path,samples,RATE,subtype='FLOAT')
    samples,rate=g.sf.read(path)
    if rate!=RATE or samples.ndim!=1 or not np.isfinite(samples).all():
        raise ValueError('Invalid waveform '+key)
    return samples,key


def cut(samples):
    # The first synthesis frame may contain a short reference impulse.
    x=samples[round(.022*RATE):]
    active=np.flatnonzero(np.abs(x)>.006)
    if len(active)==0:
        return x[:0]
    return x[max(0,active[0]-round(.075*RATE)):active[-1]+round(.135*RATE)]


def perform(voice,ref,line,speed,cache,folder,lines):
    cue=line['id']
    words=DIRECTION.get(cue,line['text'])
    tokens=lambda s: re.findall("[a-z']+",s.lower())
    seed=SEEDS.get(cue,4262+int(sha(cue.encode())[:5],16))
    edit=None
    for number,read,parts in LINKED:
        for name,begin,end in parts:
            if cue!=name or begin is None:
                continue
            assert tokens(read)==tokens(' '.join(lines[k]['text'] for k,_,_ in parts))
            assert all(lines[k]['voice']==line['voice'] for k,_,_ in parts)
            seed,words,edit=number,read,(begin,end)
    if not edit and tokens(words)!=tokens(line['text']):
        raise ValueError('Direction changes script on '+cue)
    available=line['seconds']-.052
    pause={'opening02':(.69,1.32),'stranger13':(1.825,2.21),
           'photographer06':(.84,1.38)}.get(cue)
    for attempt in range(1 if edit or pause else 10):
        if attempt == 4:
            words=line['text']
        take=seed+attempt*173
        samples,key=raw(voice,ref,words,take,cache)
        x=cut(samples)
        if edit:
            start,stop=edit
            x=x[round(start*RATE):None if stop is None else round(stop*RATE)]
        # Shorten a hesitation only inside a measured gap.
        if pause:
            a,b=(round(t*RATE) for t in pause)
            if max(abs(x[a:b]))>.045:
                raise ValueError('Unexpected energy in pause for '+cue)
            span=round(.012*RATE)
            fade=np.linspace(0,1,span)
            join=x[a-span:a]*(1-fade)+x[b:b+span]*fade
            x=np.r_[x[:a-span],join,x[b+span:]]
        length=len(x)/RATE
        if .2<length<available*1.115:
            break
    else:
        raise ValueError(f'No fitting take of {cue} ({length} / {available})')
    pace=max(speed,length/available)
    if abs(pace-1)<.01:
        pace=1
    # The same mastering chain for every line. Localise the two seats at
    # the interview table with quiet early reflections, baked offline.
    room=line['voice'] in ('june','researcher')
    chain=['highpass=f=70']
    if pace!=1:
        chain.append('atempo=%.6f'%pace)
    if room:
        chain.append('aecho=0.89:0.91:19|34|51:0.105|0.062|0.031')
    chain.extend(['loudnorm=I=-19:TP=-2:LRA=9','aresample=24000','afade=t=in:d=0.009',
                  f'atrim=end={line["seconds"]:.4f}','areverse','afade=t=in:d=0.027','areverse'])
    src=folder/(cue+'.wav')
    dst=folder/(cue+'.mp3')
    g.sf.write(src,x,RATE)
    ffmpeg('-i',src,'-af',','.join(chain),'-ac','1','-ar',str(RATE),'-b:a','72k',dst)
    wave,rate=g.sf.read(dst)
    if not (rate==RATE and .16<len(wave)/rate<=line['seconds']+.002 and
            np.max(np.abs(wave))>.03 and np.max(np.abs(wave))<1):
        raise ValueError(f'Check decoded audio for {cue}')
    print(cue,line['voice'],take,round(length,2),round(pace,2),flush=True)
    return dict(role=line['voice'],text=line['text'],seed=take,source=key,seconds=round(len(wave)/rate,4),
                sha256=sha(dst.read_bytes()))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checkout',type=Path)
    parser.add_argument('--cache',type=Path)
    args=parser.parse_args()
    voice=synthesizer(args.checkout.resolve())
    lines=script()
    assert set(CAST)=={l['voice'] for l in lines.values()}
    assert not (set(DIRECTION)|set(SEEDS))-lines.keys()
    bank={'model':MODEL,'steps':STEPS,'runtime':g.BANK['runtimeSHA256'],
          'weights':g.BANK['modelSHA256'],'roles':{},'clips':{}}
    with tempfile.TemporaryDirectory() as tmp:
        folder=g.OUT=Path(tmp)
        cache=args.cache or folder
        cache.mkdir(parents=True,exist_ok=True)
        for role,(name,register,temp,speed) in CAST.items():
            ref=folder/(role+'-reference.wav')
            ffmpeg('-i',g.reference(name),'-af',
                   f'asetrate={round(RATE*register)},aresample=24000,atempo={1/register}',ref)
            voice.temperature=temp
            bank['roles'][role]=dict(reference=name,sha256=sha(ref.read_bytes()),register=register,
                                     temperature=temp,speed=speed)
            for cue,line in lines.items():
                if line['voice']==role:
                    bank['clips'][cue]=perform(voice,ref,line,speed,cache,folder,lines)
        digest=sha(json.dumps(bank,sort_keys=True).encode())[:12]
        for cue in lines:
            (OUT/(cue+'.mp3')).write_bytes((folder/(cue+'.mp3')).read_bytes())
        bank['revision']=digest
        (g.HERE/'v6-cast.json').write_text(json.dumps(bank,indent=2)+'\n')
        file=g.ROOT/'src/narrative/v6-lines.js'
        file.write_text(re.sub(r"CAST_VERSION = '[^']+'",f"CAST_VERSION = '{digest}'",file.read_text()))
        print('Mastered',len(lines),'clips. Revision',digest)


if __name__=='__main__':
    main()
