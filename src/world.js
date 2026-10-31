import {wornSignFace} from './sign-wear.js';
import {createRoadSignPlanner,createRoadSignRenderer} from './strange-road-signs.js';
import {sightlineContains} from './survey-wayfinding.js';
import {practicalLightLevel,registerPracticalLights} from './night-lighting.js';
import {createAuthoredSites,localPoint,sitePoint} from './authored-sites.js';
import {createDiscoverySilhouettes} from './discovery-silhouettes.js';
import {journeyFixtureColliders} from './journey-fixtures.js';
import {sampleJourney,nearestJourney} from './authored-journeys.js';
import {buildAuthoredApproaches,createAuthoredWayfinding} from './authored-approaches.js';
import {createAuthoredDiscoveryRenderer} from './authored-discovery-renderer.js';
import {createPavementMaterials} from './pavement-materials.js';
import {createWorldBoundary} from './world-boundary.js';
import {createWorldBackdrop} from './world-backdrop.js';
import {createForestImpostors} from './forest-impostors.js';
import {createLandmarkPlanner} from './landmark-plan.js';
import {foundationPlantings} from './landmark-grounds.js';
import {residentialLampsNear,addResidentialLamps} from './street-lamps.js';
import {createDiscoveryPlanner,districtCampaign} from './discovery-plan.js';
import {createDiscoveryArt,posterGeometry} from './discovery-atlas.js';
import {createDiscoveryRenderer} from './discovery-renderer.js';
import {blockLanes,laneInfluence,neighborhoodPlantings} from './residential-blocks.js';
import {batchBuildings,addResidentialLanes} from './residential-renderer.js';
import {addFogTownStreets,fogTownFixtures} from './fog-town-streets.js';
import {isFogTown} from './settlement-style.js';
import {addVillageSpaces} from './village-spaces.js';
import {lakeBridgeCells} from './lake-bridges.js';
import {buildGrassCover,configureGrassCover,GRASS_FADE,GRASS_CULL} from './grass-cover.js';
import {configureSnowMaterial} from './snow.js';
import {flyoverCells,flyoverSupports,flyoverApproaches} from './flyover.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Vegetation } from './vegetation.js';
import { createUndergrowth } from './undergrowth.js';
import { createSurfaceDetails, surfaceDetailsAt } from './surface-details.js';
import { chunkWindow } from './streaming.js';
import { configureGround, configureRoad, configureAuxiliarySurfaces, updateSurfaceWeather, addVillagePavement } from './surfaces.js';
import {loadEZGrass} from './ez-grass.js';
import { createGrass, updateGrass } from 'three.terrain.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BuildingKit, buildingLotAt } from './buildings.js';
import { createRoute } from './route.js';
import { createRegions } from './regions.js';
import { createPlaceModules } from './place-modules.js';
import {createBranchPlanner} from './branch-roads.js';
import {addUtilityLines} from './utility-lines.js';
import {addNeighborhoodWear} from './neighborhood-streets.js';
import { createLiminalKit } from './liminal-kit.js';
import { createSettlementLots } from './settlements.js';
import { createRoadsidePlanner, createBarriers } from './roadside.js';

function hash(x,z,s) { let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(s|0,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295; }
function noise(x,z,s) { const ix=Math.floor(x),iz=Math.floor(z);let u=x-ix,v=z-iz;u=u*u*(3-2*u);v=v*v*(3-2*v);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iz,s),hash(ix+1,iz,s),u),THREE.MathUtils.lerp(hash(ix,iz+1,s),hash(ix+1,iz+1,s),u),v)*2-1; }
function seedNumber(s) { let h=2166136261;for(const c of String(s??'evergreen'))h=Math.imul(h^c.charCodeAt(0),16777619);return h|0; }
function finishBuild(task){let result;do{result=task.next();}while(!result.done);return result.value;}


/** Deterministic world-space terrain, with a bounded near-field and distant LOD. */
export class World {
  constructor(scene,seed) {
    this.scene=scene;this.seed=seedNumber(seed);this.size=64;this.radius=4;this.retentionRadius=5;this.gridSize=11;this.chunks=new Map();this.matrix=new THREE.Matrix4();this.lastCell='';this.pendingChunks=[];this.streamCursor=0;this.streamRevision=0;this.lastPosition=new THREE.Vector3();this.weather={};this.maxResidentChunks=121;
    const textureLoads=[];const load=(name)=>{let complete,failed;textureLoads.push(new Promise((resolve,reject)=>{complete=resolve;failed=reject;}));const t=new THREE.TextureLoader().load(`/assets/${name}`,complete,undefined,failed);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;};
    this.grassTexture=load('meadow-turf.jpg');this.stoneTexture=load('stone.jpg');this.asphaltTexture=load('asphalt.jpg');this.rockTexture=load('rock-face.jpg');this.gravelTexture=load('road-gravel.jpg');this.forestTexture=load('forest-floor.jpg');this.discoveryAtlas=load('mere-county-atlas.png');this.discoveryArt=createDiscoveryArt(this.discoveryAtlas);
    this.botanicalSoilTexture=load('ez-tree-v2/dirt_color.jpg');this.botanicalSoilNormal=load('ez-tree-v2/dirt_normal.jpg');this.botanicalSoilNormal.colorSpace=THREE.NoColorSpace;this.botanicalSoilNormal.repeat.set(4.5,4.5);
    this.terrainMaterial=new THREE.MeshStandardMaterial({map:this.grassTexture,normalMap:this.botanicalSoilNormal,normalScale:new THREE.Vector2(.35,.35),color:0xe1e3d8,vertexColors:true,roughness:.94});
    this.farMaterial=new THREE.MeshStandardMaterial({map:this.grassTexture,color:0xbbc7bb,vertexColors:true,roughness:1});
    this.roadMaterial=new THREE.MeshStandardMaterial({map:this.asphaltTexture,bumpMap:this.asphaltTexture,bumpScale:.023,color:0xbabcc0,roughness:.88});
    this.residentialLaneMaterial=new THREE.MeshStandardMaterial({map:this.asphaltTexture,color:0x777b75,roughness:.95});
    this.lakeMaterial=new THREE.MeshStandardMaterial({color:0x506b6c,metalness:.3,roughness:.3,transparent:true,opacity:.96,depthWrite:false});
    this.lakeMaterial.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lakePosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nlakePosition=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 lakePosition;').replace('#include <color_fragment>','#include <color_fragment>\nfloat ripple=sin(lakePosition.x*1.7+sin(lakePosition.z*.31))*sin(lakePosition.z*2.3);diffuseColor.rgb*=.91+.09*ripple;');
    };
    this.vergeMaterial=new THREE.MeshStandardMaterial({map:this.grassTexture,color:0xa59c7e,roughness:1});
    this.paintMaterial=new THREE.MeshStandardMaterial({color:0xd3d0b8,roughness:.95,polygonOffset:true,polygonOffsetFactor:-1});
    this.wallMaterial=new THREE.MeshStandardMaterial({map:this.stoneTexture,bumpMap:this.stoneTexture,bumpScale:.08,color:0xc2c0b4,roughness:1,side:THREE.DoubleSide});
    this.capMaterial=new THREE.MeshStandardMaterial({map:this.stoneTexture,color:0xa5a999,roughness:1});
    this.guardrailMaterial=new THREE.MeshStandardMaterial({color:0x9fa8a5,metalness:.76,roughness:.43,side:THREE.DoubleSide});
    this.guardrailPostMaterial=new THREE.MeshStandardMaterial({color:0x727f7c,metalness:.72,roughness:.56});
    this.concreteMaterial=new THREE.MeshStandardMaterial({map:this.stoneTexture,color:0x8b9188,roughness:.92});
    this.roadsideMetal=new THREE.MeshStandardMaterial({color:0x45544f,metalness:.65,roughness:.43});
    this.roadsideRoof=new THREE.MeshStandardMaterial({color:0xb0b8b3,metalness:.32,roughness:.56});
    this.roadsideDark=new THREE.MeshStandardMaterial({color:0x353e36,roughness:.88});
    this.roadsideGlass=new THREE.MeshStandardMaterial({color:0x89b0a8,transparent:true,opacity:.20,roughness:.17,metalness:.12,depthWrite:false});
    this.roadsideLamp=new THREE.MeshStandardMaterial({color:0xf2dfb1,emissive:0xffd7a0,emissiveIntensity:1.6,roughness:.35});
    // A single shared radial sprite gives practical lamps visible scatter on
    // mobile without adding dynamic lights or another post-processing pass.
    const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
    const glowContext=glowCanvas.getContext('2d'),gradient=glowContext.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'rgba(255,244,218,.85)');gradient.addColorStop(.18,'rgba(255,218,170,.35)');gradient.addColorStop(1,'rgba(255,200,145,0)');glowContext.fillStyle=gradient;glowContext.fillRect(0,0,64,64);
    this.roadsideGlowTexture=new THREE.CanvasTexture(glowCanvas);this.roadsideGlowTexture.colorSpace=THREE.SRGBColorSpace;
    this.roadsideGlow=new THREE.SpriteMaterial({map:this.roadsideGlowTexture,color:0xffdaa2,transparent:true,opacity:.09,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
    this.roadsideReflector=new THREE.MeshStandardMaterial({color:0xd7d4ba,emissive:0xa6a78b,emissiveIntensity:.14,roughness:.45});
    this.streetLens=new THREE.MeshStandardMaterial({color:0xffd6a0,emissive:0xffb65e,emissiveIntensity:0,roughness:.35});this.streetGlow=this.roadsideGlow.clone();this.streetGlow.fog=true;
    this.wetness=0;this.buildingCache=new Map();
    this.surfaceUniforms={surfaceWetness:{value:0},surfaceAutumn:{value:0},surfaceSnow:{value:0},surfaceSummer:{value:0}};
    for(const material of [this.roadsideMetal,this.roadsideRoof,this.roadsideDark])configureSnowMaterial(material,this.surfaceUniforms.surfaceSnow);
    this.pavements=createPavementMaterials(this.surfaceUniforms);this.concreteMaterial.dispose();this.concreteMaterial=this.pavements.concrete;this.concreteMaterial.side=THREE.DoubleSide;this.residentialLaneMaterial.dispose();this.residentialLaneMaterial=this.pavements.asphalt;
    this.buildingKit=new BuildingKit({stoneTexture:this.stoneTexture,asphaltTexture:this.asphaltTexture,snowUniform:this.surfaceUniforms.surfaceSnow,pavements:this.pavements});
    this.liminalKit=createLiminalKit(this);

    this.capGeometry=new THREE.BoxGeometry(.56,.18,.53);
    // Native EZ demo textured tufts, shared across all streamed meadow chunks.
    this.grass=createGrass({width:1.6,height:.95,bladeCount:24,color:0xffffff,minimumLight:.24,windStrength:.20});
    const grassReady=loadEZGrass().then(({geometry,map})=>{this.grass.geometry.dispose();this.grass.geometry=geometry.clone();Object.assign(this.grass.material,{map,alphaTest:.38,side:THREE.DoubleSide,forceSinglePass:true});this.grass.material.needsUpdate=true;});
    this.farTerrain=null;this.farCell='';this.treeCache=new Map();
    this.roadSamples=new Float32Array(513*4);this.roadLookup=new THREE.DataTexture(this.roadSamples,513,1,THREE.RGBAFormat,THREE.FloatType);this.roadLookup.minFilter=this.roadLookup.magFilter=THREE.NearestFilter;this.roadRange=new THREE.Vector2(-1024,4);
    this.nearCoverageData=new Uint8Array(this.gridSize*this.gridSize*4);
    this.nearCoverage=new THREE.DataTexture(this.nearCoverageData,this.gridSize,this.gridSize,THREE.RGBAFormat);
    this.nearCoverage.minFilter=THREE.NearestFilter;this.nearCoverage.magFilter=THREE.NearestFilter;
    this.nearCoverageOrigin=new THREE.Vector2();this.coverageKey='';
    this.configureGround(this.terrainMaterial);this.configureGround(this.farMaterial);this.branchMaterial=this.roadMaterial.clone();this.configureRoad();configureAuxiliarySurfaces(this);
    this.centerPaintMaterial=this.paintMaterial.clone();this.centerPaintMaterial.color.setHex(0xbda15b);this.centerPaintMaterial.onBeforeCompile=this.paintMaterial.onBeforeCompile;this.centerPaintMaterial.customProgramCacheKey=this.paintMaterial.customProgramCacheKey;
    this.configureGrass();
    this.vegetation=new Vegetation(scene,{seed:this.seed,mobile:false});
    this.undergrowth=createUndergrowth(this.vegetation);this.surfaceDetails=createSurfaceDetails(this);this.discoveryRenderer=createDiscoveryRenderer(this);
    this.authoredRenderer=createAuthoredDiscoveryRenderer(this);this.authoredWayfinding=createAuthoredWayfinding(this);this.discoverySilhouettes=createDiscoverySilhouettes(this);this.roadSignRenderer=createRoadSignRenderer(this);
    this.backdrop=createWorldBackdrop(this);
    this.forestImpostors=createForestImpostors(this);this.vegetation.impostors=this.forestImpostors;
    this.ready=Promise.all([...textureLoads,grassReady,this.vegetation.ready,this.forestImpostors.ready,this.undergrowth.ready,this.buildingKit.landmarks.ready,new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/polyhaven-painted-bench.glb').then(model=>{this.benchModel=model.scene;})]).then(()=>this.discoverySilhouettes.prepare());
  }


  configureGround(material) { configureGround(this,material); }
  configureRoad() { configureRoad(this); }
  configureGrass() {configureGrassCover(this);}
  treesAt(cx,cz){return finishBuild(this.buildTreePlacements(cx,cz));}
  *buildTreePlacements(cx,cz,cache=true){
    if(Math.abs(this.boundary().offset(cx*(this.size||64),cz*(this.size||64)))>2248)return [];
    this.treeCache ||= new Map();const key=`${cx},${cz}`;if(this.treeCache.has(key))return this.treeCache.get(key);
    const size=this.size||64,trees=[],ox=cx*size,oz=cz*size;
    for(let i=0;i<96;i++) {
      if(i%4===0)yield;
      const x=(hash(cx*131+i,cz,this.seed+12)-.5)*size,z=(hash(cx,cz*131+i,this.seed+23)-.5)*size,wx=ox+x,wz=oz+z,d=Math.abs(wx-this.roadCenter(wz));
      const grove=noise(wx/95,wz/95,this.seed+701),random=hash(cx*53+i,cz*71-i,this.seed+51),place=this.regionAt(wz),site=this.siteAt(wz);
      const forest=this.forestAt(wx,wz),density=(.10+forest*.92)*(1-(place.grassland||0))**3,spacing=4.6;
      if(random>=density||d>2200||d<this.roadHalfWidth(wz)+5.4||!trees.every(t=>Math.hypot(t.x-x,t.z-z)>spacing))continue;
      const y=this.groundHeightAt(wx,wz)-.06;if(y>1450||y<1)continue;
      const slopeX=(this.heightAt(wx+3,wz)-this.heightAt(wx-3,wz))/6,slopeZ=(this.heightAt(wx,wz+3)-this.heightAt(wx,wz-3))/6;
      if(Math.hypot(slopeX,slopeZ)>1.25)continue;
      if(!this.signTreeExcludes(wx,wz)&&!this.discoveryExcludes(wx,wz,2.8)&&!this.neighborhoodLaneAt(wx,wz) && (!site.active||Math.abs(wz-site.z)>25||d>38) && !this.buildingInfluence(wx,wz) && !this.liminalExcludes(wx,wz) && !this.branchExcludes(wx,wz,5) && !this.flyoverSignExcludes(wx,wz) && !this.waterAt(wx,wz))trees.push({id:`${cx},${cz}:${i}`,x,y,z,wx,wz,forest,scale:(.95+hash(cx+i,cz-i,this.seed+30)*1.35),conifers:place.conifers,rotation:hash(cx+i,cz+19,this.seed)*Math.PI*2});
    }
    if(cache)this.treeCache.set(key,trees);return trees;
  }

  authored(){return this.authoredSitePlanner ||= createAuthoredSites(this);}
  detailAllowed(x,z,margin=0){return this.boundary().detailAllowed(x,z,margin)||this.authored().detailAllowed(x,z,margin);}
  authoredExcludes(x,z,margin=0){return !!this.authored().influence(x,z,margin);}
  discoveryPlansNear(z,radius=64){
    this.discoveryPlanner ||= createDiscoveryPlanner(this.seed,{placesNear:(z,r)=>this.placesNear(z,r),buildingLotsNear:(z,r)=>this.buildingLotsNear(z,r),roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),groundHeightAt:(x,z)=>this.groundHeightAt(x,z),roadHalfWidth:z=>this.roadHalfWidth(z),regionAt:z=>this.regionAt(z),waterAt:(x,z)=>!!this.waterAt(x,z)});
    return this.discoveryPlanner.near(z,radius);
  }
  discoveryExcludes(x,z,margin=.5){return this.authoredExcludes(x,z,margin)||this.discoveryPlansNear(z,8).some(e=>Math.hypot(x-e.x,z-e.z)<e.radius+margin);}
  billboardAt(cell){
    this.billboardCache ||= new Map();if(this.billboardCache.has(cell))return this.billboardCache.get(cell);
    const z=cell*384,region=this.regionAt(z);let plan=null;
    if(region.grassland<.15&&region.weights.mountain<.4&&!this.liminalNear(z,110)){
      const host=this.buildingLotsNear(z,280).filter(l=>!l.settlement&&z-l.routeZ>45&&z-l.routeZ<260).sort((a,b)=>Math.abs(a.routeZ-z)-Math.abs(b.routeZ-z))[0];
      if(host&&hash(cell,77,this.seed+783)>.25){
        const massive=hash(cell,3,this.seed+783)>.86,scale=massive?1.8:1,side=host.side,x=this.roadCenter(z)+side*(massive?25:18);
        if(!this.buildingInfluence(x,z)&&!this.branchExcludes(x,z,8)&&!this.waterAt(x,z)&&Math.abs(this.heightAt(x-3,z)-this.heightAt(x+3,z))<2){const campaign=districtCampaign(this.seed,host.routeZ);plan={id:`campaign-board:${host.index}`,cell,z,x,side,massive,scale,width:6.5*scale,posterIndex:campaign.posterIndex,hostId:host.id||String(host.index),districtId:campaign.id,family:campaign.family};}
      }
    }
    if(this.billboardCache.size>=96)this.billboardCache.delete(this.billboardCache.keys().next().value);this.billboardCache.set(cell,plan);return plan;
  }
  billboardExcludes(x,z){
    const plan=this.billboardAt(Math.round(z/384));if(!plan)return false;
    return [-85,-40,0,40,85].some(offset=>sightlineContains(x,z,plan,{x:this.roadCenter(plan.z+offset),z:plan.z+offset},plan.width,7));
  }
  roadSigns(){return this.roadSignPlanner ||= createRoadSignPlanner(this);}
  signTreeExcludes(x,z){
    if(this.authored().treeExcludes(x,z,3)||this.billboardExcludes(x,z)||this.roadSigns().treeExcludes(x,z))return true;
    for(const place of this.placesNear(z,80))for(const e of place.elements){
      if(!['notice_board','bus_shelter'].includes(e.kind))continue;
      const sign={x:this.roadCenter(e.z)+e.side*e.offset,z:e.z};
      for(const offset of [-35,0,35])if(sightlineContains(x,z,sign,{x:this.roadCenter(e.z+offset),z:e.z+offset},2,7))return true;
    }
    return false;
  }

  forestAt(x,z,fieldOverride=undefined) {
    const place=this.regionAt(z),d=Math.abs(x-this.roadCenter(z));
    if(place.grassland===1)return 0;
    const patch=noise(x/150,z/280,this.seed+1901)*.5+.5;
    // Long forest reaches open naturally into village cores and occasional meadows.
    const woodland=THREE.MathUtils.smoothstep(patch,.32,.68);
    const villageEdge=1-place.weights.village*.85;
    const field=fieldOverride===undefined?this.ruralFieldAt(z):fieldOverride,openField=field?1-.86*field.weight:1;
    const mountainWoodland=Math.max(place.weights.mountain,THREE.MathUtils.smoothstep(d,180,550))*(.72+.25*woodland);
    return Math.min(1,Math.max(mountainWoodland,Math.max(.02,woodland)*(place.woodland??1)))*villageEdge*openField*(.72+.28*THREE.MathUtils.smoothstep(d,8,20));
  }
  liminalNear(z,radius=80){
    const plan=this.placeModules().ruralAt(Math.round((z-96)/640));
    return plan && !this.authored().near(plan.z,100).some(p=>Math.abs(p.routeZ-plan.z)<100) && ['underpass','overpass','fountain_plaza','playground','monumental_billboard','lonely_tower'].includes(plan.type) && Math.abs(plan.z-z)<radius ? plan : null;
  }
  villageSpaceAt(x,z){
    if(this.regionAt(z).weights.village<.6)return false;
    const d=Math.abs(x-this.roadCenter(z));
    if(this.fogTownAt(z)>.3&&d>this.roadHalfWidth(z)&&d<10.6)return true;
    if(d>this.roadHalfWidth(z)+.45&&d<this.roadHalfWidth(z)+2.15)return true;
    return this.nearbyLotsAt(z).some(l=>{const c=l.commons;return c&&Math.abs(z-c.z)<c.halfLength+1&&(x-this.roadCenter(z))*c.side>c.near-1&&(x-this.roadCenter(z))*c.side<c.far+1;});
  }
  liminalExcludes(x,z){
    if(this.villageSpaceAt(x,z))return true;
    const site=this.liminalKit && this.liminalNear(z,55);if(!site)return false;
    const dx=x-this.roadCenter(site.z),dz=z-site.z;
    const angle=Math.atan((this.roadCenter(site.z+1)-this.roadCenter(site.z-1))/2),c=Math.cos(angle),s=Math.sin(angle);
    const lx=c*dx-s*dz,lz=s*dx+c*dz;
    return site.elements.some(e=>{
      if(e.kind==='tunnel_shell'||e.kind==='overpass_deck')return Math.abs(lx)<Math.max(e.offset||12,13)+4&&Math.abs(lz)<(e.length||34)/2+5;
      return ['dry_fountain','play_structure','strange_billboard','watchtower'].includes(e.kind)&&Math.hypot(lx-e.side*e.offset,lz)<(e.footprintRadius||e.extent||9)+2;
    });
  }
  ruralFieldAt(z){
    const region=this.regionAt(z);if(region.grassland>.01)return {type:region.tallGrass>.3?'wild_field':'pasture',weight:region.grassland,tall:region.tallGrass};
    const plan=this.placeModules().ruralAt(Math.round((z-96)/640));
    if(!plan||!['farmland','wild_field','barren'].includes(plan.type))return null;
    const weight=1-THREE.MathUtils.smoothstep(Math.abs(z-plan.z),plan.radius*.42,plan.radius);
    return weight>0?{type:plan.type,weight}:null;
  }
  grasslandStart(biome){this.regions ||= createRegions(this.seed);for(let i=0;i<120;i++){for(const index of i?[-i,i]:[0]){const a=this.regions.anchor(index);if(a.biome===biome)return a.z;}}return 180;}
  roadCenter(z) { this.route ||= createRoute(this.seed);return this.route.center(z); }
  roadHeight(z) { this.route ||= createRoute(this.seed);return this.route.height(z); }
  landscape() { this.route ||= createRoute(this.seed);return this.route.landscape; }
  boundary(){return this.worldBoundary ||= createWorldBoundary(this.seed,{roadCenter:z=>this.roadCenter(z),baseHeight:(x,z)=>this.landscape().rawHeight(x,z),uplift:z=>this.landscape().uplift(z)});}
  waterLevelAt(x,z){
    const authoredWater=this.authored().waterAt(x,z);if(authoredWater)return authoredWater.level;
    if(this.authoredExcludes(x,z,2))return null;
    const large=this.boundary().waterLevelAt(x,z);
    if(large!==null&&this.heightAt(x,z)<large-.1)return large;
    if(Math.abs(x-this.roadCenter(z))>640)return null;
    const entry=this.landscape().lakeAt(x,z);
    return entry&&entry.distance<1&&this.heightAt(x,z,true)<entry.lake.level-.1?entry.lake.level:null;
  }
  bridgeAt(z) { this.route ||= createRoute(this.seed);return this.route.bridgeAt(z); }
  waterAt(x,z) { if(this.authored().waterAt(x,z))return true;if(this.authoredExcludes(x,z,2))return false;if(Math.abs(x-this.roadCenter(z))>640)return this.waterLevelAt(x,z)!==null;const entry=this.landscape().lakeAt(x,z);return !!entry && this.landscape().height(x,z)<entry.lake.level; }
  roadSurfaceAt(x,z) { return this.bridgeAt(z)||(this.authored().underpassAt(z)&&Math.abs(x-this.roadCenter(z))<this.roadHalfWidth(z)+2)?this.roadHeight(z):this.heightAt(x,z); }
  branchAt(z) { this.branches ||= createBranchPlanner(this.seed,{regionAt:q=>this.regionAt(q),placesNear:(q,r)=>this.placesNear(q,r),siteAt:q=>this.siteAt(q),bridgeAt:q=>this.bridgeAt(q),reservedAt:(a,b)=>this.authored().junctionsNear((a+b)/2,(b-a)/2+100).length>0||!!this.authored().underpassAt((a+b)/2)});return this.branches.sample(z); }
  branchAccess(side,z) { const b=this.branchAt(z),half=this.roadHalfWidth(z);return !!b&&b.join&&b.side===side&&b.offset+b.halfWidth>half&&b.offset<half+b.halfWidth+7; }
  flyoverSignExcludes(x,z) {
    this.branchAt(z);const index=Math.round((z-320)/this.branches.limits.spacing);
    for(let i=index-1;i<=index+1;i++){
      const plan=this.branches.plan(i);if(!plan)continue;
      for(const a of flyoverApproaches(plan)){
        const approach=(z-a.z)*-a.travel;if(approach< -8||approach>32)continue;
        const b=this.branchAt(a.z),outer=Math.max(this.roadHalfWidth(a.z),b?b.offset+b.halfWidth:0);
        const sx=this.roadCenter(a.z)+a.side*(outer+3.8);
        if(Math.abs(x-sx)<6)return true;
      }
    }
    return false;
  }
  branchExcludes(x,z,margin=0) { const b=this.branchAt(z);return !!b&&b.offset+b.halfWidth>this.roadHalfWidth(z)&&Math.abs(x-(this.roadCenter(z)+b.side*b.offset))<b.halfWidth+margin; }
  roadSection(z) { this.route ||= createRoute(this.seed);return this.route.crossSection(z,this.regionAt(z).weights); }
  roadHalfWidth(z) { return this.roadSection(z).halfWidth; }
  regionAt(z) { this.regions ||= createRegions(this.seed);return this.regions.sample(z); }
  barrierAt(side,z) {
    this.roadside ||= createRoadsidePlanner(this.seed,{regionAt:z=>this.regionAt(z),heightAt:(x,z)=>this.heightAt(x,z),roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),roadHalfWidth:z=>this.roadHalfWidth(z),bridgeAt:z=>this.bridgeAt(z)||this.authored().underpassAt(z),accessAt:(side,z)=>this.branchAccess(side,z)||this.fogTownAt(z)>.5||this.buildingAccess(side,z)||this.nearbyLotsAt(z).some(l=>l.commons&&l.side===side&&Math.abs(z-l.commons.z)<l.commons.halfLength+3)});
    return this.roadside.sample(side,z);
  }
  roadsideNear(z,radius=96) {
    const segments=[];
    for(const side of [-1,1])for(let q=Math.floor((z-radius)/2)*2;q<z+radius;q+=2){
      const b=this.barrierAt(side,q+1),last=segments.at(-1);
      if(last&&last.side===side&&last.kind===b.kind&&last.end===q){last.end=q+2;continue;}
      segments.push({side,kind:b.kind,type:b.kind,start:q,end:q+2,height:b.height,offset:b.offset});
    }
    return segments;
  }
  heightAt(x,z,natural=false) {
    const rx=this.roadCenter(z),d=Math.abs(x-rx)-(this.roadHalfWidth(z)-8.1),s=this.seed,roadY=this.roadHeight(z);
    if(d>=1000){const h=this.boundary().heightAt(x,z);return natural?h:this.authored().height(x,z,h);}
    const lake=this.landscape().lakeAt(x,z),bridge=this.bridgeAt(z);
    // A complete grid triangle must fit on the graded shelf. A 25 cm buffer
    // let 4 m terrain triangles sag below the road or cut through its edges.
    if(d<=14.1){
      const shelf=roadY+.018*Math.sin(x*.35+z*.035)*Math.sin(z*.10);
      if(!bridge)return !natural&&this.authored().underpassAt(z)?this.authored().height(x,z,shelf):shelf;
      const taper=THREE.MathUtils.smoothstep(z,bridge.start,bridge.start+12)*(1-THREE.MathUtils.smoothstep(z,bridge.end-12,bridge.end));
      // Cut high lake banks below the deck instead of letting terrain block
      // the bridge landing. The deck remains the driving surface above water.
      return THREE.MathUtils.lerp(shelf,Math.min(shelf-.8,this.landscape().height(x,z)),taper);
    }
    const place=this.regionAt(z),mountain=place.weights.mountain,village=place.weights.village;
    const hillside=.5+.5*Math.tanh((x-rx)*place.mountainSide/28);
    const landscape=THREE.MathUtils.smoothstep(d,10,115);
    const rural=roadY+landscape*(hillside*(28+9*noise(x/190,z/320,s+17))-(1-hillside)*(14+5*noise(x/170,z/280,s+51)))
      +landscape*noise(x/85,z/130,s+61)*2.0+THREE.MathUtils.smoothstep(d,120,420)*(35+26*noise(x/260,z/300,s+83));
    // A road shelf with a downhill valley on one side and rocky ridges on the
    // other. The shoulder stays continuous with the safe shared route.
    const uphill=.5+.5*Math.tanh((x-rx)*place.mountainSide/35);
    const rise=THREE.MathUtils.smoothstep(d,10,250)*(125+55*noise(x/240,z/320,s+83))+THREE.MathUtils.smoothstep(d,140,600)*145;
    const valley=THREE.MathUtils.smoothstep(d,7,78)*(53+7*noise(x/170,z/270,s+107));
    // Local rock shelves on the uphill side, blended out at the road edge.
    // The low amplitude preserves a continuous driving surface and collider.
    const rockShelves=(noise(x/12,z/19,s+143)*1.45+noise(x/6,z/10,s+149)*.35)*THREE.MathUtils.smoothstep(d,12,34)*uphill;
    // Expose the mountain flank near the road, while keeping the first
    // few metres of shoulder smooth and the opposite side a genuine valley.
    const mountainShoulder=16*THREE.MathUtils.smoothstep(d,10,60)*uphill;
    const alpine=roadY+rise*(.20+.80*uphill)-valley*(1-.80*uphill)+noise(x/35,z/65,s+117)*1.4+rockShelves+mountainShoulder;
    const terraces=(Math.sin(x*.043+noise(x/130,z/180,s+307)*2)*2.2+noise(x/17,z/23,s+311)*2.5)*place.crags*THREE.MathUtils.smoothstep(d,15,48)*uphill;
    let land=THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.landscape().rawHeight(x,z),rural,.45),alpine+terraces+18*place.crags*uphill*THREE.MathUtils.smoothstep(d,19,28),mountain);
    land=roadY+(land-roadY)*place.relief;
    const rollingField=roadY+noise(x/180,z/260,s+2101)*9+noise(x/70,z/110,s+2111)*2.2;
    land=THREE.MathUtils.lerp(land,rollingField,place.grassland||0);
    const villageField=roadY+noise(x/110,z/170,s+119)*3+d*.018;
    land=THREE.MathUtils.lerp(land,villageField,village*.85*(1-THREE.MathUtils.smoothstep(d,65,210)));
    const shoulderEnd=THREE.MathUtils.lerp(70,24,mountain),detail=noise(x/14,z/14,s+93)*.16;
    let height=THREE.MathUtils.lerp(roadY,land+detail,THREE.MathUtils.smoothstep(d,14.1,Math.max(30,shoulderEnd)));
    const coast=this.boundary().coastAt(z,x<rx?-1:1);
    if(coast&&coast.weight>0){const bank=THREE.MathUtils.lerp(roadY,coast.plan.level+2,THREE.MathUtils.smoothstep(d,18,coast.shore));height=THREE.MathUtils.lerp(height,bank,coast.weight*THREE.MathUtils.smoothstep(d,18,120));}
    if(d>640){const h=THREE.MathUtils.lerp(height,this.boundary().heightAt(x,z),THREE.MathUtils.smoothstep(d,640,1000));return natural?h:this.authored().height(x,z,h);}
    // Planning samples the exact pre-development terrain without entering the
    // place planner again through building or landmark grading.
    if(natural)return height;
    const lot=this.buildingInfluence(x,z);
    let graded=lot?THREE.MathUtils.lerp(height,lot.height,lot.weight):height;
    // Grade the whole landmark pad and feather it into the natural ground. This
    // same height function feeds visual terrain, vegetation and Rapier collision.
    const site=this.liminalKit && d<46 && this.liminalNear(z,80);
    const element=site?.elements?.find(e=>e.kind==='play_structure'||e.kind==='dry_fountain');
    if(element){
      const slope=(this.roadCenter(element.z+1)-this.roadCenter(element.z-1))/2,angle=Math.atan(slope),c=Math.cos(angle),sn=Math.sin(angle);
      const dx=x-this.roadCenter(element.z),dz=z-element.z,lx=c*dx-sn*dz,lz=sn*dx+c*dz;
      const halfWidth=element.kind==='play_structure'?7.5:5.25,halfDepth=element.kind==='play_structure'?5.5:5.25;
      const edge=Math.max(Math.abs(lx-element.side*element.offset)-halfWidth,Math.abs(lz)-halfDepth,0);
      const blend=(1-THREE.MathUtils.smoothstep(edge,0,7))*THREE.MathUtils.smoothstep(d,9,11);
      graded=THREE.MathUtils.lerp(graded,this.roadHeight(element.z),blend);
    }
    // Grade the whole approach corridor before drawing the independent deck.
    // The earth fill fades into an under-deck cutting without height switches.
    const branch=this.branchAt(z);
    if(branch){const distance=Math.abs(x-rx-branch.signedOffset),blend=1-THREE.MathUtils.smoothstep(distance,branch.halfWidth+4,branch.halfWidth+10),landing=1-THREE.MathUtils.smoothstep(branch.rise,.5,3),cut=Math.min(graded,roadY+branch.rise-.85);graded=THREE.MathUtils.lerp(graded,THREE.MathUtils.lerp(cut,roadY,landing),blend);}
    const lane=this.neighborhoodLaneAt(x,z);if(lane>0)graded=THREE.MathUtils.lerp(graded,roadY,lane);
    if(lake){const weight=(1-THREE.MathUtils.smoothstep(lake.distance,.90,lake.lake.id.startsWith('shore:')?1.6:1.12))*THREE.MathUtils.smoothstep(d,14.1,22);graded=THREE.MathUtils.lerp(graded,this.landscape().height(x,z),weight);}
    return this.authored().height(x,z,graded);
  }
  groundHeightAt(x,z) {
    // Barycentric height on exactly the visible 4 m terrain triangles.
    const step=4,x0=Math.floor(x/step)*step,z0=Math.floor(z/step)*step,u=(x-x0)/step,v=(z-z0)/step;
    this.surfaceHeightCache||=new Map();const sample=(x,z)=>{const key=`${x},${z}`;if(this.surfaceHeightCache.has(key))return this.surfaceHeightCache.get(key);const y=this.heightAt(x,z);if(this.surfaceHeightCache.size>=32768)this.surfaceHeightCache.delete(this.surfaceHeightCache.keys().next().value);this.surfaceHeightCache.set(key,y);return y;};
    const a=sample(x0,z0),b=sample(x0+step,z0),c=sample(x0,z0+step),d=sample(x0+step,z0+step);
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  groundNormalAt(x,z){const e=.18;return new THREE.Vector3(-(this.groundHeightAt(x+e,z)-this.groundHeightAt(x-e,z))/(e*2),1,-(this.groundHeightAt(x,z+e)-this.groundHeightAt(x,z-e))/(e*2)).normalize();}
  rocksNear(z,radius=96){const rocks=[];for(let cx=-2;cx<=2;cx++)for(let cz=Math.floor((z-radius)/64);cz<=Math.ceil((z+radius)/64);cz++)rocks.push(...surfaceDetailsAt(this,cx,cz).rocks);return rocks;}
  placeModules() {
    this.regions ||= createRegions(this.seed);
    return this.placePlanner ||= createPlaceModules(this.seed,{regions:this.regions,roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),terrainHeight:(x,z)=>this.heightAt(x,z,true),waterAt:(x,z)=>!!this.landscape().lakeAt(x,z),settlementLots:v=>this.settlementLots(v)});
  }
  placesNear(z,radius=64){return this.placeModules().near(z,radius).filter(p=>!this.landscape().lakeAt(this.roadCenter(p.z),p.z)).map(p=>({...p,elements:p.elements.filter(e=>!this.authoredExcludes(this.roadCenter(e.z)+e.side*e.offset,e.z,5))}));}
  buildingAt(index) {
    this.buildingCache ||= new Map();
    if(!this.buildingCache.has(index)){
      const plan=this.placeModules().ruralAt(index),mapping={roadside_cafe:'cafe',lodge:'lodge',service_stop:'service'};
      this.buildingCache.set(index,plan&&mapping[plan.type]?buildingLotAt(index,this.seed,z=>this.roadCenter(z),z=>this.roadHeight(z),{type:mapping[plan.type],side:plan.side,styles:plan.context?.setting==='rural_highway'?['cafe','diner','fast_food']:undefined}):null);
    }
    if(this.buildingCache.size>24)this.buildingCache.delete(this.buildingCache.keys().next().value);
    return this.buildingCache.get(index);
  }
  settlementLots(village) {
    this.settlementCache ||= new Map();
    if(!this.settlementCache.has(village.id))this.settlementCache.set(village.id,{z:village.z,lots:createSettlementLots(village,this.seed,z=>this.roadCenter(z),z=>this.roadHeight(z))});
    const lots=this.settlementCache.get(village.id).lots;
    if(this.settlementCache.size>8)this.settlementCache.delete(this.settlementCache.keys().next().value);
    return lots;
  }
  buildingLotsNear(z,radius=64) {
    const lots=[];
    for(let i=Math.ceil((z-radius-96)/640);i<=Math.floor((z+radius-96)/640);i++){
      const lot=this.buildingAt(i);if(lot)lots.push(lot);
    }
    this.regions ||= createRegions(this.seed);
    for(const village of this.regions.villageCentersNear(z,radius+32))for(const lot of this.settlementLots(village))if(Math.abs(lot.routeZ-z)<=radius+8)lots.push(lot);
    this.landmarkPlanner ||= createLandmarkPlanner(this.seed,{roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),terrainHeight:(x,z)=>this.heightAt(x,z,true),waterAt:(x,z)=>!!this.landscape().lakeAt(x,z),bridgeAt:z=>this.bridgeAt(z),branchAt:z=>this.branchAt(z),roadHalfWidth:z=>this.roadHalfWidth(z),occupiedLots:v=>{const lots=[...this.settlementLots(v)];for(let i=Math.ceil((v.z-400-96)/640);i<=Math.floor((v.z+400-96)/640);i++){const l=this.buildingAt(i);if(l)lots.push(l);}return lots;}});
    for(const village of this.regions.villageCentersNear(z,radius+440)){const lot=this.landmarkPlanner.plan(village);if(lot&&Math.abs(lot.routeZ-z)<=radius+(lot.reachAlong||8))lots.push(lot);}
    return lots.filter(lot=>!this.authoredExcludes(lot.x,lot.z,Math.max(lot.width||12,lot.depth||12))&&!this.landscape().lakeAt(lot.x,lot.z)&&!this.bridgeAt(lot.routeZ));
  }
  neighborhoodLanesNear(z,radius=64){return this.buildingLotsNear(z,radius+150).filter(l=>l.neighborhood).flatMap(l=>blockLanes(l.neighborhood)).filter(l=>z+radius>=l.z0&&z-radius<=l.z1);}
  neighborhoodLaneAt(x,z){if(this.regionAt(z).weights.village<.7||Math.abs(x-this.roadCenter(z))>105)return 0;this.neighborhoodLaneCache ||= new Map();const key=Math.floor(z/64);if(!this.neighborhoodLaneCache.has(key)){if(this.neighborhoodLaneCache.size>=64)this.neighborhoodLaneCache.delete(this.neighborhoodLaneCache.keys().next().value);this.neighborhoodLaneCache.set(key,this.nearbyLotsAt(z).filter(l=>l.neighborhood).flatMap(l=>blockLanes(l.neighborhood)));}return laneInfluence(this.neighborhoodLaneCache.get(key),x,z,q=>this.roadCenter(q));}
  nearbyLotsAt(z) {
    this.lotCellCache ||= new Map();const key=Math.floor(z/64);
    if(!this.lotCellCache.has(key))this.lotCellCache.set(key,this.buildingLotsNear((key+.5)*64,170));
    const lots=this.lotCellCache.get(key);
    if(this.lotCellCache.size>64)this.lotCellCache.delete(this.lotCellCache.keys().next().value);
    return lots;
  }
  buildingInfluence(x,z) {
    if(Math.abs(x-this.roadCenter(z))>220)return null;
    let best=null;
    for(const lot of this.nearbyLotsAt(z)){
      const c=Math.cos(lot.angle),s=Math.sin(lot.angle),dx=x-lot.x,dz=z-lot.z;
      const u=c*dx-s*dz,radial=s*dx+c*dz+lot.offset;
      const edge=Math.max(Math.abs(u)-lot.lotHalfWidth,lot.near-radial,radial-lot.far,0);
      const weight=(1-THREE.MathUtils.smoothstep(edge,4,16))*THREE.MathUtils.smoothstep(Math.abs(x-this.roadCenter(z)),8.35,11.5);
      if(weight>.00001&&(!best||weight>best.weight))best={height:lot.y-.12,weight,index:lot.index};
    }
    return best;
  }
  buildingAccess(side,z) { return this.authored().cluesNear(z,16).some(c=>c.kind==='map'&&c.side===side&&Math.abs(z-c.z)<13)||this.authored().junctionsNear(z,12).some(j=>j.side===side)||this.neighborhoodLaneAt(this.roadCenter(z)+side*10,z)>.5 || this.branchAccess(side,z) || this.nearbyLotsAt(z).some(lot=>!lot.residentialRow&&lot.side===side&&Math.abs(z-lot.routeZ)<(lot.accessHalfWidth??6)) || this.placesNear(z,32).some(place=>place.elements.some(e=>(e.kind==='bus_shelter'||e.kind==='pull_off')&&e.side===side&&Math.abs(z-e.z)<(e.kind==='pull_off'?(e.length||35)/2:7))); }
  placeCollidersNear(z,radius=96){
    const result=residentialLampsNear(this,z,radius).map(l=>({id:l.id,x:l.x,y:l.y+l.height/2,z:l.z,halfExtents:[.15,l.height/2,.15]}));
    for(let i=Math.floor((z-radius-32)/64);i<=Math.ceil((z+radius+32)/64);i++)result.push(...fogTownFixtures(this,i*64).filter(p=>Math.abs(p.z-z)<=radius));
    for(const p of this.roadSigns().near(z,radius)){result.push({id:p.id+':post',x:p.x,y:p.y+.7,z:p.z,halfExtents:[.07,.7,.07]},{id:p.id+':panel',x:p.x,y:p.y+1.4+p.height/2,z:p.z,halfExtents:[p.width/2,p.height/2,.05]});}
    for(const place of this.placesNear(z,radius))for(const e of place.elements){
      if(Math.abs(e.z-z)>radius)continue;
      const shape=e.kind==='telephone_booth'?[.52,1.2,.52]:e.kind==='bus_shelter'?[.80,1.20,1.8]:e.kind==='notice_board'?[.20,1.4,1.5]:e.kind==='farm_gate'?[.1,.65,2.05]:null;
      if(!shape)continue;const x=this.roadCenter(e.z)+e.side*e.offset,y=this.heightAt(x,e.z);
      result.push({id:e.id,x,y:y+shape[1],z:e.z,halfExtents:shape});
    }
    for(const place of this.placesNear(z,radius)){const c=place.commons;if(!c)continue;
      for(const dz of [-c.halfLength+1,c.halfLength-1])for(const [offset,hy,w,d]of [[c.near+1,1.65,.09,.09],[c.far,.23,.4,1.2]]){
        const q=c.z+dz,x=this.roadCenter(q)+c.side*offset;result.push({id:c.id,x,y:this.groundHeightAt(x,q)+hy,z:q,halfExtents:[w/2,hy,d/2]});
      }
      const q=c.z-c.halfLength+4,x=this.roadCenter(q)+c.side*(c.near+1.2);result.push({id:c.id,x,y:this.groundHeightAt(x,q)+.38,z:q,halfExtents:[.21,.38,.21]});
    }
    result.push(...(this.liminalKit?.collidersNear(z,radius)||[]));
    result.push(...(this.discoveryRenderer?.collidersNear(this.discoveryPlansNear(z,radius))||[]));
    for(const p of this.authored().near(z,radius)){
      result.push(...journeyFixtureColliders(this,p).filter(b=>Math.abs(b.z-z)<radius+20));
      const boxes=this.authoredRenderer?.collidersFor?.(p)||[];
      for(const [i,b]of boxes.entries()){const [x,y,q]=b.center;result.push({id:p.id+':solid:'+i,x:p.x+x*p.c+q*p.s,y:p.y+y,z:p.z-x*p.s+q*p.c,halfExtents:b.halfExtents,rotationY:p.angle+(b.rotationY||0)});}
    }
    for(const clue of this.authored().cluesNear(z,radius)){if(clue.kind!=='billboard')continue;
      const c=Math.cos(clue.angle),s=Math.sin(clue.angle);
      for(const [i,b]of (this.authoredRenderer?.billboardCollidersFor?.(clue)||[]).entries()){const [x,y,q]=b.center;result.push({id:clue.id+':solid:'+i,x:clue.x+x*c+q*s,y:this.groundHeightAt(clue.x,clue.z)+y,z:clue.z-x*s+q*c,halfExtents:b.halfExtents,rotationY:clue.angle+(b.rotationY||0)});}
    }
    return result;
  }
  loadedBuildings() {
    const lots=[];for(const chunk of this.chunks.values())for(const lot of chunk.group.userData.buildings||[])lots.push({index:lot.index,type:lot.type,commercialStyle:lot.commercialStyle,landmark:lot.landmark?{kind:lot.landmark.kind,label:lot.landmark.label,layout:lot.landmark.layout,campus:lot.landmark.campus}:null,side:lot.side,x:lot.x,y:lot.y,z:lot.z,routeZ:lot.routeZ,width:lot.width,depth:lot.depth,residentialRow:lot.residentialRow||0,neighborhood:lot.neighborhood||null,settlement:!!lot.settlement,housing:lot.housing?{kind:lot.housing.kind,roof:lot.housing.roof,amenity:lot.housing.amenity,units:lot.housing.units,history:lot.housing.history,boundary:lot.housing.boundary,surface:lot.housing.surface,trees:lot.housing.trees.length,plants:lot.housing.plantings.length,back:lot.housing.back}:null,fogTown:!!lot.fogTown,villageId:lot.villageId});return lots.sort((a,b)=>a.routeZ-b.routeZ);
  }
  createBuildings(ox,oz,group) {return finishBuild(this.buildBuildings(ox,oz,group));}
  *buildBuildings(ox,oz,group) {
    const gardenPoints=[],buildings=[];
    for(const lot of this.buildingLotsNear(oz,64)){
      if(Math.floor((lot.x+32)/64)!==Math.round(ox/64)||Math.floor((lot.z+32)/64)!==Math.round(oz/64))continue;
      const building=this.buildingKit.create(lot);building.position.x-=ox;building.position.z-=oz;buildings.push(building);
      if(lot.landmark){
        // Preserve LOD levels; flattening these through batchBuildings would render both levels.
        const detail=building.getObjectByName('landmark-detail'),anchor=new THREE.Group();building.remove(detail);anchor.position.copy(building.position);anchor.rotation.copy(building.rotation);anchor.add(detail);group.add(anchor);
        const c=Math.cos(lot.angle),s=Math.sin(lot.angle);gardenPoints.push(...lot.landmark.plantings.map(p=>({...p,x:lot.x+p.x*c+p.z*s,z:lot.z-p.x*s+p.z*c})));
        group.userData.trees ||= [];for(const [i,t]of lot.landmark.trees.entries()){const wx=lot.x+t.x*c+t.z*s,wz=lot.z-t.x*s+t.z*c;if(this.signTreeExcludes(wx,wz))continue;group.userData.trees.push({...t,id:lot.id+':avenue:'+i,wx,wz,x:wx-ox,z:wz-oz,y:this.groundHeightAt(wx,wz)-.04});}
        group.userData.streetLamps ||= [];for(const [i,t]of lot.landmark.grounds.lamps.entries()){const x=lot.x+t.x*c+t.z*s,z=lot.z-t.x*s+t.z*c;group.userData.streetLamps.push({id:lot.id+':lamp:'+i,x,z,y:lot.y-.12,height:t.height,headX:x,headY:lot.y+t.height});}
      }
      if(!lot.housing&&!lot.landmark){const c=Math.cos(lot.angle),s=Math.sin(lot.angle);gardenPoints.push(...foundationPlantings(lot,this.seed).map(p=>({...p,x:lot.x+p.x*c+p.z*s,z:lot.z-p.x*s+p.z*c})));}
      if(lot.housing){const c=Math.cos(lot.angle),s=Math.sin(lot.angle),points=lot.housing.plantings.map(p=>({x:lot.x+p.x*c+p.z*s,z:lot.z-p.x*s+p.z*c,size:p.size,kind:p.kind}));gardenPoints.push(...points.filter(p=>!this.discoveryExcludes(p.x,p.z)&&!this.signTreeExcludes(p.x,p.z)));
        group.userData.trees ||= [];for(const [i,t]of lot.housing.trees.entries()){const wx=lot.x+t.x*c+t.z*s,wz=lot.z-t.x*s+t.z*c;if(this.discoveryExcludes(wx,wz,2.8)||this.signTreeExcludes(wx,wz))continue;group.userData.trees.push({id:lot.id+':garden:'+i,wx,wz,x:wx-ox,z:wz-oz,y:this.groundHeightAt(wx,wz)-.04,scale:t.scale,rotation:t.rotation,conifers:t.conifers,forest:.4});}
      }
      group.userData.buildings ||= [];group.userData.buildings.push(lot);yield;
    }
    const filler=neighborhoodPlantings(this.buildingLotsNear(oz,90),this.seed,ox,oz,z=>this.roadCenter(z),z=>this.roadHalfWidth(z),this.neighborhoodLanesNear(oz,40));
    const valid=p=>!this.discoveryExcludes(p.x,p.z)&&!this.signTreeExcludes(p.x,p.z)&&!this.waterAt(p.x,p.z)&&this.groundNormalAt(p.x,p.z).y>.92;
    gardenPoints.push(...filler.plants.filter(valid));group.userData.trees ||= [];
    for(const [i,t]of filler.trees.filter(p=>valid(p)&&!this.discoveryExcludes(p.x,p.z,2.8)).entries())group.userData.trees.push({id:`gap:${ox}:${oz}:${i}`,wx:t.x,wz:t.z,x:t.x-ox,z:t.z-oz,y:this.groundHeightAt(t.x,t.z)-.04,scale:t.scale,rotation:t.rotation,conifers:t.conifers,forest:.4});
    yield;batchBuildings(buildings,group);addResidentialLanes(this,ox,oz,group);addResidentialLamps(this,ox,oz,group);
    group.userData.neighborhoodPlantings={plants:gardenPoints.length,trees:filler.trees.length};
    yield;this.undergrowth.populateGarden(this,group,gardenPoints,ox,oz);
  }
  fogTownAt(z){
    const region=this.regionAt(z);if(region.weights.village<.01)return 0;
    return this.regions.villageCentersNear(z,700).filter(v=>isFogTown(v,this.seed)).reduce((weight,v)=>Math.max(weight,region.weights.village*(1-THREE.MathUtils.smoothstep(Math.abs(z-v.z),v.radius+40,v.radius+320))),0);
  }
  settlementStart(style='old_service_town'){
    this.regions ||= createRegions(this.seed);
    const villages=this.regions.villageCentersNear(180,15000).filter(v=>isFogTown(v,this.seed)===(style==='old_service_town')).sort((a,b)=>Math.abs(a.z-180)-Math.abs(b.z-180));
    const village=villages.find(v=>this.settlementLots(v).filter(l=>!this.landscape().lakeAt(l.x,l.z)&&!this.bridgeAt(l.routeZ)).length>=8);
    return village?village.z+65:180;
  }
  biomeAt(x,z) { return this.regionAt(z).name; }
  // One authored grammar per 512 m: long empty approaches, then a familiar
  // place intended for people who are conspicuously absent. Never random clutter.
  siteAt(z) {const index=Math.round((z-128)/512),center=index*512+128,place=this.regionAt(center);return {index,z:center,side:index===0?-1:hash(index,13,this.seed)>.5?1:-1,type:((index%3)+3)%3,active:!this.authored().junctionsNear(center,40).length>0&&!(place.grassland>.25)&&place.weights.countryside>.65&&hash(index,66,this.seed)>.73};}
  updateWeather(state) {
    this.weather=state||{};updateSurfaceWeather(this,this.weather);
    this.wetness=THREE.MathUtils.clamp(state?.wetness??state?.weatherAmount??0,0,1);
    const wind=THREE.MathUtils.clamp(state?.wind??.3,0,1),grassWind=this.grass.material.userData.grassUniforms;
    if(grassWind){grassWind.minimumLight.value=.008+.212*THREE.MathUtils.clamp(state?.daylight??1,0,1);grassWind.windStrength.value=.12+wind*.32;grassWind.windSpeed.value=.7+wind*.7;}
    this.roadMaterial.roughness=THREE.MathUtils.lerp(.88,.17,this.wetness);this.branchMaterial.roughness=this.roadMaterial.roughness;
    this.roadMaterial.color.setHex(0xbabcc0).multiplyScalar(1-this.wetness*.16);
    this.wallMaterial.roughness=THREE.MathUtils.lerp(1,.72,this.wetness);
    const daylight=state?.timeOfDay===undefined?1:Math.max(0,Math.sin(state.timeOfDay*Math.PI*2-Math.PI/2));
    const dimness=THREE.MathUtils.clamp((1-daylight)*.7+(state?.cloudCover??0)*.38+(state?.mist??0)*.20,0,1);
    const streetNight=practicalLightLevel(state);this.streetLens.emissiveIntensity=streetNight*3.2;this.streetGlow.opacity=streetNight*(.10+(state?.mist??0)*.12);
    this.roadsideLamp.emissiveIntensity=.55+dimness*2.7;this.roadsideGlow.opacity=.025+dimness*.11+(state?.mist??0)*.08;this.buildingKit.updateWeather(state);
  }
  createLiminalRoadside(ox,oz,group) {
    // Merge procedural architecture by material so a shelter is a handful of
    // draw calls, not dozens. All produced geometry belongs to its road chunk.
    const parts=new Map(),add=(g,m)=>{if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);};
    const box=(x,y,z,w,h,d,m,angle=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x-ox,y,z-oz);add(g,m);if(m===this.roadsideLamp){(group.userData.localLights||=[]).push({id:`roadside:${x}:${y}:${z}`,x,y:y-.08,z,color:0xffce8b,power:130});const halo=new THREE.Sprite(this.roadsideGlow);halo.position.set(x-ox,y,z-oz);const size=THREE.MathUtils.clamp(Math.max(w,d)*2.5,1.6,4.5);halo.scale.set(size,size,1);group.add(halo);}};
    const post=(x,y,z,r,h,m)=>{const g=new THREE.CylinderGeometry(r*.7,r,h,6);g.translate(x-ox,y+h/2,z-oz);add(g,m);};
    const originalSite=this.siteAt(oz),site={...originalSite,active:originalSite.active&&!this.liminalNear(originalSite.z,150)},side=site.side;
    // Campaign boards advertise actual nearby destinations. No forced opening spectacle.
    for(let cell=Math.ceil((oz-32)/384);cell*384<oz+32;cell++){
      const plan=this.billboardAt(cell);if(!plan)continue;
      const {z,x,side,massive,scale}=plan,w=plan.width,h=2.45*scale,postHeight=massive?8.0:5.8,faceY=postHeight-h*.45;
      const y=Math.max(this.heightAt(x,z),this.heightAt(x-w*.34,z),this.heightAt(x+w*.34,z));
      for(const dx of [-w*.34,w*.34]){const postZ=z-.30*scale,foot=this.heightAt(x+dx,postZ);post(x+dx,foot,postZ,.13*scale,y+postHeight-foot,this.roadsideMetal);box(x+dx,foot+.15,postZ,.48*scale,.3,.48*scale,this.concreteMaterial);}
      box(x,y+faceY,z-.2*scale,w,h,.19+.4*scale,this.roadsideRoof);
      const face=posterGeometry(w-.2,h-.2,plan.posterIndex);face.translate(x-ox,y+faceY,z-oz+.105);add(face,this.discoveryArt);const back=posterGeometry(w-.2,h-.2,plan.posterIndex);back.rotateY(Math.PI);back.translate(x-ox,y+faceY,z-oz-.11-.4*scale);add(back,this.discoveryArt);(group.userData.billboards||=[]).push({...plan,art:true});
      for(const dx of [-w*.31,w*.31]){box(x+dx,y+postHeight+.2,z+.35,.10,.08,.72,this.roadsideMetal);box(x+dx,y+postHeight+.14,z+.65,.32,.05,.18,this.roadsideLamp);(group.userData.practicalLights||=[]).push({id:`billboard:${cell}:${dx}`,kind:'billboard',position:[x+dx,y+postHeight+.08,z+.7],target:[x+dx,y+faceY-.45,z+.12],power:1500,range:20,angle:1.08,color:0xffd5a2});}
    }

    // Advance and decision signs in both directions describe the physical joins.
    // A second scenery selector must not silently remove their wayfinding.
    this.branchAt(oz);const slot=Math.round((oz-320)/this.branches.limits.spacing);
    for(let i=slot-1;i<=slot+1;i++){
      const plan=this.branches.plan(i);if(!plan)continue;
      for(const approach of flyoverApproaches(plan)){
      const {z,side,travel,decision}=approach;if(z<oz-32||z>=oz+32)continue;
      const branch=this.branchAt(z),outer=Math.max(this.roadHalfWidth(z),branch?branch.offset+branch.halfWidth:0);
      const x=this.roadCenter(z)+side*(outer+3.8),direction=side*(travel<0?1:-1),key=`${direction}:${decision}`;
      const y=this.groundHeightAt(x,z);this.flyoverSigns ||= new Map();
      if(!this.flyoverSigns.has(key)){
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const q=canvas.getContext('2d');
        q.fillStyle='#314b40';q.fillRect(0,0,512,192);q.strokeStyle='#d6dfca';q.lineWidth=5;q.strokeRect(8,8,496,176);
        q.fillStyle='#e4eadb';q.font='bold 55px sans-serif';q.textAlign='center';q.fillText('FLYOVER',230,85);
        q.font='25px sans-serif';q.fillText(decision?'TAKE THE RAMP':'EXIT AHEAD · 100 m',230,138);
        q.lineWidth=12;q.lineCap='round';q.beginPath();q.moveTo(420,136);q.lineTo(420+direction*36,82);q.moveTo(420+direction*36,82);q.lineTo(420+direction*9,88);q.moveTo(420+direction*36,82);q.lineTo(420+direction*35,112);q.stroke();
        const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
        this.flyoverSigns.set(key,new THREE.MeshStandardMaterial({map,roughness:.86,side:THREE.DoubleSide}));
      }
      post(x,y,z,.085,3.3,this.roadsideMetal);box(x,y+2.85,z,3.75,1.4,.10,this.roadsideRoof);
      const face=new THREE.PlaneGeometry(3.65,1.3);if(travel>0)face.rotateY(Math.PI);face.translate(x-ox,y+2.85,z-oz-travel*.06);add(face,this.flyoverSigns.get(key));
      (group.userData.flyoverApproaches||=[]).push({...approach,branchId:plan.id,x,y});
      }
    }

    // Thin reflective markers establish scale and a quiet repeating rhythm.
    for(let z=Math.ceil((oz-32)/24)*24;z<oz+32;z+=24)for(const side of [-1,1]){
      const x=this.roadCenter(z)+side*(this.roadHalfWidth(z)+1.05),y=this.heightAt(x,z);
      if(this.branchAccess(side,z)||this.branchExcludes(x,z,1))continue;
      box(x,y+.42,z,.075,.84,.10,this.roadsideRoof);
      box(x-side*.046,y+.69,z,.018,.11,.065,this.roadsideReflector);
    }
    // An uneven run of three lights marks an approach without urbanizing every mile.
    for(const offset of site.active?[-32,0,32]:[]){
      const z=site.z+offset;if(z<oz-32||z>=oz+32)continue;
      const x=this.roadCenter(z)+side*10.85,y=this.heightAt(x,z);
      post(x,y,z,.065,5.2,this.roadsideMetal);
      box(x-side*.46,y+5.13,z,.97,.07,.08,this.roadsideMetal);
      box(x-side*.92,y+5.08,z,.43,.12,.22,this.roadsideRoof);
      box(x-side*.92,y+5.01,z,.34,.025,.16,this.roadsideLamp);
    }
    if(site.active && site.z>=oz-32 && site.z<oz+32){
      const z=site.z,x=this.roadCenter(z),base=this.heightAt(x+side*6,z),angle=Math.atan((this.roadCenter(z+1)-this.roadCenter(z-1))/2);
      this.ribbon(z,ox,zz=>Math.min(side*(this.roadHalfWidth(zz)+.15),side*(this.roadHalfWidth(zz)+3.10)),zz=>Math.max(side*(this.roadHalfWidth(zz)+.15),side*(this.roadHalfWidth(zz)+3.10)),this.roadMaterial,group,.08,undefined,28,1).position.z=z-oz;
      // Low kerb and a continuous sidewalk stay inside the existing wall collider.
      this.ribbon(z,ox,zz=>Math.min(side*(this.roadHalfWidth(zz)+2.05),side*(this.roadHalfWidth(zz)+3.10)),zz=>Math.max(side*(this.roadHalfWidth(zz)+2.05),side*(this.roadHalfWidth(zz)+3.10)),this.concreteMaterial,group,.14,undefined,24,1).position.z=z-oz;
      const b=(dx,dy,dz,w,h,d,m)=>box(x+side*(dx+4.05+this.roadHalfWidth(z)-8.1),base+dy,z+dz,w,h,d,m,angle);
      if(site.type===0){
        // Open-front, fully roofed rural bus shelter: proportioned for humans,
        // subtly oxidized metal, empty timber bench, translucent side/rear panes.
        b(6.55,2.54,0,1.28,.14,4.3,this.roadsideRoof);
        b(6.55,2.44,0,1.15,.07,4.05,this.roadsideDark);
        for(const dx of [6.02,7.06])for(const dz of [-1.89,1.89])b(dx,1.34,dz,.065,2.35,.065,this.roadsideMetal);
        b(7.02,1.43,0,.025,1.9,3.7,this.roadsideGlass);
        for(const dz of [-1.86,1.86])b(6.54,1.43,dz,.98,1.9,.025,this.roadsideGlass);
        b(6.68,.62,0,.42,.075,2.6,this.roadsideDark);
        b(6.91,.94,0,.065,.47,2.6,this.roadsideDark);
        for(const dz of [-.96,.96])b(6.68,.39,dz,.065,.45,.065,this.roadsideMetal);
        b(6.7,2.38,0,.07,.035,1.55,this.roadsideLamp);
        // Blank timetable frame suggests infrastructure without unreadable AI lettering.
        b(7.00,1.55,-.9,.035,.48,.33,this.roadsideRoof);
        b(6.97,1.55,-.9,.015,.39,.25,this.roadsideDark);
      } else if(site.type===1){
        // Empty observation rest: a pair of benches and the same shelter grammar's posts.
        for(const dz of [-3,3]){b(6.7,.64,dz,.46,.08,2.05,this.roadsideDark);b(6.93,.96,dz,.07,.5,2.05,this.roadsideDark);for(const dz2 of [-.7,.7])b(6.68,.38,dz+dz2,.07,.46,.07,this.roadsideMetal);}
      } else {
        // A quiet maintenance stop, with an anonymous service cabinet and bollards.
        b(6.7,.84,0,.55,1.35,.88,this.roadsideRoof);b(6.41,.89,0,.025,1.12,.71,this.roadsideMetal);
        for(const dz of [-2.7,2.7])b(6.1,.52,dz,.15,.85,.15,this.roadsideDark);
      }
      // Faded parking bay dividers, with generous clear entry from the carriageway.
      for(const dz of [-10,-5,5,10])this.ribbon(z+dz,ox,Math.min(side*8.65,side*10.0),Math.max(side*8.65,side*10.0),this.paintMaterial,group,.105,undefined,.12,.12).position.z=z+dz-oz;
      group.userData.liminalSite={index:site.index,type:site.type,z:site.z,side};
    }
    // Village motifs are positioned by the same seeded place plan as its lots.
    for(const place of this.placesNear(oz,96))for(const element of place.elements){
      const z=element.z;if(z<oz-32||z>=oz+32)continue;
      const x=this.roadCenter(z)+element.side*element.offset,y=this.heightAt(x,z),side=element.side;
      this.placePalette ||= Object.fromEntries(Object.entries({cedar:0x665145,faded_sage:0x68776a,weathered_stone:0x686c65,ochre:0x776a50}).map(([name,color])=>[name,new THREE.MeshStandardMaterial({color,metalness:.28,roughness:.72})]));
      const accent=this.placePalette[element.style?.palette]||this.roadsideMetal;
      if(element.kind==='notice_board'){
        for(const dz of [-1,1])post(x+side*.15,y,z+dz,.055,1.0,this.roadsideMetal);
        box(x,y+1.9,z,.12,1.8,2.9,this.roadsideDark);
        box(x-side*.075,y+1.9,z,.025,1.7,2.8,this.roadsideRoof);
        const campaign=districtCampaign(this.seed,place.z);
        const map=wornSignFace(1.65,1.65,37);map.rotateY(-side*Math.PI/2);map.translate(x-side*.105-ox,y+1.9,z-.52-oz);add(map,this.authoredRenderer.mapMaterial);
        const backMap=wornSignFace(1.65,1.65,37);backMap.rotateY(side*Math.PI/2);backMap.translate(x+side*.105-ox,y+1.9,z-.52-oz);add(backMap,this.authoredRenderer.mapMaterial);
        const print=posterGeometry(.75,.375,campaign.familyIndex*8+campaign.variation);print.rotateY(-side*Math.PI/2);print.translate(x-side*.105-ox,y+1.9,z+.85-oz);add(print,this.discoveryArt);
        const backPrint=posterGeometry(.75,.375,campaign.familyIndex*8+campaign.variation);backPrint.rotateY(side*Math.PI/2);backPrint.translate(x+side*.105-ox,y+1.9,z+.85-oz);add(backPrint,this.discoveryArt);
        const tornTrim=new THREE.BoxGeometry(.09,.06,.65);tornTrim.rotateX(side*.16);tornTrim.translate(x-ox,y+1.0,z+1.05-oz);add(tornTrim,this.roadsideMetal);
      }else if(element.kind==='bench'){
        if(this.benchModel){const bench=this.benchModel.clone();bench.position.set(x-ox,y,z-oz);bench.rotation.y=Math.PI/2;group.add(bench);}
      }else if(element.kind==='farm_gate'){
        for(const dz of [-2,2])post(x,y,z+dz,.10,1.25,this.roadsideDark);
        for(const yy of [.43,.85])box(x,y+yy,z,.08,.10,4.0,this.roadsideDark);
      }else if(element.kind==='telephone_booth'){
        box(x,y+.06,z,1.04,.12,1.04,this.roadsideDark);box(x,y+2.35,z,1.08,.13,1.08,this.roadsideRoof);
        for(const dx of [-.46,.46])for(const dz of [-.46,.46])box(x+dx,y+1.20,z+dz,.065,2.30,.065,accent);
        box(x,y+1.42,z+.45,.88,1.36,.025,this.roadsideGlass);box(x,y+1.42,z-.45,.88,1.36,.025,this.roadsideGlass);
        box(x-side*.45,y+.45,z,.035,.70,.88,this.roadsideDark);box(x-side*.45,y+2.12,z,.045,.20,.88,this.roadsideRoof);
        box(x+side*.43,y+1.25,z,.035,.50,.32,this.roadsideMetal);
      }else if(element.kind==='village_arrival_sign'||element.kind==='village_departure_sign'||element.kind==='vacancy_sign'){
        for(const dx of [-.60,.60])post(x+dx,y,z,.055,1.65,accent);
        box(x,y+1.35,z,1.70,.72,.10,this.roadsideDark);
        const displayName=element.kind==='vacancy_sign'?place.name+' ROOMS':place.name,cacheKey=displayName+'|'+(element.style?.palette||'');this.placeSigns ||= new Map();
        if(!this.placeSigns.has(cacheKey)){
          const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');ctx.fillStyle={cedar:'#51483e',faded_sage:'#536359',weathered_stone:'#555b52',ochre:'#665b45'}[element.style?.palette]||'#3e4a3e';ctx.fillRect(0,0,512,192);ctx.strokeStyle='#bdc0a8';ctx.lineWidth=5;ctx.strokeRect(9,9,494,174);ctx.textAlign='center';ctx.fillStyle='#ddd8bc';ctx.font='48px Georgia';ctx.fillText(displayName,256,101,460);ctx.font='20px sans-serif';ctx.fillText('PLEASE DRIVE SLOWLY',256,150);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;this.placeSigns.set(cacheKey,new THREE.MeshStandardMaterial({map:tex,roughness:.95,side:THREE.DoubleSide}));
        }
        const sign=new THREE.PlaneGeometry(1.6,.62);sign.translate(x-ox,y+1.35,z+.065-oz);add(sign,this.placeSigns.get(cacheKey));
      }else if(element.kind==='bus_shelter'){
        box(x,y+2.35,z,1.6,.14,3.6,this.roadsideRoof);
        for(const dx of [-.68,.68])for(const dz of [-1.62,1.62])box(x+dx,y+1.18,z+dz,.07,2.3,.07,this.roadsideMetal);
        box(x+side*.65,y+1.28,z,.025,1.8,3.1,this.roadsideGlass);if(this.benchModel){const bench=this.benchModel.clone();bench.position.set(x-ox,y,z-oz);bench.rotation.y=Math.PI/2;group.add(bench);}
        box(x,y+2.26,z,.25,.03,1.3,this.roadsideLamp);
      }
    }
    for(const [material,list] of parts){const geometry=mergeGeometries(list,false);list.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=!material.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
  }
  terrainGeometry(ox,oz,size,segments,far=false) {return finishBuild(this.buildTerrainGeometry(ox,oz,size,segments,far));}
  *buildTerrainGeometry(ox,oz,size,segments,far=false) {
    const g=new THREE.PlaneGeometry(size,size,segments,segments);g.rotateX(-Math.PI/2);const p=g.attributes.position,colors=[],treeCover=[],fieldMask=[];
    const surrounding=[];if(!far){const cx=Math.round(ox/this.size),cz=Math.round(oz/this.size);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){surrounding.push(...(yield* this.buildTreePlacements(cx+dx,cz+dz)));yield;}}
    for(let i=0;i<p.count;i++) {
      if(i%16===0)yield;
      const x=ox+p.getX(i),z=oz+p.getZ(i),y=this.heightAt(x,z),m=noise(x/31,z/31,this.seed+33)*.5+.5;
      p.setY(i,y-(far?.04:0));g.attributes.uv.setXY(i,x/9,z/9);
      // Low-frequency grass/heather patches, rather than unrelated per-vertex noise.
      const d=Math.abs(x-this.roadCenter(z)),shade=THREE.MathUtils.lerp(.84,1.04,m),verge=1-THREE.MathUtils.smoothstep(Math.abs(d-6.5),0,3.0);
      let canopy=1;for(const tree of surrounding){const distanceSq=(x-tree.wx)**2+(z-tree.wz)**2,spread=tree.scale*tree.scale*22;if(distanceSq<spread*8){canopy*=1-Math.exp(-distanceSq/spread)*.27;canopy*=1-Math.exp(-distanceSq/(spread*.22))*.18;}}
      const groundShade=Math.max(.69,canopy);
      colors.push((.94+verge*.03)*shade*groundShade,shade*groundShade,(.91-verge*.01)*shade*groundShade);const field=this.ruralFieldAt(z);treeCover.push(Math.max(1-canopy,this.forestAt(x,z,field)*THREE.MathUtils.smoothstep(d,5.5,12)*.72));fieldMask.push(field?.type==='farmland'?field.weight*THREE.MathUtils.smoothstep(d,12,30):field?.type==='barren'?-field.weight*THREE.MathUtils.smoothstep(d,12,30):0);
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('treeCover',new THREE.Float32BufferAttribute(treeCover,1));g.setAttribute('fieldMask',new THREE.Float32BufferAttribute(fieldMask,1));g.computeVertexNormals();return g;
  }
  ribbon(oz,ox,inner,outer,material,group,raise=.06,skip,length=this.size,step=2,useGround=false,roadSurface=false) {return finishBuild(this.buildRibbon(oz,ox,inner,outer,material,group,raise,skip,length,step,useGround,roadSurface));}
  *buildRibbon(oz,ox,inner,outer,material,group,raise=.06,skip,length=this.size,step=2,useGround=false,roadSurface=false) {
    const positions=[],uv=[],indices=[];
    for(let j=0;j<=length/step;j++) {if(j%8===0)yield;const z=oz-length/2+j*step,c=this.roadCenter(z);for(const x of [c+(typeof inner==='function'?inner(z):inner),c+(typeof outer==='function'?outer(z):outer)]){positions.push(x-ox,(roadSurface?this.roadSurfaceAt(x,z):useGround?this.groundHeightAt(x,z):this.heightAt(x,z))+raise,z-oz);uv.push((x-c)/3.8,z/3.8);}}
    for(let j=0;j<length/step;j++){if(skip && skip(oz-length/2+j*step))continue;const a=j*2;indices.push(a,a+2,a+1,a+2,a+3,a+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);return mesh;
  }
  createRoad(ox,oz,group) {return finishBuild(this.buildRoad(ox,oz,group));}
  *buildRoad(ox,oz,group) {
    // One owner per longitudinal road tile. No duplicate coplanar road surfaces.
    const half=z=>this.roadHalfWidth(z);
    (yield* this.buildRibbon(oz,ox,z=>-half(z)-.5,z=>half(z)+.5,this.vergeMaterial,group,.035,undefined,this.size,2,false,true));
    (yield* this.buildRibbon(oz,ox,z=>-half(z),half,this.roadMaterial,group,.06,undefined,this.size,2,false,true));
    for(const side of [-1,1])(yield* this.buildRibbon(oz,ox,z=>side*(half(z)-.25)-.055,z=>side*(half(z)-.25)+.055,this.paintMaterial,group,.075,z=>this.branchAccess(side,z),this.size,2,false,true));
    // A broken line guides traffic into the auxiliary lane while it is still
    // joined to the carriageway; the solid edge resumes beyond the gore.
    for(const side of [-1,1])if([oz-32,oz,oz+32].some(z=>this.branchAt(z)?.side===side))(yield* this.buildRibbon(oz,ox,z=>side*(half(z)-.25)-.055,z=>side*(half(z)-.25)+.055,this.paintMaterial,group,.08,z=>{const b=this.branchAt(z);return !this.branchAccess(side,z)||b.offset-b.halfWidth-half(z)>1||((Math.floor(z/8)%2+2)%2)!==0;}));
    for(const side of [-1,1])if([oz-32,oz,oz+32].some(z=>this.branchAt(z)?.side===side))(yield* this.buildRibbon(oz,ox,z=>side*(half(z)-.25)-.055,z=>side*(half(z)-.25)+.055,this.paintMaterial,group,.08,z=>{const b=this.branchAt(z);return !this.branchAccess(side,z)||b.offset-b.halfWidth-half(z)<=1;}));
    for(const side of [-1,1])(yield* this.buildRibbon(oz,ox,side*.14-.045,side*.14+.045,this.centerPaintMaterial,group,.078,undefined,this.size,2,false,true));
    // Extra broken lane markings appear only on sufficiently broad highway sections.
    for(const side of [-1,1])(yield* this.buildRibbon(oz,ox,z=>side*half(z)*.52-.05,z=>side*half(z)*.52+.05,this.paintMaterial,group,.076,z=>half(z)<9.05||((Math.floor(z/6)%2+2)%2)!==0,this.size,2,false,true));
    yield;this.createLakeBridge(ox,oz,group);
    yield;this.createBranchRoad(ox,oz,group);
    yield;createBarriers(this,ox,oz,group);yield;addVillagePavement(this,ox,oz,group);yield;addVillageSpaces(this,ox,oz,group);yield;addFogTownStreets(this,ox,oz,group);
    for(const lot of this.buildingLotsNear(oz,48)){
      const half=lot.accessHalfWidth??6,z0=Math.max(oz-32,lot.routeZ-half),z1=Math.min(oz+32,lot.routeZ+half);
      if(z1<=z0)continue;const mid=(z0+z1)/2;
      const apron=yield* this.buildRibbon(mid,ox,z=>Math.min(lot.side*this.roadHalfWidth(z),lot.side*(lot.near??10)),z=>Math.max(lot.side*this.roadHalfWidth(z),lot.side*(lot.near??10)),this.pavements.asphalt,group,.055,undefined,z1-z0,(z1-z0)/Math.ceil(z1-z0));
      apron.position.z=mid-oz;
      // Preserve actual driveway bounds across chunk seams; rough, dirty edges
      // break wet highlights before the rectangular asphalt mesh ends.
      const positions=apron.geometry.attributes.position,span=new Float32Array(positions.count*2);
      for(let i=0;i<positions.count;i++){span[i*2]=mid+positions.getZ(i)-(lot.routeZ-half);span[i*2+1]=half*2;}
      apron.geometry.setAttribute('pavingSpan',new THREE.BufferAttribute(span,2));
    }
    // A physically traversable pull-off inherits the terrain collider and opens the rail.
    for(const place of this.placesNear(oz,100))for(const e of place.elements)if(e.kind==='pull_off'){
      const half=(e.length||35)/2,side=e.side;
      (yield* this.buildRibbon(oz,ox,z=>Math.min(side*this.roadHalfWidth(z),side*17.5),z=>Math.max(side*this.roadHalfWidth(z),side*17.5),this.roadMaterial,group,.055,z=>Math.abs(z-e.z)>half));
    }
    yield;this.createLiminalRoadside(ox,oz,group);
    yield;addUtilityLines(this,ox,oz,group);yield;addNeighborhoodWear(this,ox,oz,group);
  }
  createLakeBridge(ox,oz,group) {
    const cells=lakeBridgeCells(this,oz-32,oz+32);if(!cells.length)return;
    const positions=[],indices=[];
    const quad=(a,b,c,d)=>{const n=positions.length/3;for(const p of [a,b,c,d])positions.push(p[0]-ox,p[1],p[2]-oz);indices.push(n,n+1,n+2,n,n+2,n+3);};
    for(const cell of cells){
      const [a,b,c,d]=cell.points,top=p=>[p[0],p[1]-.018,p[2]],bottom=p=>[p[0],p[1]-.6,p[2]];
      // Actual load-bearing slab and shoulder beneath the asphalt and posts.
      quad(top(a),top(c),top(d),top(b));quad(bottom(a),bottom(b),bottom(d),bottom(c));
      if(cell.z0%32===0)for(const side of [-1,1]){
        const z=cell.z0+1,x=this.roadCenter(z)+side*this.roadHalfWidth(z)*.68,base=this.groundHeightAt(x,z),top=this.roadHeight(z)-.54,h=top-base;
        if(h>1){const g=new THREE.BoxGeometry(.85,h,1.5);g.translate(x-ox,base+h/2,z-oz);const mesh=new THREE.Mesh(g,this.concreteMaterial);mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);}
      }
    }
    for(const cell of cells)for(const edge of [0,1]){const p=cell.points[edge],q=cell.points[edge+2],n=positions.length/3;for(const v of [p,[p[0],p[1]-.6,p[2]],q,[q[0],q[1]-.6,q[2]]])positions.push(v[0]-ox,v[1],v[2]-oz);indices.push(n,n+1,n+2,n+1,n+3,n+2);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();group.add(new THREE.Mesh(g,this.concreteMaterial));group.userData.ownedGeometries.push(g);
    group.userData.lakeBridges=[...new Set(cells.map(c=>c.bridge.id))];
  }
  createLakes(ox,oz,group) {
    if(!this.boundary().detailAllowed(ox,oz))return;
    for(const lake of this.landscape().lakesNear(ox,oz,48)){
      if(Math.floor((lake.x+32)/64)!==Math.round(ox/64)||Math.floor((lake.z+32)/64)!==Math.round(oz/64))continue;
      const g=new THREE.CircleGeometry(1,48);g.rotateX(-Math.PI/2);g.scale(lake.rx,1,lake.rz);
      const mesh=new THREE.Mesh(g,this.lakeMaterial);mesh.position.set(lake.x-ox,lake.level,lake.z-oz);group.add(mesh);group.userData.ownedGeometries.push(g);
      (group.userData.lakes||=[]).push(lake.id);
    }
  }
  createBranchRoad(ox,oz,group) {
    const cells=flyoverCells(this,oz-32,oz+32);if(!cells.length)return;
    const positions=[],uv=[],indices=[],underside=[],bottomIndices=[],lines=[],lineIndices=[];
    for(const c of cells){
      const base=positions.length/3;
      for(const [x,y,z] of c.points){positions.push(x-ox,y,z-oz);uv.push(x/3.8,z/3.8);underside.push(x-ox,y-.48,z-oz);}
      indices.push(base,base+2,base+4,base+2,base+5,base+4,base+4,base+5,base+1,base+5,base+3,base+1);
      bottomIndices.push(base+4,base+2,base,base+4,base+5,base+2,base+1,base+5,base+4,base+1,base+3,base+5);
      for(const edge of [0,1]){const p=c.points[edge],q=c.points[edge+2];if(c.points[1][0]-c.points[0][0]<.5||(c.m.rise<1&&edge!==(c.m.side<0?0:1)))continue;const x0=p[0],x1=q[0],dx=edge===0?.18:-.18,n=lines.length/3;for(const [x,y,z] of [[x0+dx-.05,p[1]+.03,p[2]],[x0+dx+.05,p[1]+.03,p[2]],[x1+dx-.05,q[1]+.03,q[2]],[x1+dx+.05,q[1]+.03,q[2]]])lines.push(x-ox,y,z-oz);lineIndices.push(n,n+2,n+1,n+2,n+3,n+1);}
      if(c.m.rise>=1&&c.points[1][0]-c.points[0][0]>8&&((Math.floor(c.z0/8)%2+2)%2)===0){
        const p=c.points[4],q=c.points[5],n=lines.length/3;for(const [x,y,z] of [[p[0]-.055,p[1]+.035,p[2]],[p[0]+.055,p[1]+.035,p[2]],[q[0]-.055,q[1]+.035,q[2]],[q[0]+.055,q[1]+.035,q[2]]])lines.push(x-ox,y,z-oz);lineIndices.push(n,n+2,n+1,n+2,n+3,n+1);
      }
    }
    const make=(data,idx,material,tex)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data,3));if(tex)g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));g.setIndex(idx);g.computeVertexNormals();const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);};
    make(positions,indices,this.branchMaterial,uv);make(underside,bottomIndices,this.concreteMaterial,uv);if(lineIndices.length)make(lines,lineIndices,this.paintMaterial);
    // Exposed deck fascia makes the structure legible from below and carries
    // the same geometry continuously across streamed chunk boundaries.
    const fascia=[],fi=[];for(const c of cells)for(const edge of [0,1]){const p=c.points[edge],q=c.points[edge+2],n=fascia.length/3;for(const [x,y,z] of [[p[0],p[1],p[2]],[p[0],p[1]-.48,p[2]],[q[0],q[1],q[2]],[q[0],q[1]-.48,q[2]]])fascia.push(x-ox,y,z-oz);fi.push(n,n+1,n+2,n+1,n+3,n+2);}
    make(fascia,fi,this.concreteMaterial);
    const columns=flyoverSupports(this,oz-32,oz+32).map(p=>{const g=new THREE.BoxGeometry(.9,p.height,.9);g.translate(p.x-ox,p.y,p.z-oz);return g;});
    if(columns.length){const g=mergeGeometries(columns,false);columns.forEach(c=>c.dispose());const mesh=new THREE.Mesh(g,this.concreteMaterial);mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);}
    (group.userData.branches||=[]).push({id:cells[0].id,kind:'flyover'});
  }
  // Reuse a small, bounded reserve of instance buffers. Shared grass geometry
  // and material stay owned by the world; only instance data is recycled.
  acquireGrass(capacity) {
    this.grassPool ||= new Map();const pool=this.grassPool.get(capacity),mesh=pool?.pop()||new THREE.InstancedMesh(this.grass.geometry,this.grass.material,capacity);
    if(!mesh.userData.grassPoolCapacity){mesh.userData.grassPoolCapacity=capacity;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);}else this.reusedGrassBuffers=(this.reusedGrassBuffers||0)+1;
    mesh.count=capacity;mesh.visible=true;return mesh;
  }
  recycleGrass(mesh) {
    const capacity=mesh.userData.grassPoolCapacity;if(!capacity){mesh.dispose();return;}
    this.grassPool ||= new Map();let pool=this.grassPool.get(capacity);if(!pool){pool=[];this.grassPool.set(capacity,pool);}
    mesh.removeFromParent();mesh.count=0;mesh.boundingSphere=null;
    if(pool.length<8)pool.push(mesh);else mesh.dispose();
  }
  createChunk(cx,cz) {const chunk=finishBuild(this.buildChunk(cx,cz));this.scene.add(chunk.group);return chunk;}
  *buildChunk(cx,cz) {
    const size=this.size,ox=cx*size,oz=cz*size,g=yield* this.buildTerrainGeometry(ox,oz,size,16),group=new THREE.Group();group.position.set(ox,0,oz);group.userData.ownedGeometries=[g];
    const terrain=new THREE.Mesh(g,this.terrainMaterial);terrain.receiveShadow=true;group.add(terrain);this.createLakes(ox,oz,group);
    const trees=this.treesAt(cx,cz);group.userData.trees=[...trees];
    if(!this.detailAllowed(ox,oz,48))return {group,geometry:g};
    if(cx===0){yield* this.buildRoad(ox,oz,group);yield;this.liminalKit.populate(group,ox,oz);}yield* this.buildBuildings(ox,oz,group);
    const grass=yield* buildGrassCover(this,g,cx,cz);
    if(grass){group.add(grass);group.userData.grass=grass;}
    yield;this.undergrowth.populate(this,group,ox,oz);yield;this.surfaceDetails.populate(group,cx,cz);yield;this.discoveryRenderer.populate(group,this.discoveryPlansNear(oz,64),ox,oz);
    yield* buildAuthoredApproaches(this,group,ox,oz);yield;this.authoredWayfinding.populate(group,ox,oz);yield;this.roadSignRenderer.populate(group,ox,oz);
    for(const plan of this.authored().near(oz,80)){
      if(Math.floor((plan.x+32)/64)!==cx||Math.floor((plan.z+32)/64)!==cz)continue;
      yield;const site=this.authoredRenderer.build(plan);site.position.set(plan.x-ox,plan.y,plan.z-oz);site.rotation.y=plan.angle;group.add(site);
      registerPracticalLights(group,site,plan);
      (group.userData.authoredSites||=[]).push(plan.id);
      for(const [i,l]of (site.userData.lightSources||[]).entries()){if(l.kind==='street'&&site.userData.practicalLights?.some(p=>Math.hypot(p.position[0]-l.x,p.position[1]-l.y,p.position[2]-l.z)<.6))continue;const p=sitePoint(plan,l.x,l.z),source={...l,id:plan.id+':local:'+i,x:p.x,y:plan.y+l.y,z:p.z,angle:plan.angle};if(l.kind==='street')(group.userData.streetLamps||=[]).push({...source,headX:p.x,headY:source.y,y:plan.y+(l.ground||0)});else (group.userData.localLights||=[]).push(source);}
      const garden=(site.userData.authoredPlants||[]).map(t=>({...t,...sitePoint(plan,t.x,t.z)}));
      if(garden.length)this.undergrowth.populateGarden(this,group,garden,ox,oz);
      if(plan.waterLayout){const w=plan.waterLayout,b=w.basin,g=new THREE.CircleGeometry(1,96);g.rotateX(-Math.PI/2);g.scale(b.rx,1,b.rz);const water=new THREE.Mesh(g,this.lakeMaterial);water.position.set(b.x,w.level,b.z);site.add(water);(site.userData.ownedGeometries||=[]).push(g);}
    }
    return {group,geometry:g};
  }
  updateDistant(cx,cz) {
    const key=`${Math.floor(cx/4)},${Math.floor(cz/4)}`;if(key===this.farCell)return;this.farCell=key;
    this.farRequest={key,ox:Math.floor(cx/4)*256,oz:Math.floor(cz/4)*256};
  }
  *buildDistant({key,ox,oz}) {
    const g=yield* this.buildTerrainGeometry(ox,oz,2048,64,true),samples=new Float32Array(this.roadSamples.length);
    for(let i=0;i<=512;i++){if(i%16===0)yield;const z=oz-1024+i*4,p=this.regionAt(z);samples[i*4]=this.roadCenter(z);samples[i*4+1]=p.weights.mountain;samples[i*4+2]=p.weights.village;samples[i*4+3]=this.roadHalfWidth(z);}
    const group=new THREE.Group();group.userData.ownedGeometries=[g];group.add(new THREE.Mesh(g,this.farMaterial));group.position.set(ox,0,oz);
    yield* this.buildRibbon(oz,ox,z=>-this.roadHalfWidth(z),z=>this.roadHalfWidth(z),this.roadMaterial,group,.025,undefined,2048,4,false,true);
    for(const side of [-1,1])yield* this.buildRibbon(oz,ox,z=>side*(this.roadHalfWidth(z)-.25)-.055,z=>side*(this.roadHalfWidth(z)-.25)+.055,this.paintMaterial,group,.035,undefined,2048,4,false,true);
    return{group,samples,oz,key};
  }
  release(chunk) {this.undergrowth?.release(chunk.group);this.scene.remove(chunk.group);const owned=new Set(),grass=[];chunk.group.traverse(o=>{for(const g of o.userData.ownedGeometries||[])owned.add(g);if(o.isInstancedMesh){if(o.userData.grassPoolCapacity)grass.push(o);else o.dispose();}});for(const o of grass)this.recycleGrass(o);for(const g of owned)g.dispose();}
  preload(position) {
    if(this.boundary().outside(position.x,position.z))return this.state;
    this.preloading=true;
    try{this.update(position);while(this.chunkJob||this.farJob||this.farRequest||this.streamCursor<this.pendingChunks.length)this.update(position);}
    finally{this.preloading=false;}
    this.backdrop?.update(position,this.weather,true);
    return this.state;
  }
  readyAround(position,radius=180){
    const plan=chunkWindow(position,{size:this.size,radius:this.radius});
    if(plan.wanted.some(c=>Math.hypot(Math.max(0,Math.abs(c.x*this.size-position.x)-32),Math.max(0,Math.abs(c.z*this.size-position.z)-32))<radius&&!this.chunks.has(c.key)))return false;
    for(const record of this.vegetation.records.values())if(Math.hypot(record.t.wx-position.x,record.t.wz-position.z)<100&&!record.full&&!this.vegetation.error)return false;
    return true;
  }
  prioritizeJourney(tiles,position){
    for(const p of this.authored().near(position.z,20)){
      const l=localPoint(p,position.x,position.z),q=nearestJourney(p,l.x,l.z);if(!q||q.distance>18)continue;
      const edge=p.journey.edges.find(e=>e.id===q.edge),last=this.lastJourneySample,direction=last?.id===p.id&&last.edge===q.edge&&Math.abs(q.s-last.s)>1?Math.sign(q.s-last.s):(last?.direction||1);
      this.lastJourneySample={id:p.id,edge:q.edge,s:q.s,direction};
      const targets=[80,155].map(d=>sampleJourney(p,q.edge,(q.s+direction*d)/edge.length)).map(t=>sitePoint(p,t.x,t.z));
      for(const tile of tiles){const x=tile.x*64,z=tile.z*64;tile.distance=Math.min(tile.distance,Math.min(...targets.map(t=>((x-t.x)**2+(z-t.z)**2)/4096))+4);}
      tiles.sort((a,b)=>a.distance-b.distance||a.z-b.z||a.x-b.x);break;
    }return tiles;
  }
  update(position,{recovery=false}={}) {
    if(this.boundary().outside(position.x,position.z))return;
    this.discoverySilhouettes?.update(position);
    this.lastPosition.copy(position);this.vegetation.anchor.copy(position);this.vegetation.setVehicle(position);this.grassViewer.value.copy(position);this.undergrowth?.update(position,this.weather);this.surfaceDetails?.update(position);
    const time=this.weather.elapsed??performance.now()/1000;
    updateGrass(this.grass,time);
    const cx=Math.floor((position.x+this.size/2)/this.size),cz=Math.floor((position.z+this.size/2)/this.size),cell=`${cx},${cz}`;let coverageDirty=false,membershipDirty=false;
    // Smooth per-frame movement so a genuine reversal changes priorities even
    // before the next cell boundary, without reacting to suspension jitter.
    const dz=this.previousStreamZ===undefined?0:position.z-this.previousStreamZ;
    this.previousStreamZ=position.z;this.streamVelocityZ=(this.streamVelocityZ||0)*.8+dz*.2;
    const direction=Math.abs(this.streamVelocityZ)>.035?Math.sign(this.streamVelocityZ):(this.streamDirection||-1);
    const reversed=this.streamDirection!==undefined&&direction!==this.streamDirection;this.streamDirection=direction;
    if(reversed&&cell===this.lastCell&&this.streamCursor<this.pendingChunks.length){
      const plan=chunkWindow(position,{size:this.size,radius:this.radius,direction});
      this.pendingChunks=this.prioritizeJourney(plan.wanted.filter(c=>!this.chunks.has(c.key)),position);this.streamCursor=0;
    }
    if(cell!==this.lastCell){
      this.lastCell=cell;this.updateDistant(cx,cz);
      const plan=chunkWindow(position,{size:this.size,radius:this.radius,direction:this.streamDirection});
      this.targetKeys=new Set(plan.wanted.map(c=>c.key));
      // A one-tile retention band keeps old offscreen detail alive while its
      // replacement reserve is built. Teleports drop only remote obsolete tiles.
      for(const [key,c] of this.chunks){const [x,z]=key.split(',').map(Number);if(Math.abs(x-cx)>this.retentionRadius||Math.abs(z-cz)>this.retentionRadius){this.release(c);this.chunks.delete(key);membershipDirty=true;}}
      for(const key of this.treeCache.keys()){const [x,z]=key.split(',').map(Number);if(Math.abs(x-cx)>this.retentionRadius+1||Math.abs(z-cz)>this.retentionRadius+1)this.treeCache.delete(key);}
      const routeIndex=Math.round((position.z-96)/640);for(const i of this.buildingCache.keys())if(Math.abs(i-routeIndex)>3)this.buildingCache.delete(i);
      this.pendingChunks=this.prioritizeJourney(plan.wanted.filter(c=>!this.chunks.has(c.key)),position);this.streamCursor=0;coverageDirty=true;
    }
    // Keep a whole chunk until its nearest corner is beyond the grass fade.
    // Width stays fixed while grass settles into the distant ground texture.
    for(const chunk of this.chunks.values()){const distance=Math.hypot(chunk.group.position.x-position.x,chunk.group.position.z-position.z),grass=chunk.group.userData.grass;if(grass)grass.visible=distance<GRASS_CULL;for(const mesh of chunk.group.userData.undergrowthMeshes||[])mesh.visible=distance<188;}
    // Work yields inside height sampling, ribbons and grass placement, not just
    // after an entire tile. Only completed tiles are made visible.
    // A black recovery frame has no scene draw; spend that budget preparing
    // the return location without a synchronous preload or a visible stall.
    const nextTile=this.chunkJob||this.pendingChunks[this.streamCursor];
    const missingDistance=nextTile?Math.hypot(nextTile.x*this.size-position.x,nextTile.z*this.size-position.z):Infinity;
    const streamBudget=recovery?12:missingDistance<155?5:missingDistance<215?3.5:2;
    const deadline=this.preloading?Infinity:performance.now()+streamBudget;
    while(performance.now()<deadline){
      if(!this.chunkJob){
        while(this.streamCursor<this.pendingChunks.length&&this.chunks.has(this.pendingChunks[this.streamCursor].key))this.streamCursor++;
        if(this.streamCursor<this.pendingChunks.length){const c=this.pendingChunks[this.streamCursor++];this.chunkJob={...c,task:this.buildChunk(c.x,c.z)};}
      }
      if(this.chunkJob){const result=this.chunkJob.task.next();if(result.done){const job=this.chunkJob;this.chunkJob=null;if(this.targetKeys.has(job.key)&&!this.chunks.has(job.key)){this.scene?.add(result.value.group);this.chunks.set(job.key,result.value);this.streamRevision++;coverageDirty=true;membershipDirty=true;}else this.release(result.value);}else if(performance.now()>=deadline)break;}
      else break;
    }
    // Keep the previous horizon intact until its complete replacement is ready.
    const farDeadline=this.preloading?Infinity:performance.now()+.6;
    while(performance.now()<farDeadline){
      if(!this.farJob&&this.farRequest){this.farJob={task:this.buildDistant(this.farRequest)};this.farRequest=null;}
      if(!this.farJob)break;
      const result=this.farJob.task.next();if(result.done){this.farJob=null;const next=result.value;if(next.key===this.farCell){if(this.farTerrain)this.release({group:this.farTerrain});this.farTerrain=next.group;this.scene.add(next.group);this.roadSamples.set(next.samples);this.roadRange.set(next.oz-1024,4);this.roadLookup.needsUpdate=true;}else this.release(next);}
    }
    if(!this.chunkJob&&this.streamCursor===this.pendingChunks.length){
      for(const [key,c] of this.chunks)if(!this.targetKeys.has(key)){this.release(c);this.chunks.delete(key);coverageDirty=true;membershipDirty=true;}
    }
    if(coverageDirty){
      this.nearCoverageData.fill(0);this.nearCoverageOrigin.set(cx-this.retentionRadius,cz-this.retentionRadius);
      for(const key of this.chunks.keys()){const [x,z]=key.split(',').map(Number),ix=x-(cx-this.retentionRadius),iz=z-(cz-this.retentionRadius);if(ix>=0&&iz>=0&&ix<this.gridSize&&iz<this.gridSize)this.nearCoverageData[(iz*this.gridSize+ix)*4]=255;}
      this.nearCoverage.needsUpdate=true;
    }
    if(membershipDirty){
      const trees=[];for(const chunk of this.chunks.values())trees.push(...chunk.group.userData.trees);
      this.vegetation.setTrees(trees);this.residentTreeCount=trees.length;
    }
    this.vegetation.update(position,time,this.weather);
    this.backdrop?.update(position,this.weather,this.preloading);
    this.forestImpostors?.update(position,this.preloading);
  }
  scenerySnapshot(position=this.lastPosition,radius=180) {
    const trees=[];for(const chunk of this.chunks.values())for(const t of chunk.group.userData.trees||[])if(Math.hypot(t.wx-position.x,t.wz-position.z)<radius)trees.push({id:t.id,position:[t.wx,t.y,t.wz],scale:t.scale,rotation:t.rotation});
    return trees.sort((a,b)=>a.id.localeCompare(b.id));
  }
  get state() {return {authored:{addresses:this.authored().size,clues:[...this.chunks.values()].flatMap(c=>c.group.userData.surveyClues||[]),loaded:[...this.chunks.values()].flatMap(c=>c.group.userData.authoredSites||[])},discoveries:this.discoveryPlansNear(this.lastPosition.z,250),campaign:districtCampaign(this.seed,this.lastPosition.z),residentialBatches:[...this.chunks.values()].reduce((a,c)=>{a.source+=c.group.userData.buildingBatches?.sourceMeshes||0;a.batched+=c.group.userData.buildingBatches?.batches||0;return a;},{source:0,batched:0}),neighborhoodServices:[...this.chunks.values()].reduce((n,c)=>n+(c.group.userData.neighborhoodWear?.services||0),0),loadedChunks:this.chunks.size,targetChunks:(2*this.radius+1)**2,pendingChunks:this.pendingChunks.length-this.streamCursor+(this.chunkJob?1:0),maxResidentChunks:this.maxResidentChunks,generationRevision:this.streamRevision,streamDirection:this.streamDirection,grassBuffersReused:this.reusedGrassBuffers||0,pooledGrassBuffers:[...(this.grassPool?.values()||[])].reduce((n,p)=>n+p.length,0),treeCount:this.residentTreeCount||0,wholeTreeBillboards:this.forestImpostors?.state.instances||0,forestImpostors:this.forestImpostors?.state,prefetchDistance:256,billboards:[...this.chunks.values()].flatMap(c=>c.group.userData.billboards||[]),branches:[...this.chunks.values()].flatMap(c=>c.group.userData.branches||[]),flyoverApproaches:[...this.chunks.values()].flatMap(c=>c.group.userData.flyoverApproaches||[]),grassFade:GRASS_FADE,grassInstances:[...this.chunks.values()].reduce((n,c)=>n+(c.group.userData.grass?.count||0),0),visibleGrassInstances:[...this.chunks.values()].reduce((n,c)=>n+(c.group.userData.grass?.visible?c.group.userData.grass.count:0),0),places:this.placesNear(this.lastPosition.z,120).map(p=>({id:p.id,type:p.type,z:p.z,name:p.name})),vegetation:this.vegetation.state};}
  dispose() {
    this.forestImpostors?.dispose();
    this.backdrop?.dispose();
    // Finish private staged resources while their shared kits are still alive.
    if(this.chunkJob){this.release(finishBuild(this.chunkJob.task));this.chunkJob=null;}
    if(this.farJob){this.release(finishBuild(this.farJob.task));this.farJob=null;}
    this.farRequest=null;
    for(const c of this.chunks.values())this.release(c);this.chunks.clear();this.treeCache.clear();this.pavements.dispose();this.buildingKit.dispose();this.liminalKit.dispose();this.discoveryRenderer.dispose();this.discoverySilhouettes?.dispose();this.authoredRenderer.dispose();this.authoredWayfinding.dispose();this.roadSignRenderer.dispose();this.buildingCache.clear();this.settlementCache?.clear();this.lotCellCache?.clear();this.vegetation.dispose();if(this.benchModel){const geometries=new Set(),materials=new Set(),textures=new Set();this.benchModel.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:o.material?[o.material]:[]))materials.add(m);});for(const m of materials){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}for(const t of textures)t.dispose();for(const g of geometries)g.dispose();}this.undergrowth.dispose();this.surfaceDetails.dispose();for(const m of this.placeSigns?.values()||[]){m.map.dispose();m.dispose();}for(const m of this.flyoverSigns?.values()||[]){m.map.dispose();m.dispose();}for(const m of Object.values(this.placePalette||{}))m.dispose();if(this.farTerrain)this.release({group:this.farTerrain});
    for(const pool of this.grassPool?.values()||[])for(const mesh of pool)mesh.dispose();this.grassPool?.clear();
    for(const value of Object.values(this))if(value?.isMaterial||value?.isBufferGeometry||value?.isTexture)value.dispose();this.grass.geometry.dispose();this.grass.material.dispose();
  }
}
