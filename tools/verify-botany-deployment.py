import concurrent.futures, hashlib, json, pathlib, re, urllib.request, time
base='https://everwild-exploration.vercel.app'
html=urllib.request.urlopen(base+'/?verify=botany-'+str(time.time()),timeout=60).read().decode()
assert '/assets/index-BQvoMUd0.js' in html, 'Alias still serves another build'
paths=[(p,'/'+str(p.relative_to('dist'))) for p in pathlib.Path('dist/assets').glob('*') if p.name in ['index-BQvoMUd0.js','botanical-worker-CKlAcQ5E.js','index-jLCVx7Yu.css']]
paths += [(p,'/'+str(p.relative_to('public'))) for p in pathlib.Path('public/assets/ez-tree').glob('*')]
paths += [(pathlib.Path('public/review/botany.html'),'/review/botany.html')]
paths += [(pathlib.Path('public/review')/n,'/review/'+n) for n in re.findall(r'<img[^>]+src="([^"]+)"',pathlib.Path('public/review/botany.html').read_text())]
def verify(entry):
 p,url=entry
 with urllib.request.urlopen(base+url,timeout=60) as r: body=r.read();status=r.status
 assert body==p.read_bytes(),url
 return {'path':url,'status':status,'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool: checked=list(pool.map(verify,paths))
report={'passed':True,'url':base,'bundle':'index-BQvoMUd0.js','checked':checked}
pathlib.Path('artifacts/botany-live-assets.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'passed':True,'assets':len(checked),'bundle':report['bundle']}))
