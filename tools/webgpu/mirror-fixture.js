// A four-colour orientation target, not a visual asset or gameplay screenshot.
import * as THREE from 'three/webgpu';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {mirrorSurface} from '/src/render/mirror-nodes.js';
const renderer=await createGameRenderer({width:960,height:540});
renderer.toneMapping=THREE.NoToneMapping;document.body.append(renderer.domElement);
const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=3;
const source=new THREE.Scene(),display=new THREE.Scene(),resources=[];
const target=new THREE.RenderTarget(128,128,{type:THREE.HalfFloatType,depthBuffer:false});
for(const [x,y,color]of [[-.5,.5,0xff0000],[.5,.5,0x00ff00],[-.5,-.5,0x0000ff],[.5,-.5,0xffff00]]){
 const g=new THREE.PlaneGeometry(1,1),m=new THREE.MeshBasicNodeMaterial({color}),mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,0);source.add(mesh);resources.push(g,m);
}
const geometry=new THREE.PlaneGeometry(2,2),material=new THREE.MeshBasicNodeMaterial();material.colorNode=mirrorSurface(target.texture,2,2,0);display.add(new THREE.Mesh(geometry,material));resources.push(geometry,material,target);
window.__materials={async orientation(){
 renderer.setRenderTarget(target);renderer.render(source,camera);renderer.setRenderTarget(null);renderer.render(display,camera);
 const image=await renderer.userData.runtime.capture(),bitmap=await createImageBitmap(await(await fetch(image)).blob()),canvas=new OffscreenCanvas(4,4),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,4,4);bitmap.close();
 const values=ctx.getImageData(0,0,4,4).data,pixel=(x,y)=>Array.from(values.slice((y*4+x)*4,(y*4+x)*4+3));
 const corners=[pixel(1,1),pixel(2,1),pixel(1,2),pixel(2,2)],dominant=([r,g,b])=>r>150&&g>150?'yellow':r>g&&r>b?'red':g>r&&g>b?'green':'blue';
 const observed=corners.map(dominant),expected=['green','red','yellow','blue'];
 if(observed.join()!==expected.join())throw Error('Mirror orientation mismatch: '+observed+'; expected '+expected);
 return {image,renderer:rendererDiagnostics(renderer),state:{kind:'Diagnostic mirror orientation, not gameplay',observed,expected,corners}};
},dispose(){for(const r of resources)r.dispose();renderer.dispose();}};
window.__ready=true;
