"""Offline stock synthetic performance. Run from repo with the Kokoro inputs in tools/june/voice-sources.json."""
from pathlib import Path
import json,hashlib,subprocess,sys,os
os.environ['OMP_NUM_THREADS']='2'
from kokoro_onnx import Kokoro
import soundfile as sf
p,out=map(Path,sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
sources=json.loads(Path('tools/june/voice-sources.json').read_text())
for f in sources: assert hashlib.sha256((p/f['name']).read_bytes()).hexdigest()==f['sha256']
k=Kokoro(str(p/sources[0]['name']),str(p/sources[1]['name']))
actor=k.get_voice_style('bm_george')*.81+k.get_voice_style('bm_daniel')*.19
lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {HOME_LINES} from './src/homecoming-script.js';console.log(JSON.stringify(HOME_LINES))"]))
files={}
for line,take,pace in zip(lines,['Going towards Dunnitch?', 'God, I haven’t been in one of these in years.', 'Do you ever miss a place, while you’re still there?', 'I used to sit in my kitchen, looking out at the garden... and feel terribly homesick.', 'Never understood that.'],[.94,.92,.88,.88,.98]):
    name=line['id']
    wav=p/(name+'.wav');mp3=out/(name+'.mp3')
    data,sr=k.create(take,voice=actor,lang='en-gb',speed=pace,sentence_pause=.55,clause_pause=.18)
    sf.write(wav,data,sr)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(wav),'-af','highpass=f=70,lowpass=f=9300,loudnorm=I=-22:TP=-3:LRA=8','-ar','24000','-ac','1','-b:a','80k',str(mp3)],check=True)
    files[name]={'text':line['text'],'reading':take,'pace':pace,'seconds':round(len(data)/sr,3),'sha256':hashlib.sha256(mp3.read_bytes()).hexdigest()}
    print(name,files[name]['seconds'],flush=True)
(out/'voice.json').write_text(json.dumps({'engine':'Kokoro 82M v1.0 (Apache-2.0), kokoro-onnx 0.6.1 (MIT), CPU','voice':'Stock bm_george 81% and bm_daniel 19%. Synthetic, offline. Dunwich pronounced as in Suffolk.','files':files,'sources':sources},indent=2,ensure_ascii=False)+'\n')
