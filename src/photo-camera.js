import {MeshStandardNodeMaterial,MeshPhysicalNodeMaterial} from './render/materials.js';

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFinderGlass } from './finder-glass.js';

// One small shared material kit; no model download, shadow map or reflection bake.
function cameraMaterials() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(512,512);let seed=831;
  for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const c=85+(seed>>>25);pixels.data.set([c,c,c,255],i);}
  ctx.putImageData(pixels,0,0);
  const grain=new THREE.CanvasTexture(canvas);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(2,2);
  return {
    leather:new MeshStandardNodeMaterial({color:0x232523,roughness:.88,bumpMap:grain,bumpScale:.0007}),
    rubber:new MeshStandardNodeMaterial({color:0x131715,roughness:.76,bumpMap:grain,bumpScale:.00035}),
    chrome:new MeshStandardNodeMaterial({color:0xc3c3b2,metalness:.93,roughness:.26,bumpMap:grain,bumpScale:.000025}),
    darkMetal:new MeshStandardNodeMaterial({color:0x313736,metalness:.8,roughness:.38}),
    red:new MeshStandardNodeMaterial({color:0x9f261b,roughness:.3,metalness:.22}),
    strap:new MeshStandardNodeMaterial({color:0x382b22,roughness:.86,bumpMap:grain,bumpScale:.0006}),
    glass:new MeshPhysicalNodeMaterial({color:0x142c34,metalness:.65,roughness:.09,clearcoat:1,clearcoatRoughness:.04,iridescence:.65,iridescenceIOR:1.3,iridescenceThicknessRange:[180,360]}),
  };
}
function label(text,width,height,{size=38,color='#bbb7a5',background='#222724'}={}){
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*height/width);const x=c.getContext('2d');x.fillStyle=background;x.fillRect(0,0,c.width,c.height);x.fillStyle=color;x.textAlign='center';x.textBaseline='middle';x.font=`${size}px monospace`;x.fillText(text,c.width/2,c.height/2);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  return new THREE.Mesh(new THREE.PlaneGeometry(width,height),new MeshStandardNodeMaterial({map:t,roughness:.55,metalness:.25}));
}
function roundedPath(w,h,r){const s=new THREE.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);return s;}
function ring(w,h,iw,ih,depth,material){const shape=roundedPath(w,h,.016);shape.holes.push(new THREE.Path(roundedPath(iw,ih,.008).getPoints(12)));const g=new THREE.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:true,bevelSegments:3,bevelSize:.002,bevelThickness:.002,curveSegments:8});return new THREE.Mesh(g,material);}

/** Authored in metres. A folding instant camera, with real bellows and lens rings. */
export function createInstantCamera(){
  const materials=cameraMaterials(),root=new THREE.Group(),batches=new Map();root.name='Wayfarer folding instant camera';
  function part(g,m,x,y,z,rx=0,ry=0,rz=0){const mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.updateMatrix();g.applyMatrix4(mesh.matrix);if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);}
  const box=(w,h,d,m,x,y,z,r=.003)=>part(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
  const cylinder=(r,d,m,x,y,z)=>part(new THREE.CylinderGeometry(r,r,d,48),m,x,y,z,Math.PI/2);
  box(.224,.174,.075,materials.chrome,0,.112,-.038);
  box(.215,.164,.079,materials.leather,0,.112,-.038);
  box(.238,.028,.205,materials.chrome,0,.021,.025);
  box(.228,.018,.195,materials.rubber,0,.037,.025);
  box(.194,.004,.007,materials.darkMetal,0,.019,.130,.001); // print exit
  box(.075,.046,.052,materials.chrome,-.047,.215,-.034);
  box(.065,.037,.058,materials.rubber,-.047,.215,-.034);
  box(.050,.026,.004,materials.glass,-.047,.215,-.003);
  // The alternating tapered ridges read as accordion bellows, not a solid block.
  for(let i=0;i<9;i++){const t=i/8;box(.158-t*.032,.126-t*.026,.012,materials.rubber,0,.111,-.002+i*.010,.002);}
  box(.144,.113,.014,materials.chrome,0,.111,.089);
  box(.133,.103,.017,materials.leather,0,.111,.091);
  cylinder(.050,.022,materials.darkMetal,0,.114,.106);
  cylinder(.047,.007,materials.chrome,0,.114,.121);
  cylinder(.043,.012,materials.rubber,0,.114,.130);
  cylinder(.037,.004,materials.chrome,0,.114,.137);
  cylinder(.034,.006,materials.darkMetal,0,.114,.140);
  cylinder(.030,.002,materials.glass,0,.114,.144);
  const lens=new THREE.SphereGeometry(.030,48,24,0,Math.PI*2,0,Math.PI/2);lens.rotateX(Math.PI/2);lens.scale(1,1,.20);part(lens,materials.glass,0,.114,.144);
  for(let i=0;i<48;i++){const a=i*Math.PI/24;part(new THREE.BoxGeometry(.0016,.006,.003),materials.chrome,Math.sin(a)*.048,.114+Math.cos(a)*.048,.125,0,0,-a);}
  for(const x of [-.056,.056])for(const y of [.070,.151]){cylinder(.0038,.002,materials.chrome,x,y,.102);box(.004,.0006,.001,materials.darkMetal,x,y,.104,.0002);}
  cylinder(.012,.010,materials.chrome,.085,.082,.010);cylinder(.009,.012,materials.red,.085,.082,.016);
  cylinder(.016,.017,materials.chrome,.081,.164,.012);cylinder(.013,.018,materials.rubber,.081,.164,.014);
  for(const sign of [-1,1]){part(new THREE.BoxGeometry(.005,.006,.106),materials.chrome,sign*.089,.077,.055,-.65,0,sign*.09);}
  const strapCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.113,.13,-.04),new THREE.Vector3(-.148,.07,.02),new THREE.Vector3(-.150,.008,.13),new THREE.Vector3(-.085,.008,.17),new THREE.Vector3(-.101,.01,.07),new THREE.Vector3(-.11,.033,-.01)]);
  part(new THREE.TubeGeometry(strapCurve,40,.004,5,false),materials.strap,0,0,0);
  for(const [material,geometries]of batches){const geometry=mergeGeometries(geometries.map(g=>{const n=g.index?g.toNonIndexed():g;return n;}));const mesh=new THREE.Mesh(geometry,material);root.add(mesh);for(const g of geometries)g.dispose();}
  const name=label('WAYFARER  /  INSTANT 80',.153,.011,{size:45});name.position.set(-.015,.179,.004);root.add(name);
  const scale=label('0.8   2   5   20   ∞',.065,.007,{size:65});scale.position.set(0,.048,.129);root.add(scale);
  root.position.set(-.40,.48,-.20);root.rotation.y=1.10;
  return {root,materials};
}

/** Real beveled hardware around an open optical aperture, rendered after optics. */
export function createPhotoFinder(materials,environment){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.01,4),group=new THREE.Group();scene.add(group);
  scene.environment=environment;scene.environmentIntensity=.65;
  scene.add(new THREE.HemisphereLight(0xbfc9c5,0x35342c,2));const light=new THREE.DirectionalLight(0xf6d8b6,2.2);light.position.set(-1,2,3);scene.add(light);
  // Coordinates are independent of viewport; the whole eyepiece scales together.
  const iw=.28,ih=.21;
  const shell=ring(1,.65,iw+.080,ih+.060,.012,materials.leather);group.add(shell);
  const trim=ring(iw+.090,ih+.076,iw+.042,ih+.032,.009,materials.chrome);trim.position.z=.012;group.add(trim);
  const cup=ring(iw+.070,ih+.066,iw+.024,ih+.018,.020,materials.rubber);cup.position.z=.022;group.add(cup);
  const inner=ring(iw+.030,ih+.026,iw+.004,ih+.004,.003,materials.darkMetal);inner.position.z=.044;group.add(inner);
  const glass=createFinderGlass(scene,camera);let width=1,height=1;
  const aperture=()=>({x:(1-.76*height/width*4/3)/2,y:.12,width:.76*height/width*4/3,height:.76});
  function resize(w,h){width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix();const distance=.36,k=.76*2*Math.tan(THREE.MathUtils.degToRad(25));group.position.z=-distance;group.scale.setScalar(k*distance/(ih+k*.047));glass.resize(w,h,aperture());}
  return {resize,render:glass.render,focus:glass.focus,get state(){return glass.state;},get aperture(){return aperture();}};
}
