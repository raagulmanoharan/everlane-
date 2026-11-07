import {MeshStandardNodeMaterial} from './render/materials.js';

import {configureMaterialRelief} from './material-relief.js';
import * as THREE from 'three';
import {weatherSignPrint,wornSignFace} from './sign-wear.js';
import {sightlineContains} from './survey-wayfinding.js';
import {roadApproachHeading} from './sign-orientation.js';

export const ROAD_SIGN_DESIGNS=Object.freeze([
 {top:'YESTERDAY',bottom:'2 KM',symbol:'loop',color:'#324542'},
 {top:'NEXT EXIT',bottom:'PREVIOUS EXIT',symbol:'opposed',color:'#c7c0a6'},
 {top:'ROAD ENDS',bottom:'ROAD CONTINUES',symbol:'fork',color:'#b69a58',diamond:true},
 {top:'PLEASE WAIT',bottom:'FOR YOUR ARRIVAL',symbol:'hourglass',color:'#324542'},
 {top:'KEEP LEFT',bottom:'OF YOURSELF',symbol:'offset',color:'#324542'},
 {top:'YOU ARE',bottom:'ALMOST HERE',symbol:'pin',color:'#c7c0a6'},
 {top:'MERE COUNTY',bottom:'TAKE YOUR TIME',symbol:'horizon',color:'#324542'},
 {top:'COUNTY ROAD',bottom:'DRIVE WITH CARE',symbol:'road',color:'#c7c0a6'},
]);
const random=(cell,seed)=>{let h=Math.imul(cell^seed,374761393);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;};
export function createRoadSignPlanner(world){
 const cache=new Map();
 function at(cell){
  if(cache.has(cell))return cache.get(cell);
  const z=cell*240+80+random(cell,world.seed+19)*45,side=random(cell,world.seed+61)<.5?-1:1;
  const x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+3.8);let plan=null;
  // Never compete with the useful blue destination clues or obstruct a drive.
  if(!world.bridgeAt(z)&&!world.waterAt(x,z)&&!world.authoredExcludes(x,z,8)&&!world.branchExcludes(x,z,6)&&!world.buildingInfluence(x,z)&&!world.neighborhoodLaneAt(x,z)&&!world.buildingAccess(side,z)&&!world.authored().cluesNear(z,100).some(c=>Math.abs(c.z-z)<100)&&!world.placesNear(z,15).some(p=>p.elements.some(e=>Math.abs(e.z-z)<12))){
   const y=world.groundHeightAt(x,z);
   if(Math.abs(y-world.roadHeight(z))<2.5){
    // Alternate ordinary county plates with the invented, unreliable ones.
    const index=cell%3===0?6+(Math.abs(cell)%2):Math.floor(random(cell,world.seed+117)*6),design=ROAD_SIGN_DESIGNS[index];
    plan={id:`county-sign:${cell}`,cell,x,y,z,side,index,heading:roadApproachHeading(world,x,z),width:design.diamond?2.3:1.8,height:design.diamond?2.3:2.35};
   }
  }
  if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(cell,plan);return plan;
 }
 function near(z,radius=64){const signs=[];for(let i=Math.floor((z-radius-125)/240);i<=Math.ceil((z+radius-80)/240);i++){const p=at(i);if(p&&Math.abs(p.z-z)<=radius)signs.push(p);}return signs;}
 return {at,near,treeExcludes(x,z){return near(z,65).some(p=>[-45,0,45].some(offset=>sightlineContains(x,z,p,{x:world.roadCenter(p.z+offset),z:p.z+offset},p.width,6)));},get size(){return cache.size;}};
}

export function drawRoadSign(c,d){
 const w=512,h=640;c.clearRect(0,0,w,h);
 c.fillStyle=d.color;c.strokeStyle=d.color;c.lineWidth=1;
 const outline=inset=>{c.beginPath();if(d.diamond){c.moveTo(256,inset);c.lineTo(w-inset,320);c.lineTo(256,h-inset);c.lineTo(inset,320);c.closePath();}else c.rect(inset,inset,w-inset*2,h-inset*2);};
 outline(0);c.fill();const ink=d.color==='#324542'?'#e0d7b8':'#253c3b';c.fillStyle=c.strokeStyle=ink;c.lineWidth=5;outline(14);c.stroke();
 c.textAlign='center';c.font=`bold ${d.diamond?32:49}px Arial`;c.fillText(d.top,256,d.diamond?201:99,d.diamond?280:466);
 c.font=`bold ${d.diamond?26:35}px Arial`;c.fillText(d.bottom,256,d.diamond?446:561,d.diamond?300:470);
 c.lineWidth=20;c.lineCap='round';c.lineJoin='round';
 const line=pts=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 const arrow=(x,y,dir)=>{line([[x-dir*115,y],[x+dir*95,y]]);line([[x+dir*48,y-42],[x+dir*95,y],[x+dir*48,y+42]]);};
 if(d.symbol==='loop'){c.beginPath();c.arc(256,320,105,.2,Math.PI*2-.4);c.stroke();line([[354,232],[353,286],[300,270]]);}
 else if(d.symbol==='opposed'){arrow(256,270,1);arrow(256,388,-1);}
 else if(d.symbol==='offset'){arrow(270,273,-1);arrow(242,391,1);line([[257,273],[257,391]]);}
 else if(d.symbol==='fork'){line([[238,384],[238,335],[179,279]]);line([[274,384],[274,335],[333,279]]);}
 else if(d.symbol==='hourglass'){c.lineWidth=9;c.beginPath();c.arc(256,320,126,0,Math.PI*2);c.stroke();line([[198,225],[314,225],[314,254],[218,388],[218,414],[310,414],[310,388],[198,254],[198,225]]);}
 else if(d.symbol==='pin'){c.beginPath();c.arc(256,288,86,Math.PI,Math.PI*2);c.lineTo(256,444);c.closePath();c.stroke();c.beginPath();c.arc(256,288,31,0,Math.PI*2);c.stroke();}
 else if(d.symbol==='road'){line([[180,438],[218,203]]);line([[332,438],[294,203]]);c.lineWidth=8;for(let y=222;y<430;y+=62)line([[256,y],[256,y+27]]);}
 else{c.lineWidth=9;line([[124,359],[388,359]]);c.beginPath();c.arc(256,355,72,Math.PI,Math.PI*2);c.stroke();}
 // Rust stays at the rim so the odd message remains easy to read.
 c.fillStyle='#76563b';for(let i=0;i<150;i++){const x=(i*137)%512,y=(i*197)%640;if(!d.diamond&&(x<27||x>485||y<29||y>611))c.fillRect(x,y,3,7);}
 c.fillStyle=ink;for(const y of [35,605]){if(d.diamond)continue;c.beginPath();c.arc(256,y,5,0,Math.PI*2);c.fill();}c.textAlign='left';weatherSignPrint(c,w,h,ROAD_SIGN_DESIGNS.indexOf(d)+91,{diamond:d.diamond});
}

export function createRoadSignRenderer(world){
 const templates=new Map(),geometries=[],materials=[],textures=[];
 const metal=new MeshStandardNodeMaterial({color:0x53605a,metalness:.55,roughness:.8});materials.push(metal);
 world.architecture?.apply(metal,'metal',{metalness:.65});
 function template(index){
  if(templates.has(index))return templates.get(index);
  const d=ROAD_SIGN_DESIGNS[index],w=d.diamond?2.3:1.8,h=d.diamond?2.3:2.35,root=new THREE.Group();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=640;drawRoadSign(canvas.getContext('2d'),d);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;textures.push(texture);
  const print=new MeshStandardNodeMaterial({map:texture,alphaTest:.5,roughness:.88,metalness:.04});materials.push(print);configureMaterialRelief(print,'print',world.surfaceUniforms?.surfaceWetness);
  const center=1.4+h/2,shape=new THREE.Shape();
  if(d.diamond){shape.moveTo(0,-h/2);shape.lineTo(w/2,0);shape.lineTo(0,h/2);shape.lineTo(-w/2,0);}
  else{shape.moveTo(-w/2,-h/2);shape.lineTo(w/2,-h/2);shape.lineTo(w/2,h/2);shape.lineTo(-w/2,h/2);}shape.closePath();
  const body=new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:false,steps:1});body.translate(0,center,-.04);geometries.push(body);root.add(new THREE.Mesh(body,metal));
  const plane=d.diamond?new THREE.PlaneGeometry(w,h):wornSignFace(w,h,index+91);geometries.push(plane);
  for(const reverse of [false,true]){const face=new THREE.Mesh(plane,print);face.rotation.y=reverse?Math.PI:0;face.position.set(0,center,reverse?-.05:.05);root.add(face);}
  const pole=new THREE.CylinderGeometry(.055,.07,1.39,8);pole.translate(0,.695,0);geometries.push(pole);root.add(new THREE.Mesh(pole,metal));
  const bent=new THREE.BoxGeometry(w*.24,.04,.10);bent.rotateZ(index%2?.16:-.16);bent.translate(w*.32,1.36,0);geometries.push(bent);if(!d.diamond)root.add(new THREE.Mesh(bent,metal));
  root.name=`County road sign: ${d.top} / ${d.bottom}`;templates.set(index,root);return root;
 }
 return {populate(group,ox,oz){for(const p of world.roadSigns().near(oz,32)){
  if(Math.floor((p.x+32)/64)!==Math.round(ox/64)||Math.floor((p.z+32)/64)!==Math.round(oz/64))continue;
  const sign=template(p.index).clone();sign.position.set(p.x-ox,p.y,p.z-oz);sign.rotation.y=p.heading??0;group.add(sign);(group.userData.roadSigns||=[]).push({...p,...ROAD_SIGN_DESIGNS[p.index]});
 }},dispose(){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());templates.clear();},get state(){return {templates:templates.size,textures:textures.length};}};
}
