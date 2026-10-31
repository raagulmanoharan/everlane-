"""Verify live broadcaster bytes decode; keep no broadcast recordings on disk."""
import concurrent.futures, json, subprocess, time
from pathlib import Path
import urllib.request, ssl

stations=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {RADIO_STATIONS} from './src/radio-stations.js';console.log(JSON.stringify(RADIO_STATIONS))"]))
def check(station):
    result={'name':station['name'],'country':station['country'],'url':station['url']}
    try:
        started=time.monotonic()
        request=urllib.request.Request(station['url'],headers={'User-Agent':'Everwild/0.1 source verification','Icy-MetaData':'0'})
        with urllib.request.urlopen(request,timeout=12,context=ssl.create_default_context()) as response:
            if not response.geturl().startswith('https:'): raise ValueError('Insecure stream redirect')
            chunks=[]
            while True:
                chunk=response.read(8192)
                if not chunk: break
                chunks.append(chunk)
                if sum(map(len,chunks))>=65536 or time.monotonic()-started>12: break
            payload=b''.join(chunks)
        decoded=subprocess.run(['ffmpeg','-hide_banner','-v','error','-i','pipe:0','-t','1','-ac','1','-ar','12000','-f','s16le','pipe:1'],input=payload,capture_output=True,timeout=12)
        result.update(status=response.status,contentType=response.headers.get('content-type'),bytesRead=len(payload),decodedSamples=len(decoded.stdout)//2,decoderCode=decoded.returncode,seconds=round(time.monotonic()-started,2))
        result['passed']=decoded.returncode==0 and len(decoded.stdout)>=12000
        if not result['passed']: result['error']=decoded.stderr.decode()[:500]
    except Exception as error: result.update(passed=False,error=str(error))
    print(json.dumps(result),flush=True)
    return result
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: results=list(pool.map(check,stations))
Path('artifacts/radio-live-decode.json').write_text(json.dumps({'tlsVerification':True,'recordingsStored':False,'stations':results},indent=2))
