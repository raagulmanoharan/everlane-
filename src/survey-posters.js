import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import {MeshStandardNodeMaterial} from './render/materials.js';
import {sampleJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
import {wornSignFace} from './sign-wear.js';

// Each print has one home. Keep the destination clues and direction signs intact.
const placements={
 north_observatory:{station:2658,side:1,print:'storage'},
 keeper_pier:{station:379,side:-1,print:'cafe'},
 departure_court:{station:345,side:-1,print:'portraits'},
};
export function surveyPoster(plan){
 const site=placements[plan.id];
 if(!site)return;
 const edge=plan.journey.edges.find(e=>e.id==='main');
 const q=sampleJourney(plan,'main',site.station/edge.length);
 const {x,z}=sitePoint(plan,q.x+q.tz*site.side*11.6,q.z-q.tx*site.side*11.6);
 const gaze=sitePoint(plan,q.x-q.tx*37,q.z-q.tz*37);
 return {...site,x,z,heading:Math.atan2(gaze.x-x,gaze.z-z)};
}

export function addSurveyPoster(world,group,ox,oz,pose,cache,textures,materials){
 const {print,x,z,heading}=pose;
 const key='sleep-survey/'+print;
 if(!cache.has(key)){
  const map=world.textureLoader.load('/assets/night-desk/'+print+'.webp');
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const material=new MeshStandardNodeMaterial({map,roughness:.87,color:0xfff6e5});
  cache.set(key,material);materials.push(material);textures.push(map);
 }
 const c=Math.cos(heading),s=Math.sin(heading),y=world.groundHeightAt(x,z)+5;
 const steel=world.roadsideMetal;
 const put=(geometry,material,u,v,w)=>{
  geometry.rotateY(heading);
  geometry.translate(x-ox+c*u+s*w,y+v,z-oz-s*u+c*w);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Survey / '+print;mesh.receiveShadow=true;
  group.userData.ownedGeometries.push(geometry);group.add(mesh);
 };
 const box=(u,v,w,width,height,depth)=>put(new THREE.BoxGeometry(width,height,depth),steel,u,v,w);
 const frame=[];
 for(const u of [-3.5,3.5]){
  const h=y-world.groundHeightAt(x+c*u,z-s*u)+.45;
  frame.push(new THREE.BoxGeometry(.26,h+1.86,.28).translate(u,(1.86-h)/2,-.22));
  frame.push(new THREE.BoxGeometry(.6,.58,.7).translate(u,.38-h,-.22));
 }
 box(0,0,0,11.02,3.82,.19);
 for(const v of [-1.52,0,1.52])frame.push(new THREE.BoxGeometry(10.7,.10,.13).translate(0,v,-.42));
 put(mergeGeometries(frame),steel,0,0,0);
 for(const g of frame)g.dispose();
 put(wornSignFace(10.8,3.6,pose.station),cache.get(key),0,0,.126);
}
