"""Byte-check the released game bundle, current discovery gallery and licensed annex."""
import concurrent.futures, hashlib, json, pathlib, re, urllib.request
root=pathlib.Path(__file__).resolve().parents[1]
base='https://everwild-exploration.vercel.app/'
def fetch(path):
    with urllib.request.urlopen(urllib.request.Request(base+path,headers={'User-Agent':'Everwild-release-check/2'}),timeout=60) as r:return r.read()
html=(root/'dist/index.html').read_bytes()
assert fetch('')==html,'Published HTML differs from local build'
paths=re.findall(r'(?:src|href)="/(assets/[^"\s]+\.(?:js|css))"',html.decode())
paths+=['review/night-survey.html','assets/landmarks/records.glb','assets/landmarks/LICENSE.txt']
paths+=['review/'+p.name for p in (root/'public/review').glob('survey-*.jpg')]
def check(path):
    remote=fetch(path);local=(root/'dist'/path).read_bytes()
    assert hashlib.sha256(remote).digest()==hashlib.sha256(local).digest(),path+' mismatch'
    return {'path':path,'bytes':len(remote),'matched':True}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:checks=list(pool.map(check,paths))
report={'passed':True,'url':base,'htmlMatched':True,'files':checks}
(root/'artifacts/remote-sites-release.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'passed':True,'filesMatched':len(checks),'url':base}))
