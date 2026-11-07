// GPU coverage diagnostic, not game scenery or a hardware FPS measurement.
import * as THREE from 'three/webgpu';
import {vec3,vec4} from 'three/tsl';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {markingPosition,markingCoverage} from '/src/render/road-marking-nodes.js';
import {ribbonMarkingCoordinates} from '/src/road-marking-geometry.js';
const width=256,height=128,renderer=await createGameRenderer({width,height});document.body.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,width/height,.045,48000);camera.position.z=10;
const target=new THREE.RenderTarget(width,height,{type:THREE.FloatType,depthBuffer:true});
const pixel=2*10*Math.tan(Math.PI/6)/height;
const basic=new THREE.MeshBasicNodeMaterial({color:0xffffff}),filtered=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false});
filtered.positionNode=markingPosition();filtered.colorNode=vec4(vec3(1),markingCoverage());
const check=(ok,message)=>{if(!ok)throw Error(message);};
window.__materials={async contracts(){
 const cases=[];
 for(const pixels of [.15,.35,.7,1.2,3]){
  const half=pixels*pixel*.5,g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-half,-4,0,half,-4,0,-half,4,0,half,4,0],3));
  g.setIndex([0,1,2,2,1,3]);g.computeVertexNormals();ribbonMarkingCoordinates(g);const mesh=new THREE.Mesh(g,basic);scene.add(mesh);
  const raw=[],coverage=[];
  for(const [material,values] of [[basic,raw],[filtered,coverage]])for(let step=0;step<20;step++){
   mesh.material=material;camera.position.x=step/20*pixel;camera.updateMatrixWorld();renderer.setRenderTarget(target);renderer.render(scene,camera);
   const data=await renderer.readRenderTargetPixelsAsync(target,0,height/2,width,1);
   let sum=0;for(let i=0;i<data.length;i+=4)sum+=data[i];values.push(sum);
  }
  const spread=a=>Math.max(...a)-Math.min(...a),mean=a=>a.reduce((a,b)=>a+b,0)/a.length;
  // Allow finite raster/subpixel interpolation precision, bounded to 4% of
  // one bright pixel; the unfiltered baseline flickers by a whole pixel.
  check(spread(coverage)<.04,'Filtered line coverage flickers: '+JSON.stringify({pixels,raw,coverage}));
  check(Math.abs(mean(coverage)-pixels)<.015,'Filtered line must conserve its physical painted width');
  cases.push({pixels,unfiltered:{spread:spread(raw),mean:mean(raw),samples:raw},filtered:{spread:spread(coverage),mean:mean(coverage),samples:coverage}});
  scene.remove(mesh);g.dispose();
 }
 check(cases[0].unfiltered.spread>.9,'Diagnostic must reproduce subpixel on/off dots');
 renderer.setRenderTarget(null);scene.background=new THREE.Color(.08,.08,.08);renderer.render(scene,camera);
 return {image:await renderer.userData.runtime.capture(),renderer:rendererDiagnostics(renderer),state:{kind:'Native GPU subpixel camera-phase coverage test, not gameplay',cases,passed:true}};
},dispose(){basic.dispose();filtered.dispose();target.dispose();renderer.dispose();}};
window.__ready=true;
