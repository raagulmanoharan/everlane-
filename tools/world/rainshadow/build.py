"""Create an isolated revision from the last shipped county. Run finish.mjs
before validating or selecting this atlas. Requires Python, numpy and scipy."""
from pathlib import Path
from hashlib import sha256
from argparse import ArgumentParser
import json
import gzip

import numpy as np
from realign import realign, runs
from peninsula import waters, build_routes
from land import landform, planning

BASE='b3d406261ae18f23895fc33fe0d1862efa112001d65976c0bdd6696fd0e0e86c'

def encode(obj):
    return json.dumps(obj,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()

def build(workspace):
    public=Path('public').resolve()
    root=public/'world/releases'/BASE
    out=workspace/'atlas'
    if public in out.resolve().parents or out.resolve()==public or out.is_symlink():
        raise ValueError('Use an isolated workspace outside public')
    if not (workspace/'origin.json').exists():
        raise ValueError('Initialise the atlas workspace first')
    origin=json.loads((workspace/'origin.json').read_text())
    if not origin['assetRoot'].endswith(BASE):
        raise ValueError('Start with the published b3d40626 release')
    m=json.load(gzip.open(root/'manifest.json.gz'))
    sites=json.loads((root/'sites.json').read_text())
    trunk=np.fromfile(root/'trunk.bin','<f4').reshape(-1,3)
    terrain=np.fromfile(root/'terrain.bin','<f4')
    parts=[gzip.decompress((root/f).read_bytes()) for f in m['buffers']['roads']]
    points=np.frombuffer(b''.join(parts),'<f4').reshape(-1,8).copy()
    assert sha256(points).hexdigest()==m['sha256']
    roads={r['id']:r for r in m['roads']}
    channels=waters()
    links=list(build_routes(roads,points,channels))
    m['rivers'].extend(channels)
    changed=realign(m,points,terrain,trunk,sites,[row[-1] for row in links])
    for e in m['graph']:
        if e['road'] in roads:e['length']=roads[e['road']]['length']
    forks=[]
    for key,title,first,last,merging,p in links:
        start=len(points)
        road='peninsula-'+key
        source=roads[first]['connections'][0]['node']
        target=roads[last]['connections'][0]['node']
        length=p[-1,3]
        spans=[{'from':p[i,3],'to':p[j,3],'reason':'tidal-inlet' if key=='sound' else 'tributary'}
               for i,j in runs(p[:,6].astype(int)&4!=0)]
        assert len(spans)==2
        m['roads'].append(dict(id=road,name=title,parent=road,kind='county',urban=False,
            width=7.6,speed=16,surface='asphalt',expanded=True,start=start,count=len(p),
            connections=[dict(node=source,s=0),dict(node=target,s=length)],length=length,
            engineeredSpans=spans))
        m['graph'].append({'id':road+':1','road':road,'from':source,'to':target,'length':length})
        # Keep the joining surfaces and the clear area before each split
        # free of guardrails. Yellow edge paint resumes past the taper.
        for name,reverse in [(first,False),(merging,merging!=last)]:
            r=roads[name]
            pos=r['start']+r['count']-14 if reverse else r['start']
            flags=points[pos:pos+13,6]
            flags[:]=flags.astype(int)|24
        forks.append(dict(id=road,entry=first,exit=merging,reverse=merging!=last))
        points=np.concatenate((points,p.astype('<f4')))
    print('Refit',len(changed),'corridors, added',len(forks),'links',flush=True)
    landform(m,points,terrain,trunk,sites)
    edits=planning(m)
    (workspace/'inputs/parcel-edits.json').write_bytes(encode(edits))
    m['peninsula']=dict(base='/world/releases/'+BASE,changed=changed,links=forks,
        water=[r['id'] for r in channels],vacant=len(edits['remove']))
    m['statistics']['roadKilometres']=(sum(r['length'] for r in m['roads'])+m['trunk']['maxZ']-m['trunk']['minZ'])/1000
    m['sha256']=sha256(points).hexdigest()
    m['pointFloats']=points.size
    data=points.tobytes()
    offset=0
    for name,part in zip(m['buffers']['roads'],parts):
        (out/name).write_bytes(gzip.compress(data[offset:offset+len(part)],compresslevel=6,mtime=0))
        offset+=len(part)
    add='peninsula-roads.bin.gz'
    (out/add).write_bytes(gzip.compress(data[offset:],compresslevel=9,mtime=0))
    m['buffers']['roads'].append(add)
    terrain.tofile(out/'terrain.bin')
    (out/'manifest.json.gz').write_bytes(gzip.compress(encode(m),compresslevel=6,mtime=0))
    print(m['statistics']['roadKilometres'],'km;',m['peninsula']['vacant'],'vacant lots')

if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('--workspace',required=True,type=Path)
    build(parser.parse_args().workspace.resolve())
