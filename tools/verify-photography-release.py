import pathlib, json, hashlib, urllib.request, re, concurrent.futures
base='https://everwild-exploration.vercel.app'
html=urllib.request.urlopen(base+'/', timeout=30).read().decode()
bundle=re.search(r'src="(/assets/index-[^\"]+\.js)"',html).group(1)
local=pathlib.Path('dist/index.html').read_text()
expected=re.search(r'src="(/assets/index-[^\"]+\.js)"',local).group(1)
assert bundle==expected,(bundle,expected)
checks=[(bundle,'dist'+bundle)]+[(path,'public'+path) for path in ['/review/photography.html','/review/instant-finder.jpg','/review/instant-gallery.jpg','/review/finder-reference.png','/review/campuses.html','/assets/landmarks/records.glb']]
css=re.search(r'href="(/assets/index-[^\"]+\.css)"',html).group(1)
checks.append((css,'dist'+css))
def check(pair):
 url,local=pair
 with urllib.request.urlopen(base+url,timeout=45) as r:data=r.read();status=r.status
 expected=pathlib.Path(local).read_bytes()
 assert data==expected,'Live file mismatch: '+url
 return {'path':url,'status':status,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool: result=list(pool.map(check,checks))
report={'passed':True,'url':base,'deployment':'dpl_EH43SfYVQxitaqzEUgvevXfZi1eh','bundle':bundle,'checked':result}
pathlib.Path('artifacts/instant-live-verification.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'passed':True,'bundle':bundle,'filesVerified':len(result)}))
