"""Package current recordings for listening review. The reel shortens silences."""
import json,subprocess,sys,shutil
from pathlib import Path
out=Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts/june-journey-review');out.mkdir(parents=True,exist_ok=True)
root=Path('public/assets/second-bell/journey-voice');manifest=json.loads((root/'manifest.json').read_text())
ids=['pickup-0','memory-0','windows-0','windows-1','apology-0','apology-1','good-0','good-1','parting-0']
rows=[];offset=0;inputs=[];filters=[]
for i,key in enumerate(ids):
 f=manifest['files'][key];source=root/(key+'.mp3');shutil.copyfile(source,out/source.name)
 rows.append({'id':key,'text':f['text'],'startSeconds':round(offset,3),'durationSeconds':f['duration'],'file':source.name})
 offset+=f['duration']+1.5;inputs+=['-i',str(source)];filters.append(f'[{i}:a]lowpass=f=9500,volume=0.78,apad=pad_dur=1.5[a{i}]')
filters.append(''.join(f'[a{i}]'for i in range(len(ids)))+f'concat=n={len(ids)}:v=0:a=1[out]')
subprocess.run(['ffmpeg','-y','-loglevel','error',*inputs,'-filter_complex',';'.join(filters),'-map','[out]','-c:a','libmp3lame','-b:a','96k',str(out/'june-listening-review.mp3')],check=True)
(out/'dialogue.json').write_text(json.dumps({'kind':'Actual packaged Pocket TTS recordings with production low-pass/gain, isolated listening review. No live AI replies. Human naturalness/acting approval pending.','gapSeconds':1.5,'durationSeconds':offset,'lines':rows},indent=2)+'\n')
print(json.dumps({'lines':len(rows),'seconds':round(offset,2),'output':str(out)}))
