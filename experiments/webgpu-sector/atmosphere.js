import * as T from 'three/webgpu';
import {Fn,vec3,time,sin,cos,exp,smoothstep,screenCoordinate,screenUV,pass,uniform} from 'three/tsl';
import {bayer16} from 'three/addons/tsl/math/Bayer.js';
import {gaussianBlur} from 'three/addons/tsl/display/GaussianBlurNode.js';
// Official Three.js volume-lighting path, with continuous height and boundary
// attenuation. One quarter-resolution bounded volume; no CPU simulation.
export function createMist(scene,camera,depth){
 const material=new T.VolumeNodeMaterial();material.steps=12;material.offsetNode=bayer16(screenCoordinate);material.depthNode=depth.sample(screenUV);
 material.scatteringNode=Fn(({positionRay:p})=>{const drift=p.add(vec3(time.mul(.22),0,time.mul(.09)));const wide=sin(drift.x.mul(.041).add(sin(drift.z.mul(.029)))).mul(cos(drift.z.mul(.037))).mul(.22).add(.65);const vertical=exp(p.y.max(0).mul(-.3));const edge=smoothstep(105,158,p.x.abs().max(p.z.abs())).oneMinus();return wide.mul(vertical).mul(edge).mul(.008);});
 const mesh=new T.Mesh(new T.BoxGeometry(320,40,320),material);mesh.position.y=14;mesh.layers.set(1);mesh.receiveShadow=true;scene.add(mesh);
 scene.traverse(o=>{if(o.isLight)o.layers.enable(1);});
 const layers=new T.Layers();layers.set(1);const volume=pass(scene,camera,{depthBuffer:false});volume.setLayers(layers);volume.setResolutionScale(.25);volume.name='Quarter-resolution local mist';
 // The original demo has a black background. A photographic HDR must NOT be
 // added a second time by this light-only pass: that washed out the image.
 const originalUpdate=volume.updateBefore.bind(volume);
 volume.updateBefore=function(frame){const background=scene.background,backgroundNode=scene.backgroundNode,clear=frame.renderer.getClearColor(new T.Color()),alpha=frame.renderer.getClearAlpha();try{scene.background=null;scene.backgroundNode=null;frame.renderer.setClearColor(0x000000,0);originalUpdate(frame);}finally{scene.background=background;scene.backgroundNode=backgroundNode;frame.renderer.setClearColor(clear,alpha);}};
 return{node:gaussianBlur(volume,uniform(.6)),material,mesh};
}
