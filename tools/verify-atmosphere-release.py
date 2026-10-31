"""Verify the released bundle and every image used by the atmosphere gallery."""
import concurrent.futures, hashlib, json, pathlib, re, urllib.request
root=pathlib.Path(__file__).resolve().parents[1]
base='https://everwild-exploration.vercel.app/'
def fetch(path):
    with urllib.request.urlopen(urllib.request.Request(base+path,headers={'User-Agent':'Everwild-release-check/3'}),timeout=60) as response:return response.read()
html=(root/'dist/index.html').read_bytes()
assert fetch('')==html,'Published HTML differs from the local build'
paths=re.findall(r'(?:src|href)="/(assets/[^"\s]+\.(?:js|css))"',html.decode())
paths+=['review/atmosphere.html']
paths+=['review/'+p.name for p in (root/'public/review').glob('atmosphere-*.jpg')]
def check(path):
    remote=fetch(path);local=(root/'dist'/path).read_bytes()
    assert hashlib.sha256(remote).digest()==hashlib.sha256(local).digest(),path+' mismatch'
    return {'path':path,'bytes':len(remote),'matched':True}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:checks=list(pool.map(check,paths))
(root/'artifacts/atmosphere-release.json').write_text(json.dumps({'passed':True,'url':base,'htmlMatched':True,'files':checks},indent=2)+'\n')
print(json.dumps({'passed':True,'filesMatched':len(checks),'url':base}))
