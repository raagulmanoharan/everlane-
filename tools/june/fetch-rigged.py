"""Explicit offline authoring preparation; never run by the game/build.
python tools/june/fetch-rigged.py /tmp/june-source
Requires Pillow. Pinned Git blob + byte checks precede normalization.
"""
import json,hashlib,sys,urllib.request
from pathlib import Path
from PIL import Image,ImageEnhance
stage=Path(sys.argv[1]);catalog=json.loads(Path(__file__).with_name('rigged-sources.json').read_text());revision=catalog['revision'];base=f'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/{revision}/'
def fetch(path,destination,record):
 destination.parent.mkdir(parents=True,exist_ok=True)
 if not destination.exists():destination.write_bytes(urllib.request.urlopen(base+path,timeout=60).read())
 data=destination.read_bytes();blob=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest();assert len(data)==record['bytes'] and blob==record['gitBlobSha1'],path
 return {**record,'sha256':hashlib.sha256(data).hexdigest()}
files=[fetch('Assets/Avatars/Adults/Female_Adult_07/'+f['path'],stage/'source'/f['path'],f) for f in catalog['files']]
receipt={'source':'Microsoft Rocketbox','revision':revision,'license':'MIT','asset':'Female_Adult_07','files':files};(stage/'source-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
animations=json.loads(Path(__file__).with_name('motion-sources.json').read_text());files=[fetch('Assets/Animations/'+f['folder']+'/'+f['path'],stage/'animations'/f['path'],f) for f in animations]
(stage/'animation-receipt.json').write_text(json.dumps({'source':'Microsoft Rocketbox','revision':revision,'license':'MIT','files':files},indent=2)+'\n')
license_path=stage/'LICENSE.txt'
if not license_path.exists():license_path.write_bytes(urllib.request.urlopen(base+'LICENSE.md',timeout=30).read())
assert b'MIT' in license_path.read_bytes()
normal=stage/'normalized';normal.mkdir(exist_ok=True)
for part in ['body','head']:
 color=Image.open(stage/'source/Textures'/f'f007_{part}_color.tga').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
 if part=='body':color=ImageEnhance.Brightness(ImageEnhance.Color(color).enhance(.70)).enhance(.78)
 color.save(normal/f'{part}-color.jpg',quality=88)
 Image.open(stage/'source/Textures'/f'f007_{part}_normal.tga').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS).save(normal/f'{part}-normal.png')
Image.open(stage/'source/Textures/f007_opacity_color.tga').convert('RGBA').resize((512,512),Image.Resampling.LANCZOS).save(normal/'opacity-color.png')
print('Verified pinned source and prepared web textures:',stage)
