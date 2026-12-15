"""Fetch the pinned MIT source to staging and prepare its cloth textures.
Usage: python3 fetch.py SOURCE_DIR NORMALIZATION_OUTPUT_DIR
"""
import concurrent.futures,hashlib,json,sys,urllib.request
from pathlib import Path
from PIL import Image,ImageOps
source,output=map(Path,sys.argv[1:]);source.mkdir(parents=True,exist_ok=True);output.mkdir(parents=True,exist_ok=True)
revision='0943055db6ec570bcef9f2c8b41c9e5467c808f9'
root='https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/'+revision+'/'
base='Assets/Avatars/Adults/Male_Adult_07/'
files={
  "Export/Male_Adult_07.fbx": "acad3095ae886a583ec5f30878123b933f2cd5f24030c4bcddc000113a75c0cb",
  "Textures/m013_body_color.tga": "60aa05b5c4bca75696619faba64e9601eb8ad13911b0ae5c541ef420a830f268",
  "Textures/m013_body_normal.tga": "546063ddc69ae30707f241df15986220d03458508266df41c87df30e1831b8a5",
  "Textures/m013_head_color.tga": "a3db4a4013f39b2e38f307588b5353398e08b6fa017f5e2554287be19f454789",
  "Textures/m013_head_normal.tga": "6ad892bd8b044b53a0ab94cdb11a0afcfdacacba08003e7425c185347ea7dd2a",
  "Textures/m013_opacity_color.tga": "d5b075decc3904150c0af6afabae65bd66ceb8a5c6b192e93557e094f9af605d"
}
def fetch(name,expected=None):
    target=source/name
    if target.exists():data=target.read_bytes()
    else:
        data=urllib.request.urlopen(root+(base if expected else '')+name,timeout=60).read()
        if expected:assert hashlib.sha256(data).hexdigest()==expected
        target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
    if expected:assert hashlib.sha256(data).hexdigest()==expected
    return {'path':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:roster=list(pool.map(lambda item:fetch(*item),files.items()))
fetch('LICENSE.md')
(source/'source-receipt.json').write_text(json.dumps({'source':'microsoft/Microsoft-Rocketbox','revision':revision,'asset':'Male_Adult_07','license':'MIT','files':roster},indent=2))
# Offline material bake. Preserve authored skin/cloth normals and the hair cutout.
for part in ['body','head','opacity']:
    for kind in (['color'] if part=='opacity' else ['color','normal']):
        image=Image.open(source/f'Textures/m013_{part}_{kind}.tga')
        limit=1024 if part=='body' or (part=='head' and kind=='color') else 512
        image.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        if part=='opacity':
            image.convert('RGBA').save(output/'hair.png')
        else:
            image=image.convert('RGB')
            image.save(output/f'{part}-{kind}.jpg',quality=92,subsampling=0)
            if part=='body' and kind=='color':
                # Preserve hand folds in the original UVs on the leather surface.
                luma=ImageOps.grayscale(image)
                ImageOps.colorize(luma,'#0c0a09','#66503e').save(output/'gloves.jpg',quality=90)
print(json.dumps({'stagedSource':str(source),'textureOutput':str(output),'revision':revision}))
