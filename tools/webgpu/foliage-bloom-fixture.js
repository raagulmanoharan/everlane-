// Actual GPU channel checks plus a small optical diagnostic. Not game scenery.
import * as THREE from 'three/webgpu';
import {texture,uv,vec4} from 'three/tsl';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {createPostProcessing,bloomHighlights,BLOOM_RADIANCE_LIMIT} from '/src/postprocessing.js';
import {foliageReflectance} from '/src/render/surface-nodes.js';
import {TextureStage} from '/src/render/stage.js';

const renderer=await createGameRenderer({width:800,height:450});document.body.append(renderer.domElement);
const check=(ok,message)=>{if(!ok)throw Error(message);};
const luma=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;
async function evaluate(values,fn){
 const bytes=new Float32Array(values.flatMap(v=>[...v,1])),map=new THREE.DataTexture(bytes,values.length,1,THREE.RGBAFormat,THREE.FloatType);map.needsUpdate=true;
 const pass=new TextureStage('Foliage and bloom channel diagnostic',fn(texture(map,uv()).rgb));pass.target.texture.type=THREE.FloatType;pass.setSize(values.length,1);pass.render(renderer);
 const data=await renderer.readRenderTargetPixelsAsync(pass.target,0,0,values.length,1),result=values.map((_,i)=>Array.from(data.slice(i*4,i*4+3)));
 for(const p of result)check(p.every(Number.isFinite),'GPU channel must be finite');
 pass.dispose();map.dispose();return result;
}
const scene=new THREE.Scene();scene.background=new THREE.Color(.04,.05,.06);
const camera=new THREE.PerspectiveCamera(40,800/450,.1,100);camera.position.set(0,2,12);camera.lookAt(0,2,0);
const owned=[];
for(const [x,color] of [[-2,new THREE.Color(12,6,2)],[2,new THREE.Color(12,.5,.1)]]){
 const material=new THREE.MeshBasicNodeMaterial({color}),g=new THREE.SphereGeometry(.12,16,12),mesh=new THREE.Mesh(g,material);mesh.position.set(x,2,0);scene.add(mesh);owned.push(g,material);
}
const post=createPostProcessing(renderer,scene,camera,{width:800,height:450});post.setOcclusion(false);post.setReflections(false);post.setVolumeEnabled(false);post.setLightDust(false);
window.__materials={async contracts(){
 const inputs=[[0,0,0],[.5,.5,.5],[1,1,1],[1.2,1.2,1.2],[2,2,2],[8,8,8],[64,64,64],[1e6,1e6,1e6],[4,0,0],[12,6,2],[NaN,-1,Infinity]];
 const highlights=await evaluate(inputs,p=>bloomHighlights(p,1.15,.35));
 for(let i=0;i<3;i++)check(highlights[i].every(v=>v===0),'Ordinary fog/surfaces cannot enter bloom');
 for(let i=3;i<8;i++)check(highlights[i][0]>=highlights[i-1][0],'Emitter response must remain monotonic');
 check(highlights.flat().every(v=>v>=0&&v<=BLOOM_RADIANCE_LIMIT),'Highlight radiance must stay bounded');
 check(highlights[8][0]>1&&highlights[8][1]===0&&highlights[8][2]===0,'Saturated red lights must glow without turning white');
 check(highlights[5][0]>highlights[4][0]*2,'Brighter emitters must retain optical energy separation');
 check(Math.abs(highlights[9][0]/highlights[9][1]-2)<1e-5&&Math.abs(highlights[9][1]/highlights[9][2]-3)<1e-5,'Warm emitter hue must survive compression');
 const leaves=[[.12,.19,.095],[.3,.5,.2],[.04,.08,.03],[0,0,0]],greens=await evaluate(leaves,p=>vec4(foliageReflectance(p),1));
 for(let i=0;i<3;i++){
  check(greens[i][1]/greens[i][0]>leaves[i][1]/leaves[i][0],'Leaf colour must not lose green separation');
  check(luma(greens[i])<luma(leaves[i])&&luma(greens[i])>luma(leaves[i])*.65,'Leaf luminance retains readable detail without a pale lift');
 }
 check(greens[3].every(v=>v===0),'Leaf treatment must retain black');
 renderer.setRenderTarget(null);post.update(0,{daylight:0,mood:.72,mist:.8,wetness:.78});post.render(0);
 return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:{kind:'GPU numeric material/optical diagnostic; not gameplay or performance',highlights,greens,bloomLimit:BLOOM_RADIANCE_LIMIT,post:post.state,passed:true}};
},dispose(){post.dispose();for(const r of owned)r.dispose();renderer.dispose();}};
window.__ready=true;
