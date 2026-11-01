import * as THREE from 'three';
import {mirrorApertures} from './mirror-apertures.js';
import { frameCorners } from 'three/addons/utils/CameraUtils.js';

// One rounded aperture defines both bezel and silver surface.
export function mirrorGeometry(width,height,radius=.012){
 const w=width/2,h=height/2,r=Math.min(radius,h*.8),s=new THREE.Shape();
 s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);
 const g=new THREE.ShapeGeometry(s,8),p=g.attributes.position;for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,p.getX(i)/width+.5,p.getY(i)/height+.5);return g;
}
// Fit to the original silver rim, including its asymmetric corners and depth.
export function fittedMirrorSurface(def,name){
 const points=mirrorApertures[name],xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 const width=maxX-minX,height=maxY-minY,shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p[0]-cx,p[1]-cy))),geometry=new THREE.ShapeGeometry(shape);
 const positions=geometry.attributes.position;
 for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i),source=points.reduce((best,p)=>Math.hypot(p[0]-cx-x,p[1]-cy-y)<Math.hypot(best[0]-cx-x,best[1]-cy-y)?p:best);positions.setZ(i,source[2]);geometry.attributes.uv.setXY(i,(x+width/2)/width,(y+height/2)/height);}
 geometry.computeVertexNormals();
 const center=new THREE.Vector3().fromArray(def.center).addScaledVector(new THREE.Vector3().fromArray(def.u),cx).addScaledVector(new THREE.Vector3().fromArray(def.v),cy);
 return {def:{...def,center:center.toArray(),width,height},geometry};
}
// Reflected eye + tightly fitted aperture. Reversed corners and UV X account
// for reflection handedness, including parallax when the driver looks around.
export function fitMirrorCamera(virtualCamera,eye,matrix,width,height){
 const center=new THREE.Vector3().setFromMatrixPosition(matrix),normal=new THREE.Vector3(0,0,1).transformDirection(matrix);
 const distance=new THREE.Vector3().subVectors(eye,center).dot(normal);if(distance<=.01)return false;
 virtualCamera.position.copy(eye).addScaledVector(normal,-2*distance);virtualCamera.near=distance+.002;
 frameCorners(virtualCamera,new THREE.Vector3(width/2,-height/2,0).applyMatrix4(matrix),new THREE.Vector3(-width/2,-height/2,0).applyMatrix4(matrix),new THREE.Vector3(width/2,height/2,0).applyMatrix4(matrix));virtualCamera.updateMatrixWorld(true);return true;
}
export function createCabinMirrors({surfaces,cabin,camera,renderer,scene,mobile,surface}){
 const mirrors=[],frustum=new THREE.Frustum(),projection=new THREE.Matrix4(),eye=new THREE.Vector3();
 const exterior=new THREE.MeshStandardMaterial({color:0x78857f,metalness:.95,roughness:.14});
 for(const name of ['rearMirror','leftMirror','rightMirror']){
  const fitted=fittedMirrorSurface(surfaces[name],name),def=fitted.def,width=def.width,height=def.height,pixels=mobile?(name==='rearMirror'?320:192):(name==='rearMirror'?512:256);
  const target=new THREE.WebGLRenderTarget(pixels,Math.round(pixels*height/width),{type:THREE.HalfFloatType,depthBuffer:true});
  const material=new THREE.ShaderMaterial({name:'Silvered shaped mirror',uniforms:{reflection:{value:target.texture},size:{value:new THREE.Vector2(width,height)},wear:{value:name==='rearMirror'?.035:.065}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
   uniform sampler2D reflection;uniform vec2 size;uniform float wear;varying vec2 vUv;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   void main(){vec2 p=vUv-.5;float edge=pow(max(abs(p.x),abs(p.y))*2.,12.);vec2 uv=vec2(1.-vUv.x,vUv.y);uv+=vec2(sin(vUv.y*48.),cos(vUv.x*37.))*.0004;
   vec3 color=texture2D(reflection,clamp(uv,.002,.998)).rgb;float dust=step(.986,hash(floor(vUv*size*1600.)))*wear;float scratch=pow(max(0.,sin(vUv.x*430.+sin(vUv.y*3.))),90.)*.008;
   color=color*vec3(.94,.985,.97)*(1.-edge*.17-dust)+vec3(.13,.15,.14)*(dust+scratch+edge*.025);gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`});
  const result=surface(def,fitted.geometry,material,.0007),virtualCamera=new THREE.PerspectiveCamera();virtualCamera.far=48000;virtualCamera.layers.enable(1);
  mirrors.push({name,mesh:result.mesh,target,material,camera:virtualCamera,width,height,updates:0,visible:false});
 }
 return{setMode(mode){for(const m of mirrors)m.mesh.material=mode==='cockpit'?m.material:exterior;},update(mode){
  if(mode!=='cockpit')return;camera.updateMatrixWorld(true);cabin.updateMatrixWorld(true);eye.setFromMatrixPosition(camera.matrixWorld);frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
  // Only the reflective surfaces are hidden: cabin/rear window remain reflected.
  for(const m of mirrors)m.mesh.visible=false;renderer.shadowMap.autoUpdate=false;
  try{for(const m of mirrors){m.visible=frustum.intersectsObject(m.mesh);if(!m.visible||!fitMirrorCamera(m.camera,eye,m.mesh.matrixWorld,m.width,m.height))continue;renderer.setRenderTarget(m.target);
    // WebGLRenderer.render already clears all buffers with its default flags.
    // Retain the explicit full clear when a caller changes any of those flags.
    if(!renderer.autoClear||!renderer.autoClearColor||!renderer.autoClearDepth||!renderer.autoClearStencil)renderer.clear();
    renderer.render(scene,m.camera);m.updates++;}}
  finally{renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=shadows;for(const m of mirrors)m.mesh.visible=true;}
 },get state(){return mirrors.map(m=>({name:m.name,updates:m.updates,visible:m.visible,resolution:[m.target.width,m.target.height],position:m.mesh.getWorldPosition(new THREE.Vector3()).toArray(),camera:m.camera.position.toArray(),shaped:true}));}};
}
