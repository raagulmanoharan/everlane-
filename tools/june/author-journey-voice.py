"""Offline Pocket TTS authoring, using local, pinned weights/preset embedding.

Usage: python3 tools/june/author-journey-voice.py BINARY CONFIG VOICE OUTPUT
No model is bundled with the browser. Inputs are pre-downloaded and verified.
"""
import hashlib,json,os,subprocess,sys,time,wave
from pathlib import Path

binary,config,voice,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{JUNE_SPEECH}from'./src/june-lines.js';console.log(JSON.stringify(JUNE_SPEECH))"],text=True))
env={**os.environ,'RAYON_NUM_THREADS':'2'}
files={}
for key,line in lines.items():
    raw=out/(key+'-raw.wav');target=out/(key+'.mp3');started=time.monotonic()
    if not raw.exists():
        subprocess.run([str(binary),'generate','--config',str(config),'--voice',str(voice),'--text',line['text'],'--output-path',str(raw)],env=env,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    # Small loudness correction only: preserve timing, pitch and the original
    # performance. No slowdown, inserted breath, chorus or robotic pitch filter.
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(raw),'-af','highpass=f=65,loudnorm=I=-22:TP=-3:LRA=9','-ar','24000','-ac','1','-c:a','libmp3lame','-b:a','64k',str(target)],check=True)
    meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=sample_rate,channels','-of','json',str(target)],text=True))
    duration=float(meta['format']['duration']);data=target.read_bytes()
    assert duration<=20 and len(data)<=160000 and meta['streams'][0]['channels']==1
    files[key]={'text':line['text'],'duration':duration,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
    print(key,round(duration,2),len(data),'bytes',round(time.monotonic()-started,2),'s authoring',flush=True)
(out/'manifest.json').write_text(json.dumps({'version':'pocket-alba-1','engine':'Pocket TTS Rust 3.3.0 (release v4.0.1)','model':'english_2026-10, official without-voice-cloning weights','voice':'alba, licensed casual preset','processing':'24 kHz mono MP3 64 kbps; 65 Hz highpass; -22 LUFS / -3 dBTP. No pitch or tempo change.','files':files},indent=2)+'\n')
assert sum(f['bytes']for f in files.values())<3*1024*1024
print('DONE',len(files),'clips',sum(f['bytes']for f in files.values()),'bytes',flush=True)
