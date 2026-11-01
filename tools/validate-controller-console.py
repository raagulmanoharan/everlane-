"""Read and validate the portable Blender source after both renders finish.
blender -b --python tools/validate-controller-console.py
"""
import bpy, pathlib, json, math, hashlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/source/controller-console'
results=[]
for mode in ['tilt','touch']:
    source=SOURCE/f'{mode}.blend';bpy.ops.wm.open_mainfile(filepath=str(source))
    scene=bpy.context.scene;report=json.loads((SOURCE/f'{mode}-render.json').read_text())
    assert scene.render.engine=='CYCLES' and scene.cycles.samples>=128
    assert scene.camera.data.type=='ORTHO'
    assert scene['mode']==mode
    meshes=[o for o in scene.objects if o.type=='MESH']
    assert len(meshes)>=25
    for obj in meshes:
        assert all(math.isfinite(c) for v in obj.data.vertices for c in v.co)
    images=[image for image in bpy.data.images if image.type=='IMAGE']
    assert images and all(image.packed_file for image in images)
    fonts=[font for font in bpy.data.fonts if font.name!='Bfont']
    assert all(font.packed_file for font in fonts)
    png=ROOT/'artifacts/controller-console'/f'{mode}.png'
    assert hashlib.sha256(png.read_bytes()).hexdigest()==report['imageSha256']
    results.append({'mode':mode,'meshes':len(meshes),'packedImages':len(images),'packedFonts':len(fonts),'nativeSceneBytes':source.stat().st_size,'nativeSceneSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'render':report})
result={'passed':True,'scope':'Native Blender import, Cycles settings, camera, finite meshes, packed dependencies and matching render hashes. Browser use is checked separately.','scenes':results}
(SOURCE/'validation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
