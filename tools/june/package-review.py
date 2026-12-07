"""Package the current six spoken lines for phone review; no synthesis."""
import json, subprocess, sys
from pathlib import Path
out=Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts/june-cycle-review');out.mkdir(parents=True,exist_ok=True)
lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {JUNE_LINES} from './src/second-bell-story.js'; process.stdout.write(JSON.stringify(JUNE_LINES));"],text=True))
titles=['Pickup','Settling into the seat','Homesickness','The bell','Her father','Parting']
root=Path('public/assets/second-bell/voice');rows=[];offset=0;inputs=[];filters=[]
for i,((key,text),title) in enumerate(zip(lines.items(),titles)):
 source=root/(key+'.ogg');duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(source)],text=True))
 destination=out/(key+'.mp3')
 subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(source),'-af','lowpass=f=7200,volume=0.78','-ar','48000','-c:a','libmp3lame','-b:a','128k',str(destination)],check=True)
 rows.append({'id':key,'title':title,'text':text,'startSeconds':round(offset,3),'durationSeconds':duration,'file':destination.name})
 offset+=duration+1.5;inputs+=['-i',str(source)];filters.append(f'[{i}:a]lowpass=f=7200,volume=0.78,aresample=48000,apad=pad_dur=1.5[a{i}]')
filters.append(''.join(f'[a{i}]' for i in range(6))+'concat=n=6:v=0:a=1[out]')
subprocess.run(['ffmpeg','-y','-loglevel','error',*inputs,'-filter_complex',';'.join(filters),'-map','[out]','-c:a','libmp3lame','-b:a','128k',str(out/'all-dialogue.mp3')],check=True)
(out/'dialogue.json').write_text(json.dumps({'kind':'Existing game voice clips, production low-pass/gain, isolated audition; no live AI responses.','gapSeconds':1.5,'durationSeconds':offset,'lines':rows},indent=2)+'\n')
print(json.dumps({'lines':len(rows),'seconds':round(offset,2),'output':str(out)}))
# When the diagnostic capture is present, mux only the actual pickup line at
# its captured facial-cue time. This does not change, interpolate or retime frames.
report_path=out/'report.json'
if report_path.exists():
 report=json.loads(report_path.read_text());assert report['passed'] and report['fps']==24 and report['cycle']['done']
 duration=report['frames']/report['fps'];voice_start=next(e['time'] for e in report['cycle']['events'] if e['name']=='pickup voice')
 def stamp(t):
  ms=round(t*1000);h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000);return f'{h:02}:{m:02}:{s:02},{ms:03}'
 subtitle=out/'cycle-dialogue.srt';subtitle.write_text(f"1\n{stamp(voice_start)} --> {stamp(voice_start+rows[0]['durationSeconds'])}\n{rows[0]['text']}\n\n")
 subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-i',str(out/'%04d.png'),'-i',str(root/'pickup.ogg'),'-i',str(subtitle),'-filter_complex',f'[1:a]lowpass=f=7200,volume=0.78,adelay={round(voice_start*1000)},apad=whole_dur={duration}[voice]','-map','0:v','-map','[voice]','-map','2:s','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-c:s','mov_text','-metadata:s:s:0','language=eng','-t',str(duration),'-movflags','+faststart',str(out/'full-cycle.mp4')],check=True)
 print(json.dumps({'videoSeconds':duration,'frames':report['frames'],'voiceStart':voice_start}))
