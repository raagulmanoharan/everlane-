"""Offline speech authoring. Run from repo root; pinned tools in README. No inference in the game."""
from pathlib import Path
import os,json,subprocess,hashlib
os.environ['OMP_NUM_THREADS']='2';os.environ['ORT_DISABLE_TELEMETRY']='1'
import onnxruntime as ort
ort.disable_telemetry_events()
from kokoro_onnx import Kokoro
import soundfile as sf
import sys
p,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{JUNE_LINES}from'./src/second-bell-story.js';console.log(JSON.stringify(JUNE_LINES))"],text=True))
for f in json.load(open(Path(__file__).with_name('voice-sources.json'))):
 data=(p/f['name']).read_bytes();assert len(data)==f['bytes'] and hashlib.sha256(data).hexdigest()==f['sha256']
k=Kokoro(str(p/'kokoro-v1.0.onnx'),str(p/'voices-v1.0.bin'))
rhubarb=p/'Rhubarb-Lip-Sync-1.14.0-Linux/rhubarb';rhubarb.chmod(0o755)
files={};cues={}
for i,(key,text) in enumerate(lines.items()):
 rate=[.94,.97,.93,.92,.94,.91][i]
 audio,sr=k.create(text,voice='bf_emma',lang='en-gb',speed=rate,sentence_pause=.50,clause_pause=.15)
 sf.write(str(out/(key+'-raw.wav')),audio,sr)
 subprocess.run(['ffmpeg','-y','-v','error','-i',str(out/(key+'-raw.wav')),'-af','highpass=f=70,lowpass=f=9000,loudnorm=I=-23:TP=-3:LRA=7','-ar','24000','-ac','1',str(out/(key+'.wav'))],check=True)
 subprocess.run(['ffmpeg','-y','-v','error','-i',str(out/(key+'.wav')),'-c:a','libvorbis','-q:a','4',str(out/(key+'.ogg'))],check=True)
 (out/(key+'.txt')).write_text(text)
 subprocess.run([str(rhubarb),'-r','phonetic','-f','json','--threads','2','-d',str(out/(key+'.txt')),'-o',str(out/(key+'.json')),str(out/(key+'.wav'))],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 raw=json.loads((out/(key+'.json')).read_text());cues[key]={'duration':raw['metadata']['duration'],'mouthCues':raw['mouthCues']}
 data=(out/(key+'.ogg')).read_bytes();files[key]={'text':text,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'duration':len(audio)/sr,'speed':rate,'voice':'bf_emma'}
 assert len(data)<100000 and len(audio)/sr<20
 print(key,files[key],flush=True)
(out/'mouth-cues.json').write_text(json.dumps(cues,separators=(',',':'))+'\n')
(out/'provenance.json').write_text(json.dumps({'engine':'kokoro-onnx 0.6.1','model':'Kokoro 82M v1.0','license':'Apache-2.0 model / MIT inference tool','sources':json.load(open(Path(__file__).with_name('voice-sources.json'))),'lipSync':json.load(open(p/'rhubarb-receipt.json')),'processing':'Original fictional text, stock bf_emma voice. Offline 24 kHz mono; sentence/clause pauses, individual line pace; -23 LUFS, high-pass 70 Hz, low-pass 9 kHz; Vorbis quality 4. No pitch shift, imitation or voice cloning.','files':files},indent=2)+'\n')
