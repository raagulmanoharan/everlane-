// Actual native raster/readback regression. This is a cloud-cache diagnostic,
// not a gameplay capture or a hardware frame-rate benchmark.
import * as THREE from 'three/webgpu';
import {texture} from 'three/tsl';
import {createGameRenderer,rendererDiagnostics} from '../../src/render/runtime.js';
import {createCloudField,CLOUD_FIELD} from '../../src/cloud-field.js';

const renderer=await createGameRenderer({width:960,height:480});
document.body.append(renderer.domElement);
const rendered=new Map(),draws=[],render=renderer.render.bind(renderer);
renderer.render=(...args)=>{
 const target=renderer.getRenderTarget();
 if(target&&target.width===CLOUD_FIELD.width&&target.height===CLOUD_FIELD.height){
  rendered.set(target.texture,target);
  draws.push({scissor:target.scissor.toArray(),enabled:target.scissorTest});
 }
 return render(...args);
};
const field=await createCloudField(renderer,'evergreen');
const source={clock:{value:0},sun:{value:new THREE.Vector3(.3,.7,.2).normalize()},cloudCover:{value:.96},weather:{value:.3}},position=new THREE.Vector3(20,40,60);
const pixels=target=>renderer.readRenderTargetPixelsAsync(target,0,0,target.width,target.height);
function check(value,message){if(!value)throw Error(message);}
window.__materials={async strips(){
 field.update(source,position,true);
 source.clock.value=1;
 field.update(source,position,true);
 const reference=await pixels(rendered.get(field.current.value));
 const start=draws.length;
 // Reinitialize the front at zero; the next 64 incremental draws freeze 1.
 source.clock.value=0;field.update(source,position,true);
 for(let i=0;i<CLOUD_FIELD.strips;i++){
  source.clock.value=1+i*.01;field.update(source,position);
  if(i===0){
   const cache=[...rendered.values()].at(-1),data=await pixels(cache);
   let changedRows=0;
   for(let y=0;y<cache.height;y++){
    let nonzero=false;for(let x=0;x<cache.width*4;x++)nonzero ||= data[y*cache.width*4+x]!==0;
    if(nonzero)changedRows++;
   }
   check(changedRows===8,`A strip shaded ${changedRows} rows instead of 8`);
  }
 }
 const actual=await pixels(rendered.get(field.current.value));let different=0;
 for(let i=0;i<actual.length;i++)if(actual[i]!==reference[i])different++;
 check(different===0,`Completed panorama differs in ${different} components`);
 const strips=draws.slice(start+1);check(strips.length===64&&strips.every(d=>d.enabled&&d.scissor[2]*d.scissor[3]===8192),'Unbounded strip draw');
 const display=new THREE.RenderPipeline(renderer);display.outputNode=texture(field.current.value);display.render();
 const image=await renderer.userData.runtime.capture();display.dispose();
 return {image,renderer:rendererDiagnostics(renderer),differentComponents:different,fullPixels:1024*512,stripPixels:8192,stripDraws:64,firstStripRows:8,scope:'Exact RGBA16F panorama equality, native scissor and readback; no game FPS claim'};
},dispose(){field.dispose();renderer.dispose();}};
window.__ready=true;
