#!/usr/bin/env python3
"""Select quality-qualified, original-size KTX conversions. No artwork edits.
This writes an opt-in candidate catalog; native view/adapter checks remain required.
"""
import argparse,hashlib,json,pathlib,shutil
ROOT=pathlib.Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser();p.add_argument('candidate',type=pathlib.Path);args=p.parse_args()
m=json.loads((args.candidate/'manifest.json').read_text());accepted={};rejected={}
for url,e in m['entries'].items():
 q=e['quality'];reasons=[]
 if q['rgbPSNRdB']<38:reasons.append('RGB PSNR below 38 dB')
 if q.get('normalAngleP95Degrees',0)>2:reasons.append('Normal p95 angular error above 2 degrees')
 if q.get('alphaCoverageChangedFraction',0)>.0025:reasons.append('Alpha coverage changed over 0.25 percent')
 if e['encodedBytes']>e['sourceBytes']*1.8:reasons.append('Per-map download growth above 80 percent')
 if reasons:rejected[url]=reasons;continue
 src=ROOT/'public'/url.lstrip('/');candidate=args.candidate/e['file']
 if hashlib.sha256(src.read_bytes()).hexdigest()!=e['sourceSha256'] or hashlib.sha256(candidate.read_bytes()).hexdigest()!=e['sha256']:raise RuntimeError('Source/candidate changed: '+url)
 accepted[url]={**e,'file':e['sha256']+'.ktx2'}
asset_root='/assets/compressed-textures';target=ROOT/'public'/asset_root.lstrip('/');target.mkdir(parents=True,exist_ok=True)
for url,e in accepted.items():
 output=target/e['file']
 if output.exists() and hashlib.sha256(output.read_bytes()).hexdigest()!=e['sha256']:raise RuntimeError('Immutable file changed')
 shutil.copyfile(args.candidate/m['entries'][url]['file'],output)
catalog={'version':1,'root':asset_root,'entries':accepted}
(ROOT/'src/render/compressed-textures.json').write_text(json.dumps(catalog,indent=2)+'\n')
report={'kind':'Offline admission thresholds; native presentation acceptance is separate','accepted':len(accepted),'rejected':rejected,'sourceBytes':sum(e['sourceBytes']for e in accepted.values()),'encodedBytes':sum(e['encodedBytes']for e in accepted.values()),'rgbaBytesWithMips':sum(e['rgbaBytesWithMips']for e in accepted.values()),'estimatedBC7BytesWithMips':sum(e['gpuBytesBC7']for e in accepted.values())}
(args.candidate/'admission.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report))
