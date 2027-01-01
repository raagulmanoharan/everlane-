import {inverseDepth} from './render/recorded-depth.js';
import * as THREE from 'three/webgpu';
import {aoStage} from './render/ao-stage.js';
import {aoBlurStage} from './render/aoBlur-stage.js';
// Native depth-only AO; the same bounded 12 taps and bilateral reconstruction.
export class SoftOcclusionPass{
 constructor(camera,{depthTexture}){
  this.needsSwap=false;this.camera=camera;this.depthTexture=null;this.strength=.55;
  // Each tap reads just visibility and linear eye depth. Keeping these
  // in RG16F halves both targets without reducing resolution or precision.
  const options={type:THREE.HalfFloatType,format:THREE.RGFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false};
  this.raw=new THREE.RenderTarget(1,1,options);this.filtered=this.raw.clone();
  const material=(name,node,uniforms)=>{const m=Object.assign(new THREE.NodeMaterial(),{name,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending});m.uniforms=uniforms;m.fragmentNode=node(uniforms);return m;};
  const view={tDepth:{value:depthTexture},inverseProjection:{value:new THREE.Matrix4()}};
  this.occlusion=material('SoftContactOcclusion',aoStage,{...view,sourceSize:{value:new THREE.Vector2()},targetSize:{value:new THREE.Vector2()},projectionScale:{value:1},radius:{value:1.6},worldRadius:{value:4.8},fogDensity:{value:0}});
  this.blur=material('SoftContactDenoise',aoBlurStage,{tAO:{value:this.raw.texture},texel:{value:new THREE.Vector2()}});
  this.quad=new THREE.QuadMesh(this.occlusion);
 }
 setSize(width,height){
  this.width=width;this.height=height;
  const scale=Math.min(this.resolutionScale??.5,960/width,540/height),w=Math.max(1,Math.ceil(width*scale)),h=Math.max(1,Math.ceil(height*scale));
  this.raw.setSize(w,h);this.filtered.setSize(w,h);
  this.occlusion.uniforms.sourceSize.value.set(width,height);this.occlusion.uniforms.targetSize.value.set(w,h);
  this.blur.uniforms.texel.value.set(1/w,1/h);
 }
 setResolutionScale(scale){if(!(scale>0&&scale<=.5))throw Error('Invalid AO scale');if(this.resolutionScale===scale)return;this.resolutionScale=scale;if(this.width)this.setSize(this.width,this.height);}
 render(renderer,writeBuffer,readBuffer){
  this.depthTexture=readBuffer.depthTexture;
  this.occlusion.uniforms.tDepth.value=this.depthTexture;
  inverseDepth(this.occlusion.uniforms.inverseProjection.value,this.camera);
  this.occlusion.uniforms.projectionScale.value=this.camera.projectionMatrix.elements[5]*.5;
  this.quad.material=this.occlusion;renderer.setRenderTarget(this.raw);this.quad.render(renderer);
  this.quad.material=this.blur;renderer.setRenderTarget(this.filtered);this.quad.render(renderer);
 }
 get state(){return {enabled:this.enabled,resolution:[this.raw.width,this.raw.height],samples:12,contactSamples:8,worldSamples:4,radius:1.6,worldRadius:4.8,strength:this.strength,maxAttenuation:.24,fade:[65,180],fogDensity:this.occlusion.uniforms.fogDensity.value,scope:'all depth-writing scenery',draws:this.enabled?2:0,geometryPasses:0,targets:2,bytes:this.raw.width*this.raw.height*8};}
 dispose(){this.raw.dispose();this.filtered.dispose();this.occlusion.dispose();this.blur.dispose();}
}
