"""Fetch the pinned MIT source to staging and prepare its cloth textures.
Usage: python3 fetch.py SOURCE_DIR NORMALIZATION_OUTPUT_DIR
"""
import concurrent.futures,hashlib,json,sys,urllib.request
from pathlib import Path
from PIL import Image,ImageOps
source,output=map(Path,sys.argv[1:]);source.mkdir(parents=True,exist_ok=True);output.mkdir(parents=True,exist_ok=True)
revision='0943055db6ec570bcef9f2c8b41c9e5467c808f9'
root='https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/'+revision+'/'
base='Assets/Avatars/Adults/Male_Adult_18/'
files={
 'Export/Male_Adult_18.fbx':'94bc6fb7efcdf7acad06c6a6b90910e0a58446df6beae578e1ceb35585d85306',
 'Textures/m023_body_color.tga':'b47dc98ae870bad036d658a1c732faf026f219eaab488317644f970184d8e7f9',
 'Textures/m023_body_normal.tga':'dd2165f38a6c6a22d47f017f04a3980775e4365e703bc2dc24521deec581d834',
 'Textures/m023_body_specular.tga':'4048113f04e1f2981c14bb6d4a7385ce1be192261723ae56e7bf08a49e94b2dc'}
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
fetch('LICENSE.md');fetch('README.md')
(source/'source-receipt.json').write_text(json.dumps({'source':'microsoft/Microsoft-Rocketbox','revision':revision,'asset':'Male_Adult_18','license':'MIT','files':roster},indent=2))
image=Image.open(source/'Textures/m023_body_color.tga').convert('RGB');image.thumbnail((1024,1024));luma=ImageOps.grayscale(image)
black=luma.point(lambda v:int(v*.13))
Image.merge('RGB',(black,black,black)).save(output/'driver-cloth.jpg',quality=92)
normal=Image.open(source/'Textures/m023_body_normal.tga').convert('RGB');normal.thumbnail((1024,1024));normal.save(output/'driver-cloth-normal.png')
print(json.dumps({'stagedSource':str(source),'textureOutput':str(output),'revision':revision}))
