import urllib.request,hashlib,json,re,concurrent.futures
from pathlib import Path
base='https://everwild-exploration.vercel.app'
def fetch(path):
 with urllib.request.urlopen(base+'/'+path,timeout=40) as r:return r.read()
html=fetch('').decode();script=re.search(r'type="module"[^>]+src="([^"]+)"',html).group(1)
assert script=='/assets/index-E7oz6KhB.js',script
paths=['dist'+script,'dist/assets/botanical-worker-B0V2cNR7.js']+[str(p) for p in Path('public/assets/ez-tree-v2').glob('*') if p.is_file()]+[str(p) for p in Path('public/review').glob('ez-fidelity*')]
def check(path):
 urlpath=path.split('/',1)[1];actual=fetch(urlpath);expected=Path(path).read_bytes()
 assert hashlib.sha256(actual).digest()==hashlib.sha256(expected).digest(),urlpath
 return {'path':urlpath,'bytes':len(actual),'sha256':hashlib.sha256(actual).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:results=list(ex.map(check,paths))
report={'passed':True,'url':base,'bundle':script,'files':results};Path('artifacts/ez-live-assets.json').write_text(json.dumps(report,indent=2));print(json.dumps({'passed':True,'verifiedFiles':len(results),'bundle':script}))
