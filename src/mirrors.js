import {MeshStandardNodeMaterial} from './render/materials.js';
import {MeshBasicNodeMaterial,RenderTarget} from 'three/webgpu';
import {mirrorSurface} from './render/mirror-nodes.js';
import * as THREE from 'three';
import {mirrorApertures} from './mirror-apertures.js';
import { frameCorners } from 'three/addons/utils/CameraUtils.js';
import {createMirrorShadowReuse} from './render/mirror-shadow-reuse.js';
import {proxyFoliageView} from './render/foliage-views.js';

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
 frameCorners(virtualCamera,new THREE.Vector3(width/2,-height/2,0).applyMatrix4(matrix),new THREE.Vector3(-width/2,-height/2,0).applyMatrix4(matrix),new THREE.Vector3(width/2,height/2,0).applyMatrix4(matrix));// r187 CameraUtils.frameCorners still writes a WebGL -1..1 depth matrix.
 // Preserve its off-axis X/Y fit; convert only the depth row for native 0..1.
 if(virtualCamera.coordinateSystem===THREE.WebGPUCoordinateSystem){const e=virtualCamera.projectionMatrix.elements;e[10]=(e[10]-1)*.5;e[14]*=.5;virtualCamera.projectionMatrixInverse.copy(virtualCamera.projectionMatrix).invert();}
 virtualCamera.updateMatrixWorld(true);return true;
}
export function createCabinMirrors({surfaces,cabin,camera,renderer,scene,mobile,surface}){
 let refreshHz=Infinity;
 const mirrors=[],frustum=new THREE.Frustum(),projection=new THREE.Matrix4(),eye=new THREE.Vector3();
 const shadows=createMirrorShadowReuse(scene);
 const exterior=new MeshStandardNodeMaterial({color:0x78857f,metalness:.95,roughness:.14});
 // From the back seat the mirror faces the dark cabin, out of the driver's
 // reflection frustum. Diffuse the overhead fill instead of reflecting a
 // bare bulb off the silver. The live driver reflections are unchanged.
 const interior=new MeshStandardNodeMaterial({color:0x4a5658,metalness:.77,roughness:.48,envMapIntensity:.48});
 for(const name of ['rearMirror','leftMirror','rightMirror']){
  const fitted=fittedMirrorSurface(surfaces[name],name),def=fitted.def,width=def.width,height=def.height,pixels=mobile?(name==='rearMirror'?320:192):(name==='rearMirror'?512:256);
  const target=new RenderTarget(pixels,Math.round(pixels*height/width),{type:THREE.HalfFloatType,depthBuffer:true});
  // r187 shares render objects for targets with the same attachment flags,
  // but its context key omits depthTexture.type. MainSceneHDR uses depth32float;
  // implicit mirror depth used depth24plus and flipped cached pipelines twice
  // per frame for every shared material. Match the main view's depth format.
  target.texture.name=name;
  target.depthTexture=new THREE.DepthTexture(target.width,target.height,THREE.FloatType);
  const material=new MeshBasicNodeMaterial({name:'Silvered shaped mirror',fog:false});material.colorNode=mirrorSurface(target.texture,width,height,name==='rearMirror'?.035:.065);
  const result=surface(def,fitted.geometry,material,.0007),virtualCamera=new THREE.PerspectiveCamera();virtualCamera.coordinateSystem=renderer.coordinateSystem;virtualCamera.far=48000;virtualCamera.layers.enable(1);
  proxyFoliageView(virtualCamera);
  mirrors.push({name,mesh:result.mesh,target,material,camera:virtualCamera,width,height,updates:0,visible:false,updatedAt:-Infinity});
 }
 const sample=new THREE.Vector3();
 for(const m of mirrors)m.aperture=new THREE.Frustum();
 return{left:mirrors.find(m=>m.name==='leftMirror').mesh.parent,
  seesVolume(shape){
    return mirrors.some(m=>m.visible&&m.updates&&
      (shape.isSphere?m.aperture.intersectsSphere(shape):m.aperture.intersectsBox(shape)));
  },
  sees(point){
    return mirrors.some(m=>{
      if(!m.visible||!m.updates)return false;
      sample.copy(point).project(m.camera);
      return sample.z>=0&&sample.z<=1&&Math.abs(sample.x)<1.04&&Math.abs(sample.y)<1.04;
    });
  },setRefreshRate(hz){if(!(hz>0))throw Error('Invalid mirror cadence');refreshHz=hz;},setMode(mode){for(const m of mirrors){m.mesh.material=mode==='cockpit'?m.material:m.name==='rearMirror'?interior:exterior;m.updatedAt=-Infinity;}},update(mode,renderMain=null){
  if(mode!=='cockpit')return renderMain?.();camera.updateMatrixWorld(true);cabin.updateMatrixWorld(true);eye.setFromMatrixPosition(camera.matrixWorld);frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),renderer.coordinateSystem);
  const previous=renderer.getRenderTarget(),sceneAutoUpdate=scene.matrixWorldAutoUpdate;let scenePrepared=false;
  // Only the reflective surfaces are hidden: cabin/rear window remain reflected.
  for(const m of mirrors)m.mesh.visible=false;
  const now=performance.now(),interval=1000/refreshHz;
  // Fill new apertures immediately. Thereafter stagger expensive secondary
  // views on the balanced and reduced tiers, oldest first. Avoid submitting
  // all mirrors on one frame followed by an empty frame at 60 Hz.
  let oldest=null;
  for(const m of mirrors){
    const visible=frustum.intersectsObject(m.mesh);
    m.fresh=visible&&(!m.visible||m.updatedAt===-Infinity);
    m.visible=visible;
    m.due=visible&&now-m.updatedAt>=interval-.5;
    if(m.due&&!m.fresh&&(!oldest||m.updatedAt<oldest.updatedAt))oldest=m;
  }
  try{shadows.begin();for(const m of mirrors){
    if(!m.fresh&&(!m.due||(refreshHz<=30&&m!==oldest)))continue;
    if(!fitMirrorCamera(m.camera,eye,m.mesh.matrixWorld,m.width,m.height)){m.visible=false;continue;}
    // The live texture may be several frames old. Keep its aperture in
    // cabin space so the moving car cannot outrun its own reflection.
    projection.multiplyMatrices(m.camera.projectionMatrix,m.camera.matrixWorldInverse).multiply(cabin.matrixWorld);
    m.aperture.setFromProjectionMatrix(projection,m.camera.coordinateSystem);
    // All apertures observe the same world pose. Per-camera culling, LOD and
    // render callbacks still run; only redundant scene-transform walks stop.
    if(sceneAutoUpdate&&!scenePrepared){scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false;scenePrepared=true;}
    renderer.setRenderTarget(m.target);
    // Renderer.render already clears all buffers with its default flags.
    // Retain the explicit full clear when a caller changes any of those flags.
    if(!renderer.autoClear||!renderer.autoClearColor||!renderer.autoClearDepth||!renderer.autoClearStencil)renderer.clear();
    renderer.render(scene,m.camera);shadows.afterRender(m.camera);m.updates++;m.updatedAt=now;}
    if(renderMain){
      // The synchronous callback renders the same world pose. Only post
      // uniforms change after mirrors; vehicle/world transforms are complete.
      for(const m of mirrors)m.mesh.visible=true;renderer.setRenderTarget(previous);
      shadows.beforeMain(camera);return renderMain();
    }}
  finally{scene.matrixWorldAutoUpdate=sceneAutoUpdate;shadows.end();for(const m of mirrors)m.mesh.visible=true;renderer.setRenderTarget(previous);}
  },get state(){return mirrors.map(m=>({name:m.name,updates:m.updates,visible:m.visible,refreshHz,foliage:'resident-impostors',resolution:[m.target.width,m.target.height],position:m.mesh.getWorldPosition(new THREE.Vector3()).toArray(),camera:m.camera.position.toArray(),shaped:true}));}};
}
