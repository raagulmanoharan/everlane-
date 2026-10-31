from pathlib import Path
from PIL import Image, ImageStat
import json
root=Path(__file__).resolve().parents[1]
metrics={}
for name in ['bridge-cockpit','bridge-third-person','fade-out','fade-black','recovered']:
    im=Image.open(root/'public/review'/f'repair-{name}.jpg').convert('L')
    crop=im.crop((int(im.width*.2),int(im.height*.2),int(im.width*.8),int(im.height*.6)))
    metrics[name]=ImageStat.Stat(crop).mean[0]
assert metrics['bridge-cockpit']>35 and metrics['bridge-third-person']>35, 'bridge must not black out with bloom enabled'
assert metrics['fade-black']<.1, 'relocation frame must be black'
assert 0<metrics['fade-out']<metrics['recovered'], 'fade must have a visible intermediate state'
assert metrics['recovered']>35, 'scene must return after reset'
report={'passed':True,'meanLuminance':metrics}
(root/'artifacts/driving-capture-pixels.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
