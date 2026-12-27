import * as T from 'three';
import {World} from '../../src/world.js';
import {loadCountyAtlas} from '../../src/county-atlas.js';
import {createCountyRoute} from '../../src/county-route.js';
import {createSiteDetails} from '../../src/site-details.js';
import {createHeadlandModels} from '../../src/headland-models.js';
import {createAuthoredDiscoveryRenderer} from '../../src/authored-discovery-renderer.js';
import {BuildingKit} from '../../src/buildings.js';
import {createClues,storyPrints,printAddress} from '../../src/narrative/v6-clues.js';
import {townAddresses,summerField} from '../../src/narrative/v6-route.js';
import {ROAD_SITE_ANCHORS} from '../../src/road-site-anchors.js';

// Facing the feature, with the same scale, transform and surrounding
// architecture as gameplay. Elevated where needed to inspect a roof joint.
const views={
  keeper_pier:[-13,7,-65,-43,8,-27,31],
  north_observatory:[-61,18,-114,-92,21,-38,34],
  last_mile_overlook:[-33,17,-93,0,26,27,33],
  reservoir_steps:[-12,45,10,19,46,47,34],
  relay_garden:[30,59,9,2,56,55,36],
  echo_underpass:[-45,16,-60,0,14,6,36],
  orchard_screen:[50,19,174,0,21,82,38],
  departure_court:[12,6,-52,0,9,-35.4,31],
  blue_hour_lido:[-19,16,26,-33,15,64,32],
  winter_conservatory:[57,27,-76,0,21,25,32],
  hollow_grove:[34,2,56,41.4,1.7,63.2,37],
  sad_hill:[-7,2,-168,-9,1.4,-157,32],
  'high-pass':[-15,5,12,0,3.5,0,40],
  'west-reach':[-20,9,14,0,5,0,41],
  crosstown:[-25,7,-12,0,7,0,42],
  sound:[-15,4.2,10,0,5.6,0,44],
  crescent:[-11,3.5,7,0,2,0,37],
  dunwich:[-7,6,11,-1.2,6.5,0,36],
  cinema:[9,1.8,-5,22.5,1.29,-12.4,32],
  house:[-7,3.4,17,0,3.55,0,36],
  photograph:[1.07,.34,2.52,0,-.082,0,48],
  recruitment:[-2.1,.16,5.08,0,-.134,.47,39],
  meridian:[13,2.7,18,0,.16,-1.77,36],
  tourism:[7,.13,8,0,0,0,35],
  fenwick:[-6,1.2,-8,0,-.19,0,35]
};
const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1.6,.08,520);
const gpu=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
gpu.setSize(800,500);
gpu.shadowMap.enabled=true;
gpu.shadowMap.type=T.PCFShadowMap;
scene.background=new T.Color(0xa4afb4);
scene.add(new T.HemisphereLight(0xe3efff,0x998c76,2.05));
const sun=new T.DirectionalLight(0xfff5dc,2.54);
scene.add(sun,sun.target);
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);
scene.fog=new T.FogExp2(0xb3bfc0,.0032);
const countyReady=loadCountyAtlas();
window.inspect=async id=>{
  const county=await countyReady,root=new T.Group();
  scene.add(root);
  const grey=new T.DataTexture(new Uint8Array([198,196,183,255]),1,1);
  grey.needsUpdate=true;
  const surfaces={metal:{color:grey},concrete:{color:grey}};
  const world=Object.assign(Object.create(World.prototype),{scene:root,county,seed:county.manifest.seedNumber,
    route:createCountyRoute(county),size:64,stoneTexture:grey,asphaltTexture:grey,gravelTexture:grey,
    surfaceUniforms:{surfaceWetness:{value:.7},surfaceSnow:{value:0}},
    utilityMaterial:new T.MeshStandardMaterial({vertexColors:true}),
    roadsideMetal:new T.MeshStandardMaterial({color:0x555c52}),roadsideGlass:new T.MeshStandardMaterial({transparent:true,opacity:.15})});
  const details=world.siteDetails=createSiteDetails(world);
  const site=county.sites.some(s=>s.id===id)&&world.authored().plan(id);
  const [x,y,z,tx,ty,tz,fov]=views[id];
  const road=ROAD_SITE_ANCHORS.find(a=>a.id===id);
  const town=townAddresses(county);
  let model,clues,renderer;
  if(site){
    world.headlandModels=createHeadlandModels(world);
    if(site.headland)await world.headlandModels.prepare(site);
    renderer=createAuthoredDiscoveryRenderer(world);
    model=renderer.build(site);
    root.add(model);
    details.attach(model,id);
  }else if(road){
    details.attach(root,id);
  }else{
    world.buildingKit=new BuildingKit({stoneTexture:grey,asphaltTexture:grey,
      snowUniform:world.surfaceUniforms.surfaceSnow,wetnessUniform:world.surfaceUniforms.surfaceWetness});
    world.storyField=summerField(town.cinema);
    clues=createClues(world,root,town);
    clues.setStory({variants:{house:true}});
    const p=town[id]??printAddress(county,storyPrints.find(a=>a.id===id));
    clues.update(p,'third-person',false);
  }
  world.architecture={surfaces};
  const loaded=await details.ready();
  if(!loaded.includes(id))throw Error(id+' not loaded');
  const detail=root.getObjectByName('County / '+id);
  const base=detail.parent;
  if(base!==root){
    base.position.set(0,0,0);
    base.rotation.set(0,0,0);
    for(const child of root.children)if(child!==base)child.visible=false;
  }
  const replacements=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    o.castShadow=!m.transparent;
    o.receiveShadow=true;
    const material=new T.MeshStandardMaterial({color:m.color??0xffffff,vertexColors:!!m.vertexColors,
      side:m.side,transparent:m.transparent,opacity:m.opacity,roughness:.84,map:m.map??null});
    replacements.push([o,m]);
    o.material=material;
  });
  if(site){
    const g=new T.PlaneGeometry(520,520,72,72);
    g.rotateX(-Math.PI/2);
    const attr=g.attributes.position;
    for(let j=0;j<attr.count;j++){
      const a=attr.getX(j),b=attr.getZ(j);
      const y=world.groundHeightAt(site.x+site.c*a+site.s*b,site.z-site.s*a+site.c*b);
      attr.setY(j,y-site.y-.09);
    }
    g.computeVertexNormals();
    const ground=new T.Mesh(g,new T.MeshStandardMaterial({color:0x67695c}));
    ground.receiveShadow=true;
    root.add(ground);
    if(site.waterLayout){
      const water=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshStandardMaterial({color:0x536570}));
      water.rotation.x=-Math.PI/2;
      water.position.y=site.waterLayout.level;
      root.add(water);
    }
  }
  if(road&&id!=='dunwich'||id==='house'||id==='cinema'){
    const ground=new T.Mesh(new T.PlaneGeometry(160,160,100,100),new T.MeshStandardMaterial({color:0x68695c}));
    ground.geometry.rotateX(-Math.PI/2);
    const attr=ground.geometry.attributes.position;
    for(let j=0;j<attr.count;j++){
      const a=attr.getX(j),b=attr.getZ(j);
      const p=road||town[id],c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      attr.setY(j,world.groundHeightAt(p.x+c*a+s*b,p.z-s*a+c*b)-p.y-(id==='cinema'?2.94:0));
    }
    ground.geometry.computeVertexNormals();
    ground.receiveShadow=true;
    root.add(ground);
  }
  camera.position.set(x,y,z);
  camera.fov=fov;
  camera.updateProjectionMatrix();
  camera.lookAt(tx,ty,tz);
  const range=camera.position.distanceTo(new T.Vector3(tx,ty,tz));
  const span=range*.79;
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:340});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=range*.0009;
  sun.shadow.bias=-.00015;
  sun.target.position.set(tx,ty,tz);
  sun.position.set(tx+(x<tx?-68:68),ty+91,tz+(z<tz?-27:27));
  gpu.render(scene,camera);
  const result=gpu.domElement.toDataURL('image/jpeg',.91);
  for(const [o,m] of replacements){o.material.dispose();o.material=m;}
  clues?.dispose();
  details.dispose();
  renderer?.dispose();
  world.headlandModels?.dispose();
  root.removeFromParent();
  return result;
};
