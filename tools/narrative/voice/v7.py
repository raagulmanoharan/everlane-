"""Offline V7 dialogue mastering. Run with the dependency versions from README.md.

Source speakers are original fictional Qwen3 VoiceDesign assets from this
repository. No actor imitation, recordings from a player or network inference.
Uses the pinned Kyutai Pocket ONNX export and hashing from the V6 production.

Example with a full checkout (including the two referenced June auditions)
  python tools/narrative/voice/v7.py POCKET_DIR tools/narrative/voice/v7-cast.json \
    --cache artifacts/v7/wav --dest artifacts/v7/bank

Review the new prints before replacing public/audio/story-v7/*.mp3 and the
master sheet. For alternate reads, use --only 'E5-03' --variant 1 with a
separate destination. All outputs are dry 24 kHz masters with early reflections
or band shaping where appropriate. Pan and level follow the in-car mix.
"""
import argparse
import json
from pathlib import Path
import re
import tempfile

import numpy as np
import v6
from v6 import RATE, ffmpeg, g, sha


# Donor, register of conditioning voice, temperature, delivery rate.
# Daniel's new minute uses his interview conditioning with a closer acoustic.
# Both ages of Elias use the same source. Avoid changing the pitch of lines.
CAST = {
    'Daniel': ('Driver', 1.049, .788, .938),
    'Elias': ('West', .948, .743, 1.013),
    'Visitor': ('West', 1.018, .726, .932),
    'Kit': ('Researcher', 1.13, .72, .986),
    'Mara': ('June', .952, .68, .955),
    'Clara': ('Mere', 1.01, .77, .982),
    'Arthur': ('Stranger', .927, .797, .966),
    'Jo': ('Jo', .898, .761, .981),
    'Dispatch': ('Jo', 1.046, .705, 1.02),
    'Technician': ('Researcher', .933, .78, 1.014),
    'Clerk': ('Mere', .88, .705, .942),
    'Gardener': ('Stranger', 1.086, .737, .949),
}
ADDITIONAL = {
    'June': ('june-qwen-audition/qwen-june-audition.wav',
             'f0d352121a331d5108659b7e6de6dadd59592a98f53521538b6668470f0b1b4c'),
    'Jo': ('june-qwen-local/june-deeper-raw.wav',
           '591ebf2b583ea870e963eda1bf23734475646ce8a932152c736635172379f48e'),
}
DIRECTION = {
    'A0-03': 'If you could keep one minute of this island... which one would you keep?',
    'A0-05': 'Everybody else managed!',
    'A0-06': 'Well... you’ve given everybody else a lift!',
    'A0-08': 'Then you can ask me tomorrow.',
    'A1-02': 'Have you?',
    'A1-04': 'You might have asked, before we got past the front gate!',
    'A1-06': 'Some of them get things wrong!',
    'A2-west-02': 'Road crew, widened it for the buses.',
    'A2-west-04': 'No! First driver saw the view and went into a ditch. That was the end of the trial.',
    'A4-03': 'Several... In the end it was the ferry timetable that settled it.',
    'Arthur-full-08': 'Last. By the time we got round the wall, all the others had tied up. There was a whole town on that pier.',
    'Arthur-full-11': 'Just after. She got both arms round me and she wouldn’t let go... I could feel her trying to get a hand in my pocket.',
    'Arthur-full-17': 'Oh... I’d like that.',
    'Clara-full-10': 'Film finishes. I go down and open the gate. Nobody moves... Two hundred people looking at a white sheet.',
    'Clara-full-18': 'Yes... I had my back to the screen for the whole of it.',
    'B2-Clara-04': 'Well, I wanted to see how it ended!',
    'B4-04': 'There’s a hand on the wheel... I can see the road.',
    'C1-07': 'We did! You wrote the foreword.',
    'C1-08': 'Oh dear... was it long?',
    'C2-09': 'No... I wish I had.',
    'C4-06': 'Mara... there’s a car in one of the gaps.',
    'D4-return-01': 'I thought I’d know the way back... It’s odd, how much of a place you only see in one direction.',
    'D4-west-01': 'There was a minute out west, when I could see the water... and nothing on it. I kept expecting the boat to come back into sight.',
    'D4-tunnel-01': 'Inside the tunnel, I could hear the engine coming back off the walls... For a second, I thought I had company.',
    'D4-drive-01': 'I’d forgotten what it was like, to go for a drive... without having to get there before somebody shut up shop.',
    'D2-return-01': 'He came back over the same piece of road... the other way, this time.',
    'E3-07': 'We haven’t got it on the tape...',
    'D6-05': 'Fifty-nine... He died at twenty-eight, a few weeks after the last scheduled ferry. There’s a letter in here from Elias.',
    'D6-07': 'I’ve enclosed the reels, as promised. If you use them, please leave the ends on. There’s a good deal of nothing on them... Every so often, you can hear my son asking me if I’m warm enough.',
    'D7-02': 'I’d be warmer, if you’d stop opening the window.',
    'E1-04': 'You’ll laugh...',
    'E1-08': 'Getting up there, yes. Coming down’s lovely... I get the whole bay to myself.',
    'E1-12': 'Because I get through the second one, and on comes that little lamp in your window... Every single time.',
    'E1-15': 'All right... I’ll leave it off.',
    'E3-04': 'I’m sorry... It ought to, shouldn’t it?',
    'E4-03': 'I lose him just here... twice.',
    'E5-03': 'I want him to know I can see him.',
}
SEEDS = {
    "D2-return-01": 151932461,
    "Arthur-full-17": 50573784,
    "A2-west-02": 60251504,
    "A0-01": 83694511,
    "A0-03": 198638802,
    "A0-05": 214100540,
    "A0-07": 178640754,
    "A0-02": 248079291,
    "A0-04": 77257317,
    "A0-06": 146864878,
    "A0-08": 130061102,
    "Clara-full-06": 46709116,
    "D6-07": 234372972,
    "D4-return-01": 100009931,
    "D4-west-01": 213077619,
    "D4-tunnel-01": 61056033,
    "D4-drive-01": 73036175,
    "D4-rain-01": 6283431,
    "E5-02": 81234560,
    "E5-03": 141431837,
    "D7-02": 1990340,
    "D7-04": 256505394,
    "E3-07": 169050908
}


def donor(name):
    if name not in ADDITIONAL:
        return g.reference(name)
    path, digest = ADDITIONAL[name]
    src = g.ROOT/'docs/plans/cinematic-quality/evidence'/path
    g.verify(src, digest)
    return src


def acoustic(cue, actor):
    if cue.startswith('D4-'):
        return 'private'
    if '-full-' in cue and cue.startswith(actor+'-'):
        return 'seat'
    if actor in ('Kit','Mara','Visitor'):
        return 'room'
    if cue.startswith('C2') and actor == 'Jo':
        return 'telephone'
    return 'tape'


def read(voice, ref, line, cache, folder, output, variant):
    cue, role, actor = (line[k] for k in ('id','role','actor'))
    words = DIRECTION.get(cue, line['text'])
    normal = lambda s: s.translate(str.maketrans({'’':"'",'…':'...','“':'','”':''})).strip()
    tokens = lambda s: re.findall("[a-z']+",normal(s).lower())
    if tokens(words) != tokens(line['text']):
        raise ValueError(f'Direction changes script for {cue}')
    words = normal(words)
    # Rewind the same performance, keeping the original grain and breathing.
    keycue = 'A0-03' if cue in ('D5-04','E4-01') else cue
    if cue in ('D5-04','E4-01'):
        assert tokens(words) == tokens(DIRECTION[keycue])[:len(tokens(words))]
        words = DIRECTION[keycue]
    seed = SEEDS.get(keycue, int(sha(keycue.encode())[:7],16)) + variant*131
    direct = .928 if cue == 'D6-07' else CAST[actor][-1]
    available = line['seconds']
    for attempt in range(4):
        take = seed + 173*attempt
        samples, key = v6.raw(voice,ref,words,take,cache)
        # A short question can fire end-of-speech during its vowel. When
        # the decoder tail is still voiced, keep the same seed and roll
        # through release. Never cross-fade a missing syllable to silence.
        if np.max(abs(samples[-round(.02*RATE):])) > .035:
            key = sha((key+'+14-frame-release').encode())
            path = cache/(key+'.wav')
            if not path.exists():
                np.random.seed(take)
                extended = voice.generate(words,str(ref),frames_after_eos=14)
                g.sf.write(path,extended,RATE,subtype='FLOAT')
            samples, rate = g.sf.read(path)
            if rate != RATE or samples.ndim != 1 or not np.isfinite(samples).all():
                raise ValueError(f'Invalid extended audio for {cue}')
        audio = v6.cut(samples)
        # Low decoder tick in the silence before “Every so often” on the
        # selected letter. Apply only to that source and leave the breath.
        if key == '760ffdd738acc00ac381ad76e8a8243291ebeb7fc3865641b42fb4fd7dd9dd82':
            a, b = round(7.49*RATE), round(7.56*RATE)
            audio[a:b] *= np.interp(np.arange(b-a), [0, .02*RATE, .05*RATE, b-a-1], [1, 0, 0, 1])
        if cue == 'D5-04':
            # Lift just the first phrase from the opening, ending in its pause.
            audio = audio[:round(2.42*RATE)]
        length = len(audio)/RATE
        if .22 < length < max(available*1.24,available+.7):
            break
    if not .18 < length <= max(available*1.6, available+1.6):
        raise ValueError(f'Check raw {cue} length {length} / {available}')
    # Preserve natural rhythm, then conform cue windows to decoded durations.
    pace = max(direct,min(1.048,length/available))
    if abs(pace-1) < .01:
        pace = 1
    chain = ['highpass=f=69']
    if pace != 1:
        chain += [f'atempo={pace:.6f}']
    kind = acoustic(cue,actor)
    if kind == 'room':
        chain += ['aecho=0.91:0.92:17|35|54:0.088|0.058|0.027']
    elif kind == 'seat':
        chain += ['aecho=0.92:0.9:7|14:0.061|0.036']
    elif kind == 'tape':
        chain += ['highpass=f=115','lowpass=f=7100','equalizer=f=1650:t=q:w=1:g=1.6']
    elif kind == 'telephone':
        chain += ['highpass=f=225','lowpass=f=3560','equalizer=f=1800:t=q:w=1:g=1.8']
    chain += ['loudnorm=I=-19:TP=-2.4:LRA=9','aresample=24000',
              'afade=t=in:d=0.008','areverse','afade=t=in:d=0.025','areverse']
    # A few onsets are voiced within the first 20 ms of the take. Leave
    # one render frame of air even before the caption-safe fade.
    if cue in ('Arthur-full-06','Arthur-full-11','Arthur-full-13'):
        chain += ['adelay=66:all=1']
    source, dest = folder/(cue+'.wav'), output/(cue+'.mp3')
    g.sf.write(source,audio,RATE,subtype='FLOAT')
    ffmpeg('-i',source,'-af',','.join(chain),'-ac','1','-ar',str(RATE),'-b:a','80k',dest)
    wave, rate = g.sf.read(dest)
    seconds = round(len(wave)/rate,5)
    peak = float(np.max(np.abs(wave)))
    if not (rate==RATE and wave.ndim==1 and seconds>.15 and .025<peak<1):
        raise ValueError(f'Check mastered audio for {cue}')
    print(cue,actor,take,seconds,round(pace,3),flush=True)
    return dict(actor=actor,role=role,text=line['text'],prompt=words,seed=take,raw=key,
                slot=available,delivery=round(pace,5),acoustic=kind,seconds=seconds,
                sha256=sha(dest.read_bytes()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checkout',type=Path)
    parser.add_argument('script',type=Path)
    parser.add_argument('--dest',type=Path,required=True)
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--only',default='.*',help='full cue ID regular expression')
    parser.add_argument('--variant',type=int,default=0)
    args = parser.parse_args()
    lines = json.loads(args.script.read_text())
    if isinstance(lines,dict):
        lines = [dict(id=k,role=v['role'],text=v['text'],actor=v['actor'],seconds=v['slot'])
                 for k,v in lines['clips'].items()]
    assert all(re.fullmatch('[A-Za-z0-9-]+',l['id']) for l in lines)
    assert len(lines) == len({l['id'] for l in lines})
    lines = [l for l in lines if re.fullmatch(args.only,l['id'])]
    assert lines
    g.ort.disable_telemetry_events()
    g.verify(args.checkout/'onnx'/v6.MODEL/'bundle.json',
             'bab643150f437f37df080a710520ff39ed9ebd9a339f8ebdc739f7eddfc28b3f')
    voice = v6.synthesizer(args.checkout.resolve())
    out = args.dest
    out.mkdir(exist_ok=True,parents=True)
    card = out/'v7-cast.json'
    bank = json.loads(card.read_text()) if card.exists() else dict(
        model=v6.MODEL,engine='Kyutai Pocket TTS, ONNX FP32',steps=v6.STEPS,
        source=g.BANK['source'],license=g.BANK['license'],runtime=g.BANK['runtimeSHA256'],
        weights=g.BANK['modelSHA256'],roles={},clips={})
    with tempfile.TemporaryDirectory() as tmp:
        folder = g.OUT = Path(tmp)
        cache = args.cache or folder
        cache.mkdir(exist_ok=True,parents=True)
        for actor in dict.fromkeys(l['actor'] for l in lines):
            name, register, temp, speed = CAST[actor]
            ref = folder/(actor+'-reference.wav')
            ffmpeg('-i',donor(name),'-af',
                   f'asetrate={round(RATE*register)},aresample=24000,atempo={1/register}',ref)
            voice.temperature = temp
            bank['roles'][actor] = dict(reference=name,sha256=sha(ref.read_bytes()),
                                        register=register,temperature=temp,speed=speed)
            for line in lines:
                if line['actor']==actor:
                    bank['clips'][line['id']] = read(voice,ref,line,cache,folder,out,args.variant)
                    temp_card = card.with_suffix('.tmp')
                    temp_card.write_text(json.dumps(bank,indent=2,ensure_ascii=False)+'\n')
                    temp_card.replace(card)


if __name__=='__main__':
    main()
