import * as THREE from 'three';

// QA only: geometric ray hits are supporting evidence, not a claim about
// final pixels. Alpha tests, wind displacement and proxy discard run on GPU.
export function pickScenePixels(scene,camera,pixels,width,height){
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const objects=[];
  scene.traverseVisible(object=>{
    if(object.isMesh&&!object.isInstancedMesh&&!object.geometry?.isInstancedBufferGeometry)objects.push(object);
  });
  const ray=new THREE.Raycaster(),uv=new THREE.Vector2();
  return pixels.map(([x,y])=>{
    ray.setFromCamera(uv.set((x+.5)/width*2-1,1-(y+.5)/height*2),camera);
    const hits=ray.intersectObjects(objects,false).slice(0,12).map(hit=>{
      const object=hit.object,material=Array.isArray(object.material)?object.material[hit.face?.materialIndex||0]:object.material;
      return {name:object.name,parent:object.parent?.name,distance:hit.distance,point:hit.point.toArray(),face:hit.faceIndex,
        material:material?.name,type:material?.type,transparent:material?.transparent,alphaTest:material?.alphaTest,
        proxyOwner:object.geometry.attributes.proxyOwner&&hit.face?[
          object.geometry.attributes.proxyOwner.getX(hit.face.a),object.geometry.attributes.proxyOwner.getY(hit.face.a)]:null};
    });
    return {pixel:[x,y],hits};
  });
}
