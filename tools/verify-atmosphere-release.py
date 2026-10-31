"""Verify the released bundle and every image used by the atmosphere gallery."""
import concurrent.futures, hashlib, json, pathlib, re, sys, urllib.request
root=pathlib.Path(__file__).resolve().parents[1]
base='https://everwild-exploration.vercel.app/'
def fetch(path):
    with urllib.request.urlopen(urllib.request.Request(base+path,headers={'User-Agent':'Everwild-release-check/3'}),timeout=60) as response:return response.read()
html=(root/'dist/index.html').read_bytes()
assert fetch('')==html,'Published HTML differs from the local build'
paths=re.findall(r'(?:src|href)="/(assets/[^"\s]+\.(?:js|css))"',html.decode())
review=sys.argv[1] if len(sys.argv)>1 else 'atmosphere'
assert re.fullmatch('[a-z-]+',review)
paths+=['review/'+review+'.html']
gallery=(root/'public/review'/(review+'.html')).read_text()
paths+=['review/'+name for name in sorted(set(re.findall(r'(?:src|data-image)="([a-z0-9-]+\.jpg)"',gallery)))]
paths=sorted(set(paths+['assets/'+p.name for p in (root/'dist/assets').glob('*.js')]))
def check(path):
    remote=fetch(path);local=(root/'dist'/path).read_bytes()
    assert hashlib.sha256(remote).digest()==hashlib.sha256(local).digest(),path+' mismatch'
    return {'path':path,'bytes':len(remote),'matched':True}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:checks=list(pool.map(check,paths))
(root/'artifacts'/(review+'-release.json')).write_text(json.dumps({'passed':True,'url':base,'htmlMatched':True,'files':checks},indent=2)+'\n')
print(json.dumps({'passed':True,'filesMatched':len(checks),'url':base}))
