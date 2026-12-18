"""Draw reproducible samples from the review reel for independent evaluation.
Example: python3 tools/print/sample.py public/review/night-patrol/opening.mp4 session1 7931
"""
import random, sys, json, subprocess, pathlib, secrets
f=sys.argv[1]; name=sys.argv[2]
root=pathlib.Path('artifacts/print/samples')/name
root.mkdir(parents=True,exist_ok=True)
seed=int(sys.argv[3]) if len(sys.argv)>3 else secrets.randbits(32)
rng=random.Random(seed)
cuts=list(map(float,sys.argv[4].split(','))) if len(sys.argv)>4 else [0,2,3.5,5,7,10,12,16,21,24,26,29,34,37]
def encode(args):
 subprocess.run(["ffmpeg","-loglevel","error","-y","-threads","2",*args],check=True)
sample={}
for i,j in enumerate(rng.sample(range(len(cuts)-1),min(len(cuts)-1,7))):
 a,b=cuts[j:j+2]
 t=round(rng.uniform(a+.23,b-.18),2)
 p=root/f'{i+1}_{t:05.2f}.jpg'
 encode(['-ss',str(t),'-i',f,'-vf','crop=iw:trunc(ih*.80/2)*2:0:0,scale=840:-2','-frames:v','1','-q:v','2',str(p)])
 sample[p.name]=t
for i,j in enumerate(rng.sample(range(len(cuts)-1),3)):
 a,b=cuts[j:j+2]
 ln=min(1.28,b-a-.1)
 t=round(rng.uniform(a+.04,b-ln-.02),2)
 p=root/f'{chr(65+i)}_{t:05.2f}.mp4'
 encode(['-ss',str(t),'-i',f,'-t',str(ln),'-vf','crop=iw:trunc(ih*.80/2)*2:0:0,scale=832:-2','-threads','2','-an','-map_metadata','-1','-c:v','libx264','-crf','14',str(p)])
 sample[p.name]=t
 encode(['-i',str(p),'-vf','fps=6.25,scale=335:-2,tile=2x4','-frames:v','1','-q:v','2',str(p.with_suffix('.jpg'))])
(root/'times.json').write_text(json.dumps(sample,indent=2))
print(name,seed,sample)
