#!/usr/bin/env python3
"""Format conversion of admitted artwork; no resampling or new material design.
Requires the official Khronos KTX Software 4.4.2 tools, Pillow and NumPy.
Writes a candidate beside the originals, with source hashes and quality receipts.
"""
import argparse, hashlib, json, math, pathlib, subprocess, tempfile
from PIL import Image
import numpy as np

ROOT=pathlib.Path(__file__).resolve().parents[2]

def sources():
    result=[]
    for family in ['road-pbr','architecture-pbr']:
        for p in sorted((ROOT/'public/assets'/family).iterdir()):
            if p.suffix not in ['.jpg','.webp']:continue
            channel='normal' if 'normal' in p.stem else 'surface' if 'surface' in p.stem else 'color'
            result.append((p,channel))
    for p in sorted((ROOT/'public/assets/ez-tree-v2').iterdir()):
        if p.suffix not in ['.jpg','.png'] or p.stem=='grass':continue
        channel='normal' if 'NormalGL' in p.stem or 'normal' in p.stem else 'surface' if 'Roughness' in p.stem else 'leaf' if p.suffix=='.png' else 'color'
        result.append((p,channel))
    for name in ['meadow-turf.jpg','stone.jpg','asphalt.jpg','rock-face.jpg','road-gravel.jpg','forest-floor.jpg','shrub-standins.png','forest-impostors.png']:
        result.append((ROOT/'public/assets'/name,'leaf' if name.endswith('.png') else 'color'))
    for p in sorted((ROOT/'public/assets/sad-hill').glob('*.jpg')):
        result.append((p,'normal' if 'normal' in p.stem else 'surface' if 'roughness' in p.stem else 'color'))
    return result

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()

def encode(tool,source,kind,output,color_codec="etc1s"):
    with tempfile.TemporaryDirectory(prefix='everlane-ktx-') as td:
        png=pathlib.Path(td)/'source.png'
        original=Image.open(source).convert('RGBA' if kind=='leaf' else 'RGB')
        original.save(png)  # Lossless container conversion only; original dimensions retained.
        color=kind in ['color','leaf']
        args=[str(tool/'toktx'),'--t2','--genmipmap','--filter','box','--lower_left_maps_to_s0t0','--assign_oetf','srgb' if color else 'linear','--threads','2']
        if kind=='color' and color_codec=='etc1s':args+=['--encode','etc1s','--clevel','2','--qlevel','255']
        else:
            args+=['--encode','uastc','--uastc_quality','3','--zcmp','18']
            if kind not in ['leaf','color']:args+=['--uastc_rdo_l','.4' if kind=='normal' else '.75']
        subprocess.run(args+[str(output),str(png)],check=True,capture_output=True)
        decoded=pathlib.Path(td)/'decoded.png'
        subprocess.run([str(tool/'ktx'),'extract','--transcode','rgba8',str(output),str(decoded)],check=True,capture_output=True)
        candidate=Image.open(decoded).convert(original.mode)
        a=np.asarray(original,dtype=np.float32);b=np.asarray(candidate,dtype=np.float32)
        # KTX extraction honours orientation. Determine whether it returned
        # physical or logical rows and record it; never edit production pixels.
        direct=float(np.mean((a-b)**2));flipped=float(np.mean((a-np.flip(b,axis=0))**2))
        if flipped<direct:b=np.flip(b,axis=0)
        mse=float(np.mean((a[...,:3]-b[...,:3])**2));psnr=99 if mse==0 else 10*math.log10(255**2/mse)
        quality={'rgbPSNRdB':round(psnr,3),'extractionFlipped':flipped<direct}
        if kind=='normal':
            na=a[...,:3]/127.5-1;nb=b[...,:3]/127.5-1
            na/=np.maximum(np.linalg.norm(na,axis=2,keepdims=True),1e-8);nb/=np.maximum(np.linalg.norm(nb,axis=2,keepdims=True),1e-8)
            degrees=np.degrees(np.arccos(np.clip(np.sum(na*nb,axis=2),-1,1)))
            quality.update(normalAngleP95Degrees=float(np.percentile(degrees,95)),normalAngleMeanDegrees=float(degrees.mean()))
        if kind=='leaf':
            aa=a[...,3]>=97;ba=b[...,3]>=97
            quality.update(alphaCoverageChangedFraction=float(np.mean(aa!=ba)),alphaMeanError=float(np.abs(a[...,3]-b[...,3]).mean()))
        levels=1+int(math.log2(max(original.size)));gpuBytes=sum(max(1,math.ceil(max(1,original.width>>i)/4))*max(1,math.ceil(max(1,original.height>>i)/4))*16 for i in range(levels))
        return {'width':original.width,'height':original.height,'levels':levels,'colorSpace':'srgb' if color else 'linear','encoding':color_codec if kind=='color' else 'uastc','gpuBytesBC7':gpuBytes,'rgbaBytesWithMips':sum(max(1,original.width>>i)*max(1,original.height>>i)*4 for i in range(levels)),'quality':quality}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--tools',type=pathlib.Path,required=True);parser.add_argument('--output',type=pathlib.Path,required=True);parser.add_argument('--only');parser.add_argument('--color-codec',choices=['etc1s','uastc'],default='etc1s');args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True);entries={}
    for source,kind in sources():
        url='/'+source.relative_to(ROOT/'public').as_posix()
        if args.only and args.only not in url:continue
        filename=source.relative_to(ROOT/'public/assets').as_posix().replace('/','--')+'.ktx2';output=args.output/filename
        entry=encode(args.tools,source,kind,output,args.color_codec)
        entry.update(file=filename,sourceSha256=digest(source),sha256=digest(output),sourceBytes=source.stat().st_size,encodedBytes=output.stat().st_size,kind=kind)
        entries[url]=entry;print(json.dumps({'source':url,**entry}),flush=True)
        (args.output/'manifest.json').write_text(json.dumps({'version':1,'encoder':'Khronos KTX Software 4.4.2','originalDimensions':True,'entries':entries},indent=2)+'\n')
if __name__=='__main__':main()
