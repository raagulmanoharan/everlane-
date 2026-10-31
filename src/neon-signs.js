import * as THREE from 'three';
import {neonPlan,neonPowerGLSL} from './neon-state.js';
const palettes=[['#ff5030','#ffd18b','#7ee9de'],['#f45b48','#91e5dc','#ffe1a0'],['#ed7a43','#ffce76','#65d3bf']];
const words={diner:['Red Cedar','Blue Hour','Last Mile'],cafe:['Mile End','Low Fell','North Star'],lodge:['Desert Moon','Larch Hollow','Stillwater'],service:['WAYPOINT','NORTH FUEL','MERE OIL'],fast_food:['Late Stop','Pines Grill','Waypoint'],arcade:['Silver Token','Twilight','North Star'],bowling:['Hollow Lanes','Silver Lanes','North Bowl'],small_mall:['Fell Square','North Market','Pines Market'],roadside_tower:['North Plaza','Stillwater','Valley Centre']};
const categories={diner:'DINER',cafe:'COFFEE',lodge:'MOTEL',service:'FUEL',fast_food:'GRILL',arcade:'ARCADE',bowling:'BOWL',small_mall:'MARKET',roadside_tower:'PLAZA'};
export function createNeonSigns(kit){
 const clock={value:0},strength={value:1},cache=new Map(),owned=[];
 function animate(m){m.onBeforeCompile=shader=>{shader.uniforms.neonClock=clock;shader.uniforms.neonStrength=strength;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float neonSeed;varying float vNeonSeed;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNeonSeed=neonSeed;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float neonClock,neonStrength;varying float vNeonSeed;\n'+neonPowerGLSL).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=neonStrength*neonPower(vNeonSeed,neonClock);');};m.customProgramCacheKey=()=> 'county-neon-v1';owned.push(m);return m;}
 const tubes=['#ff3914','#ff8c17','#25d9c5'].map(color=>animate(new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2.5,roughness:.28,metalness:.12})));
 function print(style,variant,small=false){const key=style+variant+small;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=small?256:640;const c=canvas.getContext('2d'),p=palettes[variant],h=canvas.height;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  function neon(text,y,font,color,max=920){c.font=font;c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=12;c.lineWidth=4;c.strokeText(text,512,y,max);c.shadowBlur=0;c.strokeStyle='#fff1d5';c.lineWidth=1.1;c.strokeText(text,512,y,max);}
  if(small==='banner'){neon(categories[style]||'COFFEE',h/2,'bold 155px Arial',p[0]);}
  else if(small){neon(style==='lodge'?'VACANCY':style==='service'?'SELF SERVICE':'COFFEE • 24 HRS',h/2,'64px Arial',p[2]);}
  else {neon((words[style]||words.cafe)[variant],145,'italic bold 118px Georgia',p[1]);neon(categories[style]||'CAFE',350,'bold 155px Arial',p[0]);c.fillStyle='#dfd2ac';c.font='25px Georgia';c.fillText(style==='lodge'?'ROOMS  ·  WEEKLY RATES':style==='service'?'FUEL  ·  REPAIRS  ·  OPEN ALL NIGHT':'HOT COFFEE  ·  PIE  ·  OPEN ALL NIGHT',512,490,900);neon(style==='lodge'?'VACANCY':style==='service'?'24 HOUR':'STOP A WHILE',570,'42px Arial',p[2]);}
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  const m=animate(new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:1.35,roughness:.48,transparent:true,alphaTest:.035,depthWrite:false,side:THREE.DoubleSide}));cache.set(key,m);return m;
 }
 return {
  add(lot,add,box,label){const plan=neonPlan(lot);if(!plan)return;const {seed,style,variant,localX:x,localZ:z}=plan;
   const put=(g,m,channel=0)=>{g.setAttribute('neonSeed',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(seed+channel),1));add(g,m,false);};
   const text=(xx,y,zz,w,h,small=false)=>{const g=new THREE.PlaneGeometry(w,h);g.rotateY(Math.PI);g.translate(xx,y,zz);put(g,print(style,variant,small));};
   const tube=(points,color=0,channel=0,r=.027)=>{const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');put(new THREE.TubeGeometry(curve,Math.max(8,points.length*5),r,5,false),tubes[color],channel);};
   const rim=(xx,y,zz,w,h,color,channel=0)=>{const r=.22;const ps=[[xx-w/2+r,y-h/2,zz],[xx+w/2-r,y-h/2,zz],[xx+w/2,y-h/2+r,zz],[xx+w/2,y+h/2-r,zz],[xx+w/2-r,y+h/2,zz],[xx-w/2+r,y+h/2,zz],[xx-w/2,y+h/2-r,zz],[xx-w/2,y-h/2+r,zz],[xx-w/2+r,y-h/2,zz]];tube(ps,color,channel);};
   // Two structural fins and a thick shaped enamel cabinet, not a glowing rectangle.
   box(x-.55,3.5,z,.19,7,.21,kit.metal);box(x+.55,3.5,z,.19,7,.21,kit.metal);
   const shape=new THREE.Shape(),w=style==='lodge'?6.5:style==='service'?4.4:5.5,h=style==='lodge'?3:style==='service'?4.25:3.65,corner=style==='lodge'?1.05:style==='service'?.06:variant===0?.48:variant===1?.12:.8;
   shape.moveTo(-w/2+corner,-h/2);shape.lineTo(w/2-corner,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+corner);shape.lineTo(w/2,h/2-corner);shape.quadraticCurveTo(w/2,h/2,w/2-corner,h/2);shape.lineTo(-w/2+corner,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-corner);shape.lineTo(-w/2,-h/2+corner);shape.quadraticCurveTo(-w/2,-h/2,-w/2+corner,-h/2);
   const panel=new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:false,curveSegments:5});panel.setIndex(Array.from({length:panel.attributes.position.count},(_,i)=>i));panel.translate(x,5.8,z-.1);add(panel,variant===1?kit.fadedTeal:kit.fadedRed);text(x,5.8,z-.14,w-.35,h-.4);rim(x,5.8,z-.16,w-.2,h-.2,0);
   // A real bent arrow and individual incandescent bulbs give the pylon its silhouette.
   const dir=variant===1?-1:1,ax=x+dir*(w/2+.65);
   if(style==='lodge'){
    tube([[x-3,4.25,z-.2],[x+4.3,4.25,z-.2]],1,0,.04);
    tube([[x+3.5,5,z-.2],[x+4.3,4.25,z-.2],[x+3.5,3.5,z-.2]],1,0,.04);
    for(const sx of [-1,1]){const g=new THREE.BoxGeometry(.13,9,.15);g.rotateZ(sx*.19);g.translate(x+sx*2.8,4.1,z+.1);add(g,kit.fadedRed);}
   }else if(style==='service'){
    // Atomic-era starburst on the fuel pylon; no diner arrow duplicated here.
    for(let i=0;i<8;i++){const a=i*Math.PI/4;tube([[x+2.9+Math.cos(a)*.27,7.8+Math.sin(a)*.27,z-.2],[x+2.9+Math.cos(a)*.9,7.8+Math.sin(a)*.9,z-.2]],2,0,.03);}
   }else{
    tube([[x-dir*2.5,8.12,z-.2],[x+dir*1.8,8.12,z-.2],[ax,7.8,z-.2],[ax,5.4,z-.2]],1,0,.042);
    tube([[ax-dir*.72,6.15,z-.2],[ax,5.38,z-.2],[ax+dir*.72,6.15,z-.2]],1,0,.042);
   }
   for(let i=0;i<13;i++){const g=new THREE.SphereGeometry(.065,6,4);g.translate(x-w*.43+i*w*.86/12,5.8+h/2+.10,z-.17);put(g,tubes[1],0);}
   box(x,3.24,z,3.65,.65,.15,kit.dark);text(x,3.24,z-.12,3.4,.55,true);rim(x,3.24,z-.15,3.58,.63,2,19);
   // Facade letters and window neon use the same identity as the approach sign.
   const front=-lot.depth/2,fy=lot.height+.8;
   box(0,fy,front-.19,Math.min(lot.width-1,7.5),1.7,.18,kit.dark);text(0,fy,front-.30,Math.min(lot.width-1.4,7.1),1.55,'banner');
   if(lot.type==='service'){
    for(const y of [4.93,5.08])tube([[-lot.width/2-1,y,-15.5],[lot.width/2+1,y,-15.5],[lot.width/2+1,y,-7]],0,11);
   }else{
    for(const sx of [-1,1]){const xx=sx*Math.min(lot.width*.28,4);rim(xx,1.65,front-.245,2.1,1.04,0,11);text(xx,1.65,front-.27,1.95,.7,true);}
    tube([[-lot.width/2,2.93,front-.28],[lot.width/2,2.93,front-.28]],0,11);
   }
  },
  update(state){clock.value=state.elapsed||0;strength.value=.8+(1-(state.daylight??1))*.65+(state.mist||0)*.18;},
  dispose(){for(const m of owned){m.map?.dispose();m.dispose();}cache.clear();}
 };
}
