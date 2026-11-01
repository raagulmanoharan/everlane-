"""Validate and seal the fitted driver; admit only the verified package bytes.

This local fallback uses Blender and direct GLB/hash checks because the
optional game-dev executable is not installed in the cloud environment.
"""
import argparse,hashlib,io,json,shutil,struct
from pathlib import Path
from PIL import Image,ImageChops

parser=argparse.ArgumentParser()
parser.add_argument('--source',type=Path,required=True)
parser.add_argument('--normalized',type=Path,required=True)
parser.add_argument('--package',type=Path,required=True)
parser.add_argument('--destination',type=Path)
parser.add_argument('--version',default='1.0.1')
parser.add_argument('--replace-version',help='Only replace a verified package with this exact old version')
args=parser.parse_args()
digest=lambda data:hashlib.sha256(data).hexdigest()

def validate(path):
    data=path.read_bytes();magic,version,size=struct.unpack_from('<III',data)
    assert magic==0x46546c67 and version==2 and size==len(data)
    assert len(data)<2*1024*1024,'Driver exceeds the 2 MiB transfer budget'
    n=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+n]);binary=data[28+n:]
    assert all('uri' not in b for b in doc['buffers'])
    assert all('bufferView' in image and 'uri' not in image for image in doc['images'])
    assert len(doc['skins'])==1 and len(doc['skins'][0]['joints'])<=64
    assert not doc.get('animations'),'The fitted driver uses its bind pose and bounded steering IK'
    assert {n.get('name') for n in doc['nodes'] if 'mesh' in n}=={'Driver_Body','Driver_Hood','Driver_FaceCover'}
    assert all('m023_head' not in m.get('name','').lower() for m in doc['materials'])
    cloth_images=set()
    for material in doc['materials']:
        assert material.get('alphaMode','OPAQUE')=='OPAQUE'
        pbr=material['pbrMetallicRoughness'];factor=pbr.get('baseColorFactor',[1,1,1,1])
        assert max(factor[:3])-min(factor[:3])<1e-6,'Driver materials must be neutral black'
        assert pbr.get('metallicFactor',1)==0 and pbr.get('roughnessFactor',1)>=.9
        if 'baseColorTexture' in pbr:cloth_images.add(doc['textures'][pbr['baseColorTexture']['index']]['source'])
        else:assert max(factor[:3])<=.004,'Mask and gloves must be black'
    triangles=sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives'])
    assert triangles<=8000
    images=[]
    max_albedo=0
    for index,image in enumerate(doc['images']):
        view=doc['bufferViews'][image['bufferView']];start=view.get('byteOffset',0)
        with Image.open(io.BytesIO(binary[start:start+view['byteLength']])) as texture:
            assert max(texture.size)<=1024;images.append(list(texture.size))
            if index in cloth_images:
                r,g,b=texture.convert('RGB').split()
                assert ImageChops.difference(r,g).getextrema()[1]<=1 and ImageChops.difference(r,b).getextrema()[1]<=1,'Clothing must have no color tint'
                max_albedo=max(max_albedo,r.getextrema()[1],g.getextrema()[1],b.getextrema()[1])
    assert max_albedo<=36,'Clothing albedo is too bright for black fabric'
    return {'passed':True,'bytes':len(data),'triangles':triangles,'bones':len(doc['skins'][0]['joints']),'images':images,'selfContained':True,'faceGeometryRemoved':True,'appearance':'all-black','maxClothAlbedoByte':max_albedo,'opaqueMaskAndGloves':True}

def verify(root):
    manifest=json.loads((root/'manifest.json').read_text())
    actual={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p.name!='manifest.json'}
    assert actual==set(manifest['files']),'The package file roster changed'
    for name,record in manifest['files'].items():
        p=root/name;assert not p.is_symlink();data=p.read_bytes()
        assert len(data)==record['bytes'] and digest(data)==record['sha256'],name
    # Older packages can be verified for replacement without imposing the new
    # appearance policy on their previously sealed asset bytes.
    return manifest

if not args.package.exists():
    validation=validate(args.normalized/'model.glb')
    normalization=json.loads((args.normalized/'normalization.json').read_text())
    assert normalization['sourceFaceRemoved'] and normalization['covered']
    source=json.loads((args.source/'source-receipt.json').read_text())
    for record in source['files']:
        assert digest((args.source/record['path']).read_bytes())==record['sha256']
    license_text=(args.source/'LICENSE.md').read_text();assert 'MIT License' in license_text and '2020 Microsoft' in license_text
    args.package.mkdir(parents=True)
    shutil.copy2(args.normalized/'model.glb',args.package/'model.glb')
    (args.package/'LICENSE.txt').write_text(license_text)
    (args.package/'validation.json').write_text(json.dumps(validation,indent=2)+'\n')
    provenance={**source,'normalization':normalization,'pipeline':'Blender 4.3.2; local GLB inspection and closed SHA-256 roster; no paid generation',
      'modifications':['source face, eyes and neck geometry removed','opaque black full-face mask without eye openings','black gloves extending under sleeve cuffs','neutral black hoodie, trousers and shoes','seated pose fitted to the right-hand-drive sedan','52-bone rig retained for bounded steering IK'],
      'scriptSha256':digest((Path(__file__).parent/'prepare.py').read_bytes())}
    (args.package/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
    files={p.name:{'bytes':p.stat().st_size,'sha256':digest(p.read_bytes())} for p in sorted(args.package.iterdir())}
    manifest={'schema':'everwild.asset-package/v1','name':'anonymous-driver','version':args.version,'license':'MIT','files':files}
    (args.package/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')

manifest=verify(args.package)
validate(args.package/'model.glb')
print(json.dumps({'verified':True,'package':str(args.package),'destination':str(args.destination) if args.destination else None,'validation':json.loads((args.package/'validation.json').read_text())}))
if args.destination:
    assert not args.destination.is_symlink()
    if args.destination.exists():
        previous=verify(args.destination)
        if previous!=manifest:
            assert args.replace_version and previous['version']==args.replace_version and previous['name']==manifest['name'],'Refusing to overwrite a different package'
            assert set(previous['files'])==set(manifest['files']),'Replacement must preserve the closed file roster'
            shutil.copytree(args.package,args.destination,dirs_exist_ok=True)
    else:shutil.copytree(args.package,args.destination)
    verify(args.destination)
    print(json.dumps({'admitted':str(args.destination),'manifestSha256':digest((args.destination/'manifest.json').read_bytes())}))
