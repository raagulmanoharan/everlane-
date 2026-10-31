"""Read-only Radio Browser discovery. Results require manual source review."""
import concurrent.futures, json, urllib.parse, urllib.request
from pathlib import Path

queries=[('tag', tag) for tag in ['ambient','dark ambient','drone','dream pop','shoegaze','trip hop','soundtrack','experimental','jazz noir','david lynch','twin peaks']]
queries += [('name', name) for name in ['Secret Agent','Slow Focus','Lynch','Twin Peaks','Dark Wave','Radio Schizoid']]
def search(query):
    field,value=query
    params={field:value,'hidebroken':'true','order':'clickcount','reverse':'true','limit':35}
    url='https://de1.api.radio-browser.info/json/stations/search?'+urllib.parse.urlencode(params)
    try:
        request=urllib.request.Request(url,headers={'User-Agent':'Everwild/0.1 radio curation'})
        with urllib.request.urlopen(request,timeout=15) as response: rows=json.load(response)
        return {'field':field,'query':value,'url':url,'stations':rows}
    except Exception as error: return {'field':field,'query':value,'error':str(error),'stations':[]}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: results=list(pool.map(search,queries))
Path('artifacts/radio-mood-discovery.json').write_text(json.dumps(results,indent=2))
for group in results:
    print('\n'+group['field']+'='+group['query']+' '+str(group.get('error','')))
    for row in group['stations'][:18]:
        print(json.dumps({key:row.get(key) for key in ['stationuuid','name','countrycode','tags','codec','url_resolved','homepage']},ensure_ascii=False))
