import {finderStage} from './render/finder-stage.js';
import * as THREE from 'three/webgpu';

// Eyepiece-only optics. One bounded hardware target, never another world render.
export function createFinderGlass(scene,camera){
  const target=new THREE.RenderTarget(1,1,{depthBuffer:true});target.texture.colorSpace=THREE.SRGBColorSpace;
  const uniforms={hardware:{value:target.texture},texel:{value:new THREE.Vector2(1,1)},frame:{value:new THREE.Vector4()},focusPoint:{value:new THREE.Vector2(.5,.5)}};
  const material=Object.assign(new THREE.NodeMaterial(),{name:'Defocused optical eyepiece',transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  material.fragmentNode=finderStage(uniforms);const quad=new THREE.QuadMesh(material);
  const clearColor=new THREE.Color();let rendered=false;
  function resize(w,h,aperture){const scale=Math.min(.35,512/w);target.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));uniforms.texel.value.set(1/target.width,1/target.height);uniforms.frame.value.set(aperture.x,aperture.y,aperture.width,aperture.height);rendered=false;}
  return {resize,focus(x,y){uniforms.focusPoint.value.set(x,y);},render(renderer){
    const previous=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha();renderer.getClearColor(clearColor);
    try{
      // Static hardware only needs rebaking when the viewport changes.
      if(!rendered){renderer.autoClear=true;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);rendered=true;}
      renderer.setRenderTarget(previous);renderer.autoClear=false;quad.render(renderer);
    }finally{renderer.setRenderTarget(previous);renderer.setClearColor(clearColor,alpha);renderer.autoClear=auto;}
  },get state(){return{style:'amber-optical',hardwareResolution:[target.width,target.height],focus:uniforms.focusPoint.value.toArray()};},dispose(){target.dispose();material.dispose();}};
}
