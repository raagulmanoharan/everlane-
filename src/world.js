import {terrainCoverage} from './render/terrain-coverage.js';
import {fitStaticBounds} from './render/static-bounds.js';
import {createSkyAccess} from './render/sky-access.js';
import {channels as groundChannels} from './opening-survey.js';
import {arrivalSurface,arrivalGrade} from './site-arrivals.js';
import {needsGroundDetail,roadOnly} from './road-corridor.js';
import {reachSolids} from './west-reach.js';
import {roadWoods} from './road-woods.js';
import {createIslandDetails} from './site-details.js';
import {createHeadlandModels} from './headland-models.js';
import {headlandTrees} from './headland-woods.js';
import {terrainSectors} from './terrain-sectors.js';
import {refineRidges} from './ridge-detail.js';
import {ribbonMarkingCoordinates,markingBounds} from './road-marking-geometry.js';
import {BotanicalMaterial} from './render/vegetation-nodes.js';
import {LandscapeMaterial,MeshStandardNodeMaterial} from './render/materials.js';

import {prepareDrainage} from './street-drainage.js';
import {prepareHill,buildHill} from './crosstown-renderer.js';
import {avenueTrees,crosstownStreet,worksGrade,worksSurface} from './crosstown-street.js';
import {civicGrade,civicSurface} from './civic-spaces.js';
import {meadowRelief} from './meadow-relief.js';
import {createWaterUniforms,createWaterMaterial,updateWaterWeather,createBasinWaterGeometry} from './water-material.js';
import {highwayStripOwner} from './highway-strip-owner.js';
import {createCountySurfaceContext} from './county-surface-context.js';
import {createCountySilhouettes} from './county-silhouettes.js';
import {countyStreetExcludes,buildCountyStreetExcludes} from './county-street-plan.js';
import {districtRegion} from './county-districts.js';
import {createCountyBoundary} from './county-boundary.js';
import {createCountyRoute} from './county-route.js';
import {configureMaterialRelief} from './material-relief.js';
import {getWorldState} from './world-state.js';
import {loadRoadMaterial} from './road-material.js';
import {loadArchitectureMaterials} from './architecture-materials.js';
import {createArchitecturalGlass} from './architectural-glass.js';
import {createScannedProps} from './scanned-props.js';
import {finishBuild} from './cooperative.js';
import {acquireGrass,recycleGrass,releaseChunk,disposeWorld} from './world-resources.js';
import {preloadWorld,preloadWorldAsync,isWorldReady,prioritizeJourney,updateWorld} from './world-streaming.js';
import {updateAuthoredSites} from './authored-site-streaming.js';
import {wornSignFace} from './sign-wear.js';
import {createRoadSignPlanner,createRoadSignRenderer} from './strange-road-signs.js';
import {sightlineContains} from './survey-wayfinding.js';
import {roadApproachHeading} from './sign-orientation.js';
import {practicalLightLevel} from './night-lighting.js';
import {createAuthoredSites} from './authored-sites.js';
import {createDiscoverySilhouettes} from './discovery-silhouettes.js';
import {journeyFixtureColliders} from './journey-fixtures.js';
import {countyJunctionGuidance,countyJunctionGuidanceColliders} from './county-junction-guidance.js';
import {buildAuthoredApproaches,createAuthoredWayfinding} from './authored-approaches.js';
import {authoredSurfaceCandidates,authoredRoadSupportColliders,authoredRoadObstructs} from './authored-road-surfaces.js';
import {conformRiverRoadBackdrop} from './river-road-recognition.js';
import {createAuthoredDiscoveryRenderer} from './authored-discovery-renderer.js';
import {createPavementMaterials} from './pavement-materials.js';
import {createWorldBoundary} from './world-boundary.js';
import {createWorldBackdrop} from './world-backdrop.js';
import {createForestImpostors} from './forest-impostors.js';
import {GROVES,buildNaturalGrove,connectedTrees} from './tree-groves.js';
import {buildOldGrowthPlacements} from './old-growth-grove.js';
import {buildSadHillPlacements} from './sad-hill-trees.js';
import {createLandmarkPlanner} from './landmark-plan.js';
import {foundationPlantings} from './landmark-grounds.js';
import {sparseFoundationCandidate,buildNativeGardenFits} from './settlement-gardens.js';
import {ReclaimedGeometry,appendReclaimedSoil,createReclaimedSurfaceSampler} from './reclaimed-settlements.js';
import {residentialLampsNear,addResidentialLamps} from './street-lamps.js';
import {createDiscoveryPlanner,districtCampaign} from './discovery-plan.js';
import {createDiscoveryArt,posterGeometry} from './discovery-atlas.js';
import {createDiscoveryRenderer} from './discovery-renderer.js';
import {blockLanes,laneInfluence,buildNeighborhoodPlantings} from './residential-blocks.js';
import {buildBuildingBatches,addResidentialLanes} from './residential-renderer.js';
import {addFogTownStreets,fogTownFixtures} from './fog-town-streets.js';
import {isFogTown} from './settlement-style.js';
import {addVillageSpaces} from './village-spaces.js';
import {lakeBridgeCells} from './lake-bridges.js';
import {buildGrassCover,configureGrassCover} from './grass-cover.js';
import {configureSnowMaterial} from './snow.js';
import {flyoverCells,flyoverSupports,flyoverApproaches} from './flyover.js';
import * as THREE from 'three';
import {countyLandformDamp} from './county-landforms.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Vegetation } from './vegetation.js';
import { createUndergrowth } from './undergrowth.js';
import { createSurfaceDetails, buildRocksNear } from './surface-details.js';
import { AsphaltMaterial, configureGround, configureRoad, configureAuxiliarySurfaces, updateSurfaceWeather, addVillagePavement, groundSurfaceParameters } from './surfaces.js';
import {tuftProfile} from './groundcover-profile.js';
import {loadEZGrass} from './ez-grass.js';
import { createGrass } from 'three.terrain.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BuildingKit, buildingLotAt } from './buildings.js';
import { createRoute } from './route.js';
import { createRegions } from './regions.js';
import { createPlaceModules } from './place-modules.js';
import {highwayCrossSection,highwaySurfaceAt,buildHighwayProfile} from './road-profile.js';
import {createBranchPlanner} from './branch-roads.js';
import {addUtilityLines} from './utility-lines.js';
import {addNeighborhoodWear} from './neighborhood-streets.js';
import { createLiminalKit } from './liminal-kit.js';
import { createSettlementLots } from './settlements.js';
import { createRoadsidePlanner, createBarriers } from './roadside.js';

function hash(x,z,s) { let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(s|0,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295; }
function noise(x,z,s) { const ix=Math.floor(x),iz=Math.floor(z);let u=x-ix,v=z-iz;u=u*u*(3-2*u);v=v*v*(3-2*v);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iz,s),hash(ix+1,iz,s),u),THREE.MathUtils.lerp(hash(ix,iz+1,s),hash(ix+1,iz+1,s),u),v)*2-1; }
function seedNumber(s) { let h=2166136261;for(const c of String(s??'evergreen'))h=Math.imul(h^c.charCodeAt(0),16777619);return h|0; }


/** Deterministic world-space terrain, with a bounded near-field and distant LOD. */
function* buildWorldSignTreeExcludes(world,x,z,height){
    if(world.surfaceContext()?.excludes(x,z,{height,margin:6}))return true;
    if((yield* buildCountyStreetExcludes(world,x,z,2.5))||world.authored().treeExcludes(x,z,3)||world.billboardExcludes(x,z)||world.roadSigns().treeExcludes(x,z))return true;
    for(const place of world.placesNear(z,80))for(const e of place.elements){
      if(!['notice_board','bus_shelter'].includes(e.kind))continue;
      const sign={x:world.roadCenter(e.z)+e.side*e.offset,z:e.z};
      for(const offset of [-35,0,35])if(sightlineContains(x,z,sign,{x:world.roadCenter(e.z+offset),z:e.z+offset},2,7))return true;
    }
    return false;
}

// The same four terrain vertices are requested by roots, camera and tyres.
// Numeric lattice keys avoid per-lookup strings. Keep the existing FIFO cap
// without repeatedly walking deleted entries at the start of a full Map.
function vertexHeight(world,x,z){
 const cache=world.surfaceHeightCache??=new Map();
 const key=x*16384+z*.25; // 4 m grid, unique across a 262 km north-south span
 const cached=cache.get(key);
 if(cached!==undefined)return cached;
 const y=world.heightAt(x,z);
 const keys=world.surfaceHeightKeys??=new Float64Array(32768);
 const cursor=world.surfaceHeightCursor??0;
 if(cache.size>=keys.length)cache.delete(keys[cursor]);
 keys[cursor]=key;world.surfaceHeightCursor=(cursor+1)%keys.length;
 cache.set(key,y);
 return y;
}

// Terrain, road and facade scans have no spatial dependencies. Start the
// same loader queue during map decoding. Transfer the original texture
// objects to World so the material and disposal paths stay unchanged.
export function loadWorldTextures(textureLoader,compact){
  const assets={};
  const textureLoads=[];const load=(name)=>{let complete,failed;textureLoads.push(new Promise((resolve,reject)=>{complete=resolve;failed=reject;}));const t=textureLoader.load(`/assets/${name}`,complete,undefined,failed);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;};
  assets.windAtlas=load('crosstown/windfall.webp');
  assets.grassTexture=load('meadow-turf.jpg');assets.stoneTexture=load('stone.jpg');assets.asphaltTexture=load('asphalt.jpg');assets.rockTexture=load('rock-face.jpg');assets.gravelTexture=load('road-gravel.jpg');assets.forestTexture=load('forest-floor.jpg');assets.discoveryAtlas=load('mere-county-atlas.png');
  assets.mossMap=load('upland/moss.webp');
  assets.mossNormals=load('upland/moss-normal.webp');
  assets.mossNormals.colorSpace=THREE.NoColorSpace;
  assets.fernMap=load('upland/fronds.webp');
  assets.roadPBR=loadRoadMaterial({loader:textureLoader,compact});textureLoads.push(assets.roadPBR.ready);
  for(const [property,file]of Object.entries({sadStoneNormal:'stone-normal',sadStoneRoughness:'stone-roughness',sadWoodColor:'wood-color',sadWoodNormal:'wood-normal',sadWoodRoughness:'wood-roughness'})){
    assets[property]=load(`sad-hill/${file}.jpg`);if(!property.endsWith('Color'))assets[property].colorSpace=THREE.NoColorSpace;
  }
  assets.architecture=loadArchitectureMaterials({loader:textureLoader,wood:{color:assets.sadWoodColor,normal:assets.sadWoodNormal,roughness:assets.sadWoodRoughness},stone:{color:assets.rockTexture,normal:assets.sadStoneNormal,roughness:assets.sadStoneRoughness}});textureLoads.push(assets.architecture.ready);
  assets.botanicalSoilTexture=load('ez-tree-v2/dirt_color.jpg');assets.botanicalSoilNormal=load('ez-tree-v2/dirt_normal.jpg');assets.botanicalSoilNormal.colorSpace=THREE.NoColorSpace;assets.botanicalSoilNormal.repeat.set(4.5,4.5);
  assets.rockWeatheringTexture=load('rock-face-pbr.webp');
  assets.rockWeatheringTexture.colorSpace=THREE.NoColorSpace;
  assets.rockWeatheringTexture.anisotropy=2;
  return {assets,ready:Promise.all(textureLoads)};
}

export class World {
  constructor(scene,seed,{county=null,textureLoader=new THREE.TextureLoader(),textures=null,greywater=false,mobile=false,atHill=false}={}) {
    this.mobile=mobile;
    this.textureLoader=textureLoader;
    this.greywaterPilot=greywater;
    this.scene=scene;this.seed=seedNumber(seed);this.size=64;
    // The smaller departure window expands into this driving reserve.
    // The extra ring holds recently visited tiles for turns and reversals.
    this.radius=mobile?3:4;this.retentionRadius=this.radius+1;this.gridSize=2*this.retentionRadius+1;
    this.chunks=new Map();this.matrix=new THREE.Matrix4();this.lastCell='';this.pendingChunks=[];this.streamCursor=0;this.streamRevision=0;this.lastPosition=new THREE.Vector3();this.weather={};this.maxResidentChunks=mobile?(2*this.radius+1)**2:this.gridSize**2;
    prepareDrainage(county);
    this.county=county;if(county){this.seed=county.manifest.seedNumber;this.route=createCountyRoute(county);}
    // Safety-tested split plans are finite; prepare them during loading rather
    // than charging the first streamed junction with their footprint queries.
    if(county)countyJunctionGuidance(county);
    const {assets,ready}=textures??loadWorldTextures(textureLoader,greywater||mobile);
    Object.assign(this,assets);
    this.discoveryArt=createDiscoveryArt(this.discoveryAtlas);
    this.terrainMaterial=new LandscapeMaterial({map:this.grassTexture,normalMap:this.botanicalSoilNormal,normalScale:new THREE.Vector2(.35,.35),color:0xe1e3d8,vertexColors:true,roughness:.94});
    this.farMaterial=new LandscapeMaterial({map:this.grassTexture,color:0xbbc7bb,vertexColors:true,roughness:1});
    this.roadMaterial=new AsphaltMaterial({map:this.asphaltTexture,color:0xbabcc0,roughness:.88,clearcoat:.55,clearcoatRoughness:.16});
    this.residentialLaneMaterial=new MeshStandardNodeMaterial({map:this.asphaltTexture,color:0x777b75,roughness:.95});
    this.waterUniforms=createWaterUniforms();this.lakeMaterial=createWaterMaterial(this.waterUniforms);
    this.vergeMaterial=new MeshStandardNodeMaterial({map:this.grassTexture,color:0xa59c7e,roughness:1});
    this.paintMaterial=new MeshStandardNodeMaterial({color:0xd3d0b8,roughness:.95,polygonOffset:true,polygonOffsetFactor:-1});
    this.wallMaterial=new LandscapeMaterial({vertexColors:true,map:this.stoneTexture,bumpMap:this.stoneTexture,bumpScale:.08,color:0xc2c0b4,roughness:1,side:THREE.DoubleSide});
    this.capMaterial=new LandscapeMaterial({map:this.stoneTexture,color:0xa5a999,roughness:1});
    this.guardrailMaterial=new MeshStandardNodeMaterial({color:0x9fa8a5,metalness:.76,roughness:.43,side:THREE.DoubleSide});
    this.guardrailPostMaterial=new MeshStandardNodeMaterial({color:0x727f7c,metalness:.72,roughness:.56});
    this.concreteMaterial=new LandscapeMaterial({map:this.stoneTexture,color:0x8b9188,roughness:.92});
    this.roadsideMetal=new MeshStandardNodeMaterial({color:0x45544f,metalness:.65,roughness:.43});
    this.roadsideRoof=new MeshStandardNodeMaterial({color:0xb0b8b3,metalness:.32,roughness:.56});
    this.utilityMaterial=new LandscapeMaterial({vertexColors:true,roughness:.76,flatShading:true});
    this.roadsideDark=new LandscapeMaterial({color:0x353e36,roughness:.88});
    this.roadsideLamp=new MeshStandardNodeMaterial({color:0x676e70,emissive:0xffaf62,emissiveIntensity:0,roughness:.35});
    // A single shared radial sprite gives practical lamps visible scatter on
    // mobile without adding dynamic lights or another post-processing pass.
    const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
    const glowContext=glowCanvas.getContext('2d'),gradient=glowContext.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'rgba(255,244,218,.85)');gradient.addColorStop(.18,'rgba(255,218,170,.35)');gradient.addColorStop(1,'rgba(255,200,145,0)');glowContext.fillStyle=gradient;glowContext.fillRect(0,0,64,64);
    this.roadsideGlowTexture=new THREE.CanvasTexture(glowCanvas);this.roadsideGlowTexture.colorSpace=THREE.SRGBColorSpace;
    this.roadsideGlow=new THREE.SpriteMaterial({map:this.roadsideGlowTexture,color:0xffdaa2,transparent:true,opacity:.09,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
    this.roadsideReflector=new MeshStandardNodeMaterial({color:0xd7d4ba,emissive:0xa6a78b,emissiveIntensity:.14,roughness:.45});
    this.streetLens=new MeshStandardNodeMaterial({color:0xffd6a0,emissive:0xffb65e,emissiveIntensity:0,roughness:.35});this.streetGlow=this.roadsideGlow.clone();this.streetGlow.fog=true;
    this.wetness=0;this.buildingCache=new Map();
    this.surfaceUniforms={surfaceWetness:{value:0},surfaceAutumn:{value:0},surfaceSnow:{value:0},surfaceSummer:{value:0}};
    this.roadsideGlass=createArchitecturalGlass({wetness:this.surfaceUniforms.surfaceWetness});
    for(const material of [this.roadsideMetal,this.roadsideRoof,this.roadsideDark,this.utilityMaterial])configureSnowMaterial(material,this.surfaceUniforms.surfaceSnow);
    this.pavements=createPavementMaterials(this.surfaceUniforms,{asphaltMaps:this.roadPBR,concreteMaps:this.architecture.surfaces.concrete});this.concreteMaterial.dispose();this.concreteMaterial=this.pavements.concrete;this.concreteMaterial.side=THREE.DoubleSide;this.residentialLaneMaterial.dispose();
    for(const m of [this.wallMaterial,this.capMaterial])this.architecture.apply(m,'stone');
    for(const m of [this.guardrailMaterial,this.guardrailPostMaterial,this.roadsideMetal,this.roadsideRoof])this.architecture.apply(m,'metal');
    this.architecture.apply(this.roadsideDark,'metal',{metalness:.12});
    // Traffic snow/tyre masks belong only to driving lanes. Keep pedestrian
    // paving and forecourts on their shared weathered-pavement shader.
    this.residentialLaneMaterial=this.pavements.asphalt.clone();
    this.buildingKit=new BuildingKit({mobile,stoneTexture:this.stoneTexture,asphaltTexture:this.asphaltTexture,snowUniform:this.surfaceUniforms.surfaceSnow,wetnessUniform:this.surfaceUniforms.surfaceWetness,pavements:this.pavements,architecture:this.architecture});
    this.buildingKit.reclaimedSurfaceAt=createReclaimedSurfaceSampler(this);
    this.liminalKit=createLiminalKit(this);

    this.capGeometry=new THREE.BoxGeometry(.56,.18,.53);
    // Native EZ demo textured tufts, shared across all streamed meadow chunks.
    this.grass=createGrass({width:1.6,height:.95,bladeCount:24,color:0xffffff,minimumLight:.24,windStrength:.20});
    // Retain the shared wind interface, but use physical lighting: the former
    // Lambert sward could not respond to the overcast environment or wetness.
    const grassLambert=this.grass.material;
    this.grass.material=new BotanicalMaterial({color:0xffffff,vertexColors:true,roughness:.88,envMapIntensity:.12,side:THREE.DoubleSide});
    this.grass.material.userData.grassUniforms=grassLambert.userData.grassUniforms;
    this.grass.userData.grassMaterial=this.grass.material;grassLambert.dispose();
    const grassReady=loadEZGrass().then(({geometry,map})=>{this.grass.geometry.dispose();this.grass.geometry=geometry.clone();
      this.grass.farGeometry=geometry.clone().setIndex(new THREE.BufferAttribute(geometry.index.array.slice(0,tuftProfile(this).indices),1));
      Object.assign(this.grass.material,{map,alphaTest:.38,side:THREE.DoubleSide,forceSinglePass:true});this.grass.material.needsUpdate=true;});
    this.farTerrain=null;this.farCell='';this.treeCache=new Map();
    this.roadSamples=new Float32Array(513*4);this.roadLookup=new THREE.DataTexture(this.roadSamples,513,1,THREE.RGBAFormat,THREE.FloatType);this.roadLookup.minFilter=this.roadLookup.magFilter=THREE.NearestFilter;this.roadRange=new THREE.Vector2(-1024,4);
    this.nearCoverageData=new Uint8Array(this.gridSize*this.gridSize*4);
    this.nearCoverage=new THREE.DataTexture(this.nearCoverageData,this.gridSize,this.gridSize,THREE.RGBAFormat);
    this.nearCoverage.minFilter=THREE.NearestFilter;this.nearCoverage.magFilter=THREE.NearestFilter;
    this.nearCoverageOrigin=new THREE.Vector2();this.coverageKey='';
    this.skyAccess=createSkyAccess();
    this.configureGround(this.terrainMaterial);this.configureGround(this.farMaterial);this.branchMaterial=this.roadMaterial.clone();this.configureRoad();configureRoad(this,this.branchMaterial);configureRoad(this,this.residentialLaneMaterial);configureAuxiliarySurfaces(this);
    this.centerPaintMaterial=this.paintMaterial.clone();this.centerPaintMaterial.color.setHex(0xe1ad4a);
    for(const m of [this.wallMaterial,this.capMaterial,this.concreteMaterial])configureMaterialRelief(m,'masonry',this.surfaceUniforms.surfaceWetness);
    for(const m of [this.guardrailMaterial,this.guardrailPostMaterial,this.roadsideMetal,this.roadsideRoof])configureMaterialRelief(m,'metal',this.surfaceUniforms.surfaceWetness);
    this.vegetation=new Vegetation(scene,{seed:this.seed,mobile,textureLoader});
    this.configureGrass();
    this.undergrowth=createUndergrowth(this.vegetation);this.surfaceDetails=createSurfaceDetails(this);this.discoveryRenderer=createDiscoveryRenderer(this);
    if(county){this.headlandModels=createHeadlandModels(this);this.siteDetails=createIslandDetails(this);}
    this.authoredRenderer=createAuthoredDiscoveryRenderer(this);this.authoredWayfinding=createAuthoredWayfinding(this);this.discoverySilhouettes=createDiscoverySilhouettes(this);this.roadSignRenderer=createRoadSignRenderer(this);
    this.scannedProps=createScannedProps(this);
    this.countySilhouettes=createCountySilhouettes(this);
    this.backdrop=createWorldBackdrop(this);
    this.forestImpostors=createForestImpostors(this);this.vegetation.impostors=this.forestImpostors;
    // Detailed destination templates use the existing approach preparation
    // generator. A distant cemetery/grove/pier must not hold up every new drive.
    this.ready=Promise.all([ready,prepareHill(this,!atHill&&(greywater||mobile)),grassReady,this.vegetation.ready,this.forestImpostors.ready,this.undergrowth.ready,this.buildingKit.landmarks.ready,new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/polyhaven-painted-bench.glb').then(model=>{this.benchModel=model.scene;})]).then(()=>this.discoverySilhouettes.prepare());
  }


  configureGround(material) { configureGround(this,material); }
  configureRoad() { configureRoad(this); }
  configureGrass() {configureGrassCover(this);}
  treesAt(cx,cz){return finishBuild(this.buildTreePlacements(cx,cz));}
  *buildTreePlacements(cx,cz,cache=true){
    if(this.county?!this.county.inside(cx*(this.size||64),cz*(this.size||64)):Math.abs(this.boundary().offset(cx*(this.size||64),cz*(this.size||64)))>2248)return [];
    this.treeCache ||= new Map();const key=`${cx},${cz}`;if(this.treeCache.has(key))return this.treeCache.get(key);
    // The resident forest reserve already validates these immutable roots.
    const resident=this.forestImpostors?.placements?.(key);
    if(resident){if(cache)this.treeCache.set(key,resident);return resident;}
    const size=this.size||64,ox=cx*size,oz=cz*size,trees=avenueTrees(this.county,ox,oz);
    const {step,radius}=GROVES.near,halo=radius+step*.07;
    for(let gz=Math.floor((oz-size/2-halo)/step);gz<=Math.floor((oz+size/2+halo)/step);gz++)for(let gx=Math.floor((ox-size/2-halo)/step);gx<=Math.floor((ox+size/2+halo)/step);gx++){
      const grove=yield* buildNaturalGrove(this,gx,gz);
      for(const t of grove)if(Math.floor((t.wx+size/2)/size)===cx&&Math.floor((t.wz+size/2)/size)===cz)trees.push({...t,x:t.wx-ox,z:t.wz-oz});
      yield;
    }
    for(const stem of headlandTrees(this,cx,cz)){if(stem)trees.push(stem);else yield;}
    trees.push(...(yield* buildOldGrowthPlacements(this,cx,cz)));
    trees.push(...(yield* buildSadHillPlacements(this,cx,cz)));
    yield* roadWoods(this,cx,cz,trees);
    if(cache)this.treeCache.set(key,trees);return trees;
  }

  authored(){return this.authoredSitePlanner ||= createAuthoredSites(this);}
  detailAllowed(x,z,margin=0){return this.boundary().detailAllowed(x,z,margin)||this.authored().detailAllowed(x,z,margin);}
  authoredExcludes(x,z,margin=0){return !!this.county?.excludes(x,z,margin)||!!this.authored().influence(x,z,margin);}
  highwayActive(z){return !this.county||this.county.trunkActive(z);}
  surfaceContext(){return this.county?(this.countySurfaceContext ||= createCountySurfaceContext(this.county,{groundAt:(x,z)=>this.groundHeightAt(x,z),trunkSurfaceAt:(x,z)=>highwaySurfaceAt(this,x,z),trunkBridgeAt:z=>this.bridgeAt(z)||this.authored().underpassAt(z)})):null;}
  roadClearance(x,z,height=1){return this.surfaceContext()?.clearance(x,z,{height})??(this.highwayActive(z)?Math.abs(x-this.roadCenter(z))-this.roadHalfWidth(z):Infinity);}
  discoveryPlansNear(z,radius=64){
    this.discoveryPlanner ||= createDiscoveryPlanner(this.seed,{placesNear:(z,r)=>this.placesNear(z,r),buildingLotsNear:(z,r)=>this.buildingLotsNear(z,r),roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),groundHeightAt:(x,z)=>this.groundHeightAt(x,z),roadHalfWidth:z=>this.roadHalfWidth(z),regionAt:z=>this.regionAt(z),waterAt:(x,z)=>!!this.waterAt(x,z)});
    return this.discoveryPlanner.near(z,radius);
  }
  groundcoverExcludes(x,z,margin=.5,knownRoadClearance,knownPavementDistance,footprint){
    // Grass already queries the same height-1 road/support clearance. A proven
    // clear positive margin can bypass that repeated query; all other callers
    // and boundary/unknown values retain the full exclusion test.
    return (!(margin>=0&&knownRoadClearance>margin)&&!!this.surfaceContext()?.excludes(x,z,{height:1,margin}))||countyStreetExcludes(this,x,z,margin,knownPavementDistance)||this.authored().groundcoverExcludes(x,z,margin,footprint)||this.discoveryPlansNear(z,8).some(e=>Math.hypot(x-e.x,z-e.z)<e.radius+margin);
  }
  discoveryExcludes(x,z,margin=.5){return this.authoredExcludes(x,z,margin)||this.discoveryPlansNear(z,8).some(e=>Math.hypot(x-e.x,z-e.z)<e.radius+margin);}
  billboardAt(cell){
    this.billboardCache ||= new Map();if(this.billboardCache.has(cell))return this.billboardCache.get(cell);
    const z=cell*384,region=this.regionAt(z);let plan=null;
    if(region.grassland<.15&&region.weights.mountain<.4&&!this.liminalNear(z,110)){
      const host=this.buildingLotsNear(z,280,undefined,false).filter(l=>!l.settlement&&z-l.routeZ>45&&z-l.routeZ<260).sort((a,b)=>Math.abs(a.routeZ-z)-Math.abs(b.routeZ-z))[0];
      if(host&&hash(cell,77,this.seed+783)>.25){
        const massive=hash(cell,3,this.seed+783)>.86,scale=massive?1.8:1,side=host.side,x=this.roadCenter(z)+side*(massive?25:18);
        if(!this.buildingInfluence(x,z)&&!this.branchExcludes(x,z,8)&&!this.waterAt(x,z)&&Math.abs(this.heightAt(x-3,z)-this.heightAt(x+3,z))<2){const campaign=districtCampaign(this.seed,host.routeZ);plan={id:`campaign-board:${host.index}`,cell,z,x,side,massive,scale,angle:roadApproachHeading(this,x,z,60),width:6.5*scale,posterIndex:campaign.posterIndex,hostId:host.id||String(host.index),districtId:campaign.id,family:campaign.family};}
      }
    }
    if(this.billboardCache.size>=96)this.billboardCache.delete(this.billboardCache.keys().next().value);this.billboardCache.set(cell,plan);return plan;
  }
  billboardExcludes(x,z){
    const plan=this.billboardAt(Math.round(z/384));if(!plan)return false;
    return [-85,-40,0,40,85].some(offset=>sightlineContains(x,z,plan,{x:this.roadCenter(plan.z+offset),z:plan.z+offset},plan.width,7));
  }
  roadSigns(){return this.roadSignPlanner ||= createRoadSignPlanner(this);}
  signTreeExcludes(x,z,height=24){return finishBuild(buildWorldSignTreeExcludes(this,x,z,height));}
  *buildSignTreeExcludes(x,z,height=24){
    // Existing callers can override the synchronous predicate. A custom
    // override may itself delegate to the base wrapper without recursion.
    if(this.signTreeExcludes!==World.prototype.signTreeExcludes)return this.signTreeExcludes(x,z,height);
    return yield* buildWorldSignTreeExcludes(this,x,z,height);
  }

  forestAt(x,z,fieldOverride=undefined) {
    const place=this.regionAt(z,x),d=Math.abs(x-this.roadCenter(z));
    // A single north-south biome cannot describe both a meadow by the
    // main highway and a wooded pass several kilometres to its east.
    const pass=this.county?.passHabitat?.(x,z)??0;
    if(place.grassland===1&&!pass)return 0;
    const patch=noise(x/150,z/280,this.seed+1901)*.5+.5;
    // Long forest reaches open naturally into village cores and occasional meadows.
    const woodland=THREE.MathUtils.smoothstep(patch,.32,.68);
    const villageEdge=1-place.weights.village*.85;
    const field=fieldOverride===undefined?this.ruralFieldAt(z):fieldOverride,openField=field?1-.86*field.weight:1;
    const uplandWoodland=Math.max(place.weights.mountain,THREE.MathUtils.smoothstep(d,180,550))*(.15+.65*woodland);
    const cover=Math.min(1,Math.max(uplandWoodland,Math.max(.02,woodland)*(place.woodland??1)))*villageEdge*openField*(.72+.28*THREE.MathUtils.smoothstep(d,8,20));
    if(!pass)return cover;
    const upland=pass>0?.57+.32*woodland:.41+.35*woodland;
    return cover+(upland-cover)*Math.abs(pass);
  }
  liminalNear(z,radius=80){
    const plan=this.placeModules().ruralAt(Math.round((z-96)/640));
    if(this.county&&!this.county.manifest.liminal?.some(p=>p.id===plan?.id))return null;
    return plan && !this.authored().near(plan.z,100).some(p=>Math.abs(p.routeZ-plan.z)<100) && ['underpass','overpass','fountain_plaza','playground','monumental_billboard','lonely_tower'].includes(plan.type) && Math.abs(plan.z-z)<radius ? plan : null;
  }
  villageSpaceAt(x,z){
    // This predicate covers the trunk's footpaths and village hall commons
    // only. The furthest hall is 32 m off axis and its commons end before
    // the facade (settlements.js). County streets have their own clearance.
    const offset=x-this.roadCenter(z),d=Math.abs(offset);
    if(d>=32||this.regionAt(z).weights.village<.6)return false;
    const width=this.roadHalfWidth(z);
    if(d>width+.45&&d<width+2.15)return true;
    if(d<10.6&&d>width&&this.fogTownAt(z)>.3)return true;
    return this.nearbyLotsAt(z).some(l=>{const c=l.commons;return c&&Math.abs(z-c.z)<c.halfLength+1&&offset*c.side>c.near-1&&offset*c.side<c.far+1;});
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
  highwayProfile(z){return highwayCrossSection(this,z);}
  landscape() { this.route ||= createRoute(this.seed);return this.route.landscape; }
  boundary(){return this.worldBoundary ||= this.county?createCountyBoundary(this):createWorldBoundary(this.seed,{roadCenter:z=>this.roadCenter(z),baseHeight:(x,z)=>this.landscape().rawHeight(x,z),uplift:z=>this.landscape().uplift(z)});}
  waterLevelAt(x,z){
    const authoredWater=this.authored().waterAt(x,z);if(authoredWater)return authoredWater.level;
    // Most county ground has no water to suppress. Check immutable hydrology
    // before constructing road candidates for every grass root on dry land.
    let large;if(this.county){large=this.boundary().waterLevelAt(x,z);if(large===null)return null;}
    if(this.authored().influence(x,z,2)||this.county?.candidates(x,z).some(q=>q.structure==='ground'))return null;
    if(!this.county)large=this.boundary().waterLevelAt(x,z);
    if(large!==null&&this.heightAt(x,z)<large-.1)return large;
    // The contained county has one authored hydrology dataset. Legacy route
    // lakes must not add invisible reset water or a raised sheet over a bridge.
    if(this.county)return null;
    if(Math.abs(x-this.roadCenter(z))>640)return null;
    const entry=this.landscape().lakeAt(x,z);
    return entry&&entry.distance<1&&this.heightAt(x,z,true)<entry.lake.level-.1?entry.lake.level:null;
  }
  bridgeAt(z) { this.route ||= createRoute(this.seed);return this.route.bridgeAt(z); }
  waterAt(x,z) {
    if(this.authored().waterAt(x,z))return true;
    // waterLevelAt already rejects dry county hydrology. Do the same before
    // this boolean wrapper's road/apron exclusion scan: most grass roots never
    // have water to suppress. Custom water-level providers keep their contract.
    if(this.county&&this.waterLevelAt===World.prototype.waterLevelAt&&this.boundary().waterLevelAt(x,z)===null)return false;
    if(this.authoredExcludes(x,z,2))return false;
    if(this.county||Math.abs(x-this.roadCenter(z))>640)return this.waterLevelAt(x,z)!==null;
    const entry=this.landscape().lakeAt(x,z);return !!entry && this.landscape().height(x,z)<entry.lake.level;
  }
  roadSurfaceAt(x,z) { return this.bridgeAt(z)||(this.authored().underpassAt(z)&&Math.abs(x-this.roadCenter(z))<this.roadHalfWidth(z)+2)?this.roadHeight(z):this.heightAt(x,z); }
  highwaySurfaceAt(x,z) { return highwaySurfaceAt(this,x,z); }
  driveSurfaceAt(x,z,y) {
    const candidates=authoredSurfaceCandidates(this,x,z),civic=worksSurface(this.county,x,z)||civicSurface(this.county,x,z);
    const parking=this.narrativeBays?.parkingSurface?.(x,z);
    if(parking)candidates.push(parking);
    const arrival=arrivalSurface(this,x,z);
    if(arrival)candidates.push(arrival);
    if(civic){const {p}=civic;candidates.push({id:p.id,edge:civic.lane||'court',structure:'ground',worldX:x,worldZ:z,surface:civic.surface,surfaceY:this.groundHeightAt(x,z)+.035,y:this.groundHeightAt(x,z),distance:0,width:7,tx:Math.cos(p.angle)*(civic.tx||1)+Math.sin(p.angle)*(civic.tz||0),tz:-Math.sin(p.angle)*(civic.tx||1)+Math.cos(p.angle)*(civic.tz||0)});}
    if(this.highwayActive(z)&&Math.abs(x-this.roadCenter(z))<=this.roadHalfWidth(z)+.43)candidates.push({id:'highway',edge:'highway',structure:'ground',worldX:x,worldZ:z,surfaceY:highwaySurfaceAt(this,x,z),y:this.roadHeight(z),distance:Math.abs(x-this.roadCenter(z)),width:this.roadHalfWidth(z)*2,tx:(this.roadCenter(z+1)-this.roadCenter(z-1))/2,tz:1});
    const usable=candidates.filter(q=>!Number.isFinite(y)||q.surfaceY<y+.65);
    usable.sort((a,b)=>Number.isFinite(y)?Math.abs(y-a.surfaceY-1.15)-Math.abs(y-b.surfaceY-1.15)||a.distance-b.distance:(a.structure==='deck')-(b.structure==='deck')||a.distance-b.distance);
    return usable[0]||null;
  }
  cameraStructureObstructed(point,margin=.3) {return authoredRoadObstructs(this,point,margin);}
  branchAt(z) { this.branches ||= createBranchPlanner(this.seed,{enabled:false,regionAt:q=>this.regionAt(q),placesNear:(q,r)=>this.placesNear(q,r),siteAt:q=>this.siteAt(q),bridgeAt:q=>this.bridgeAt(q)});return this.branches.sample(z); }
  branchAccess(side,z) {return !!this.county?.access(side,z)||this.authored().highwayAccess(side,z);}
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
  regionAt(z,x) { if(this.county){const r=this.county.regionAt(z);return x===undefined?r:districtRegion(r,this.county.districts.at(x,z));}this.regions ||= createRegions(this.seed);return this.regions.sample(z); }
  barrierAt(side,z) {
    if(!this.highwayActive(z))return {kind:'none',type:'none',height:0,bottom:0,offset:0};
    this.roadside ||= createRoadsidePlanner(this.seed,{contained:roadOnly(this),curvatureAt:z=>(this.roadCenter(z),this.route.curvature(z)),regionAt:z=>this.regionAt(z),heightAt:(x,z)=>this.heightAt(x,z),roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),roadHalfWidth:z=>this.roadHalfWidth(z),bridgeAt:z=>this.bridgeAt(z)||this.authored().underpassAt(z),accessAt:(side,z)=>this.fogTownAt(z)>.5||this.buildingAccess(side,z)||this.nearbyLotsAt(z).some(l=>l.commons&&l.side===side&&Math.abs(z-l.commons.z)<l.commons.halfLength+3)});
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
  heightAt(x,z,natural=false,distant=false) {
    if(!this.county)return this.legacyHeightAt(x,z,natural);
    const d=Math.abs(x-this.roadCenter(z));let h;
    if(d<900&&this.highwayActive(z))h=this.legacyHeightAt(x,z,natural);
    else{
      h=this.county.terrainAt(x,z)+meadowRelief(x,z,this.seed)*.22;
      if(d<1400&&this.highwayActive(z)){const t=THREE.MathUtils.smoothstep(d,900,1400);h=THREE.MathUtils.lerp(this.legacyHeightAt(x,z,natural),h,t);}
      if(!natural)h=this.authored().height(x,z,h);
    }
    if(natural)return h;
    // County cut/fill may pass close to an authored driveway. Preserve the
    // driveway's already-engineered support bed instead of pushing county soil
    // back through its pavement. The planner feathers only ground roads.
    const sites=this.authored();
    const graded=THREE.MathUtils.lerp(this.county.grade(x,z,h,distant),h,sites.groundRoadWeight(x,z));
    const base=sites.entranceGrade(x,z,graded);
    const grade=arrivalGrade(this.county,x,z,worksGrade(this.county,x,z,civicGrade(this.county,x,z,base)));
    const field=this.storyField;
    return field&&Math.abs(field.x-x)<96&&Math.abs(field.z-z)<96?field.grade(x,z,grade):grade;
  }
  legacyHeightAt(x,z,natural=false) {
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
    const cragWeight=Math.max(mountain,THREE.MathUtils.smoothstep(d,300,650)*.8);
    if(cragWeight&&place.grassland!==1)land+=this.boundary().foothillRelief(x,z,d)*cragWeight;
    // Broken spurs above the highway. Preserve the shelf, settlement
    // pads and pasture, and fade into the existing boundary terrain.
    if(this.county&&(place.grassland||0)<1&&village<1&&d>20){
      const spur=noise(x/96,z/148,s+1153),spurFace=1-Math.abs(spur);
      const banks=THREE.MathUtils.smoothstep(d,20,63)*(6+spur*5);
      const folds=THREE.MathUtils.smoothstep(d,55,280)*(36+spurFace*54);
      land+=(1-village)*(1-(place.grassland||0))*(banks+folds)*(uphill*1.15-.19);
    }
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
    // Small-scale meadow shape is development detail, not a new address seed.
    // Rendering, grass roots and collision all sample this same heightfield.
    if(place.grassland>0)height+=meadowRelief(x,z,s)*place.grassland*THREE.MathUtils.smoothstep(d,20,46);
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
    const authoredHeight=this.authored().height(x,z,graded);
    // Broad approach earthworks may reach an admitted neighbouring parcel.
    // Its existing graded foundation remains authoritative; actual road
    // footprints already exclude conflicting parcels before this step.
    // The parcel feather may extend onto an access road even when the actual
    // building is clear of it. Road support owns that shared edge.
    const lotWeight=lot?lot.weight*(1-this.authored().groundRoadWeight(x,z)):0;
    return THREE.MathUtils.lerp(authoredHeight,graded,lotWeight);
  }
  groundHeightAt(x,z) {
    // Barycentric height on exactly the visible 4 m terrain triangles.
    const step=4,x0=Math.floor(x/step)*step,z0=Math.floor(z/step)*step,u=(x-x0)/step,v=(z-z0)/step;
    const a=vertexHeight(this,x0,z0),b=vertexHeight(this,x0+step,z0),
      c=vertexHeight(this,x0,z0+step),d=vertexHeight(this,x0+step,z0+step);
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  groundNormalAt(x,z){const e=.18;return new THREE.Vector3(-(this.groundHeightAt(x+e,z)-this.groundHeightAt(x-e,z))/(e*2),1,-(this.groundHeightAt(x,z+e)-this.groundHeightAt(x,z-e))/(e*2)).normalize();}
  rocksNear(z,radius=96,x=this.roadCenter(z)){return finishBuild(this.buildRocksNear(z,radius,x));}
  *buildRocksNear(z,radius=96,x=this.roadCenter(z),footprint=null){return yield* buildRocksNear(this,z,radius,x,footprint);}
  placeModules() {
    this.regions ||= createRegions(this.seed);
    return this.placePlanner ||= createPlaceModules(this.seed,{regions:this.regions,roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),terrainHeight:(x,z)=>this.heightAt(x,z,true),waterAt:(x,z)=>!!this.landscape().lakeAt(x,z),settlementLots:v=>this.settlementLots(v)});
  }
  placesNear(z,radius=64){return this.placeModules().near(z,radius).filter(p=>!this.landscape().lakeAt(this.roadCenter(p.z),p.z)).map(p=>{
    const c=p.commons;
    // A relocated highway branch can cross an otherwise valid civic parcel.
    // Reserve its complete furniture footprint for both rendering and collision.
    const commons=c&&!this.authoredExcludes(this.roadCenter(c.z)+c.side*(c.near+c.far)/2,c.z,Math.hypot((c.far-c.near)/2,c.halfLength)+2)?c:undefined;
    return {...p,commons,elements:p.elements.filter(e=>!this.authoredExcludes(this.roadCenter(e.z)+e.side*e.offset,e.z,5))};
  });}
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
  // Highway driveways, curb lamps and lanes only consume the ribbon lots.
  // Resolve district interiors separately, after testing their footprints.
  buildingLotsNear(z,radius=64,x,includeDistricts=true) {
    const lots=[];
    for(let i=Math.ceil((z-radius-96)/640);i<=Math.floor((z+radius-96)/640);i++){
      const lot=this.buildingAt(i);if(lot)lots.push(lot);
    }
    this.regions ||= createRegions(this.seed);
    for(const village of this.regions.villageCentersNear(z,radius+32))for(const lot of this.settlementLots(village))if(Math.abs(lot.routeZ-z)<=radius+8)lots.push(lot);
    this.landmarkPlanner ||= createLandmarkPlanner(this.seed,{roadCenter:z=>this.roadCenter(z),roadHeight:z=>this.roadHeight(z),terrainHeight:(x,z)=>this.heightAt(x,z,true),waterAt:(x,z)=>!!this.landscape().lakeAt(x,z),bridgeAt:z=>this.bridgeAt(z),branchAt:z=>this.branchAt(z),roadHalfWidth:z=>this.roadHalfWidth(z),occupiedLots:v=>{const lots=[...this.settlementLots(v)];for(let i=Math.ceil((v.z-400-96)/640);i<=Math.floor((v.z+400-96)/640);i++){const l=this.buildingAt(i);if(l)lots.push(l);}return lots;}});
    for(const village of this.regions.villageCentersNear(z,radius+440)){const lot=this.landmarkPlanner.plan(village);if(lot&&Math.abs(lot.routeZ-z)<=radius+(lot.reachAlong||8))lots.push(lot);}
    const districtLots=includeDistricts&&this.county?(Number.isFinite(x)?this.county.districts.within(x,z,radius):this.county.districts.near(z,radius)):[];
    return [...lots.filter(lot=>!this.buildingConflictsWithAuthored(lot)&&!this.landscape().lakeAt(lot.x,lot.z)&&!this.bridgeAt(lot.routeZ)),...districtLots];
  }
  buildingConflictsWithAuthored(lot) {
    this.authoredLotConflictCache ||= new WeakMap();
    if(this.authoredLotConflictCache.has(lot))return this.authoredLotConflictCache.get(lot);
    const c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0);
    // Legacy campus walls and fences can be over 100 m from the small GLB's
    // origin. Reserve their actual transformed extents in both rendering and
    // physics rather than admitting a whole compound by its nominal building.
    const conflict=this.authoredExcludes(lot.x,lot.z,Math.max(lot.width||12,lot.depth||12))||(lot.colliders||[]).some(b=>{
      const [x,,z]=b.center,h=b.halfExtents;
      return this.authoredExcludes(lot.x+x*c+z*s,lot.z-x*s+z*c,Math.hypot(h[0],h[2])+1.1);
    });
    this.authoredLotConflictCache.set(lot,conflict);return conflict;
  }
  neighborhoodLanesNear(z,radius=64){return this.buildingLotsNear(z,radius+150,undefined,false).filter(l=>l.neighborhood).flatMap(l=>blockLanes(l.neighborhood)).filter(l=>z+radius>=l.z0&&z-radius<=l.z1);}
  neighborhoodLaneAt(x,z){if(Math.abs(x-this.roadCenter(z))>105||this.regionAt(z).weights.village<.7)return 0;this.neighborhoodLaneCache ||= new Map();const key=Math.floor(z/64);if(!this.neighborhoodLaneCache.has(key)){if(this.neighborhoodLaneCache.size>=64)this.neighborhoodLaneCache.delete(this.neighborhoodLaneCache.keys().next().value);this.neighborhoodLaneCache.set(key,this.nearbyLotsAt(z).filter(l=>l.neighborhood).flatMap(l=>blockLanes(l.neighborhood)));}return laneInfluence(this.neighborhoodLaneCache.get(key),x,z,q=>this.roadCenter(q));}
  nearbyLotsAt(z) {
    this.lotCellCache ||= new Map();const key=Math.floor(z/64);
    if(!this.lotCellCache.has(key))this.lotCellCache.set(key,this.buildingLotsNear((key+.5)*64,170,undefined,false));
    const lots=this.lotCellCache.get(key);
    if(this.lotCellCache.size>64)this.lotCellCache.delete(this.lotCellCache.keys().next().value);
    return lots;
  }
  buildingInfluence(x,z) {
    const countyLot=this.county?.districts.influence(x,z);if(countyLot)return countyLot;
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
    result.push(...countyJunctionGuidanceColliders(this,z,radius));
    result.push(...reachSolids(this,z,radius));
    if(this.county?.manifest?.crosstown&&Math.abs(z+21400)<radius+120)
      for(const box of crosstownStreet(this.county).solids)if(Math.abs(box.z-z)<radius+6)result.push(box);
    for(let i=Math.floor((z-radius-32)/64);i<=Math.ceil((z+radius+32)/64);i++)result.push(...fogTownFixtures(this,i*64).filter(p=>Math.abs(p.z-z)<=radius));
    for(const p of this.roadSigns().near(z,radius)){result.push({id:p.id+':post',x:p.x,y:p.y+.7,z:p.z,halfExtents:[.07,.7,.07]},{id:p.id+':panel',x:p.x,y:p.y+1.4+p.height/2,z:p.z,halfExtents:[p.width/2,p.height/2,.05],rotationY:p.heading});}
    for(const place of this.placesNear(z,radius))for(const e of place.elements){
      if(Math.abs(e.z-z)>radius)continue;
      const shape=e.kind==='telephone_booth'?[.52,1.2,.52]:e.kind==='bus_shelter'?[.80,1.20,1.8]:e.kind==='notice_board'?[.20,1.4,1.5]:e.kind==='farm_gate'?[.1,.65,2.05]:null;
      if(!shape)continue;const x=this.roadCenter(e.z)+e.side*e.offset,y=this.heightAt(x,e.z);
      result.push({id:e.id,x,y:y+shape[1],z:e.z,halfExtents:shape,rotationY:e.kind==='notice_board'?roadApproachHeading(this,x,e.z,20)+e.side*Math.PI/2:0});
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
      result.push(...authoredRoadSupportColliders(this,p).filter(b=>Math.abs(b.z-z)<radius+Math.max(b.halfExtents[0],b.halfExtents[2])));
      const boxes=this.authoredRenderer?.collidersFor?.(p)||[];
      for(const [i,b]of boxes.entries()){const [x,y,q]=b.center;result.push({id:p.id+':solid:'+i,x:p.x+x*p.c+q*p.s,y:p.y+y,z:p.z-x*p.s+q*p.c,halfExtents:b.halfExtents,rotationY:p.angle+(b.rotationY||0)});}
    }
    for(const clue of this.authored().cluesNear(z,radius)){if(clue.kind!=='billboard')continue;
      const c=Math.cos(clue.angle),s=Math.sin(clue.angle);
      for(const [i,b]of (this.authoredRenderer?.billboardCollidersFor?.(clue)||[]).entries()){const [x,y,q]=b.center;result.push({id:clue.id+':solid:'+i,x:clue.x+x*c+q*s,y:this.groundHeightAt(clue.x,clue.z)+y,z:clue.z-x*s+q*c,halfExtents:b.halfExtents,rotationY:clue.angle+(b.rotationY||0)});}
    }
    result.push(...(this.scannedProps?.collidersNear(z,radius)||[]));
    return result;
  }
  loadedBuildings() {
    const lots=[];for(const chunk of this.chunks.values())for(const lot of chunk.group.userData.buildings||[])lots.push({index:lot.index,type:lot.type,commercialStyle:lot.commercialStyle,landmark:lot.landmark?{kind:lot.landmark.kind,label:lot.landmark.label,layout:lot.landmark.layout,campus:lot.landmark.campus}:null,side:lot.side,x:lot.x,y:lot.y,z:lot.z,routeZ:lot.routeZ,width:lot.width,depth:lot.depth,height:lot.height,floors:lot.floors,skylineAnchor:!!lot.skylineAnchor,residentialRow:lot.residentialRow||0,neighborhood:lot.neighborhood||null,settlement:!!lot.settlement,housing:lot.housing?{kind:lot.housing.kind,roof:lot.housing.roof,amenity:lot.housing.amenity,units:lot.housing.units,history:lot.housing.history,boundary:lot.housing.boundary,surface:lot.housing.surface,trees:lot.housing.trees.length,plants:lot.housing.plantings.length,back:lot.housing.back}:null,fogTown:!!lot.fogTown,villageId:lot.villageId});return lots.sort((a,b)=>a.routeZ-b.routeZ);
  }
  createBuildings(ox,oz,group) {return finishBuild(this.buildBuildings(ox,oz,group));}
  updateAuthoredSites(position) {return updateAuthoredSites(this,position);}
  *buildBuildings(ox,oz,group) {
    const gardenPoints=[],buildings=[],terraces=[];
    for(const lot of this.buildingLotsNear(oz,64,ox)){
      if(Math.floor((lot.x+32)/64)!==Math.round(ox/64)||Math.floor((lot.z+32)/64)!==Math.round(oz/64))continue;
      if(this.hill&&lot.crosstown&&lot.crosstown!=='side'){terraces.push(lot);continue;}
      const building=yield* this.buildingKit.build(lot);building.position.x-=ox;building.position.z-=oz;buildings.push(building);
      if(lot.landmark){
        // Preserve LOD levels; flattening these through batchBuildings would render both levels.
        const detail=building.getObjectByName('landmark-detail'),anchor=new THREE.Group();building.remove(detail);anchor.position.copy(building.position);anchor.rotation.copy(building.rotation);anchor.add(detail);group.add(anchor);
        const c=Math.cos(lot.angle),s=Math.sin(lot.angle);gardenPoints.push(...lot.landmark.plantings.map(p=>({...p,x:lot.x+p.x*c+p.z*s,z:lot.z-p.x*s+p.z*c,sourceLot:lot})));
        group.userData.trees ||= [];for(const [i,t]of lot.landmark.trees.entries()){const wx=lot.x+t.x*c+t.z*s,wz=lot.z-t.x*s+t.z*c;if(yield* this.buildSignTreeExcludes(wx,wz))continue;group.userData.trees.push({...t,id:lot.id+':avenue:'+i,wx,wz,x:wx-ox,z:wz-oz,y:this.groundHeightAt(wx,wz)-.04});}
        group.userData.streetLamps ||= [];for(const [i,t]of lot.landmark.grounds.lamps.entries()){const x=lot.x+t.x*c+t.z*s,z=lot.z-t.x*s+t.z*c;group.userData.streetLamps.push({id:lot.id+':lamp:'+i,x,z,y:lot.y-.12,height:t.height,headX:x,headY:lot.y+t.height});}
      }
      if(!lot.housing&&!lot.landmark){const c=Math.cos(lot.angle),s=Math.sin(lot.angle);gardenPoints.push(...foundationPlantings(lot,this.seed).map(p=>sparseFoundationCandidate(p,lot,this.seed)).filter(Boolean).map(p=>({...p,x:lot.x+p.x*c+p.z*s,z:lot.z-p.x*s+p.z*c})));}
      if(lot.housing){const c=Math.cos(lot.angle),s=Math.sin(lot.angle),points=lot.housing.plantings.map(p=>({x:lot.x+p.x*c+p.z*s,z:lot.z-p.x*s+p.z*c,size:p.size,kind:p.kind,sourceLot:lot}));for(const p of points)if(!this.discoveryExcludes(p.x,p.z)&&!(yield* this.buildSignTreeExcludes(p.x,p.z)))gardenPoints.push(p);
        group.userData.trees ||= [];
        const gardenCandidates=lot.housing.trees.map((t,i)=>{const wx=lot.x+t.x*c+t.z*s,wz=lot.z-t.x*s+t.z*c;return {...t,id:lot.id+':garden:'+i,wx,wz,x:wx-ox,z:wz-oz,y:this.groundHeightAt(wx,wz)-.04,forest:.4};});
        const gardenTrees=[];for(const t of gardenCandidates)if(!this.discoveryExcludes(t.wx,t.wz,2.8)&&!(yield* this.buildSignTreeExcludes(t.wx,t.wz)))gardenTrees.push(t);
        group.userData.trees.push(...connectedTrees(gardenTrees,5,2));
      }
      group.userData.buildings ||= [];group.userData.buildings.push(lot);yield;
    }
    const world=this,valid=function*(p){return !world.discoveryExcludes(p.x,p.z)&&!(yield* world.buildSignTreeExcludes(p.x,p.z))&&!world.waterAt(p.x,p.z)&&world.groundNormalAt(p.x,p.z).y>.92;};
    const filler=yield* buildNeighborhoodPlantings(this.buildingLotsNear(oz,90,ox),this.seed,ox,oz,z=>this.roadCenter(z),z=>this.roadHalfWidth(z),this.neighborhoodLanesNear(oz,40),function*(p){return (yield* valid(p))&&!world.discoveryExcludes(p.x,p.z,2.8);});
    for(const p of filler.plants)if(yield* valid(p))gardenPoints.push(p);group.userData.trees ||= [];
    for(const t of filler.trees)group.userData.trees.push({id:t.id,wx:t.x,wz:t.z,x:t.x-ox,z:t.z-oz,y:this.groundHeightAt(t.x,t.z)-.04,scale:t.scale,rotation:t.rotation,conifers:t.conifers,forest:.4});
    yield* buildHill(this,group,ox,oz,terraces);
    yield* buildBuildingBatches(buildings,group);yield;addResidentialLanes(this,ox,oz,group);addResidentialLamps(this,ox,oz,group);
    const planted=[],soil=new ReclaimedGeometry(),review={candidates:gardenPoints.length,accepted:0,pavedOrObstructed:0,soilPockets:0,rootSamples:[]};
    let processedGardens=0;
    for(const p of gardenPoints){
      if(processedGardens++%8===0)yield;
      const footprint=this.undergrowth.footprintFor(this,p,ox,oz);
      if(!(yield* buildNativeGardenFits(this,p,footprint))){review.pavedOrObstructed++;continue;}
      const {sourceLot:_lot,...point}=p;planted.push(point);
      if(p.zone==='sparse-foundation'){
        const radius=Math.min(.60,Math.max(.24,footprint.radius*.42)),direction=[Math.cos(p.x*.7+p.z*.3),Math.sin(p.x*.7+p.z*.3)],start=soil.positions.length,normal=this.groundNormalAt(p.x,p.z);
        appendReclaimedSoil(soil,p.x-ox,this.groundHeightAt(p.x,p.z)+.004,p.z-oz,`${this.seed}:${p.x}:${p.z}`,{radiusX:radius,radiusZ:radius*.75,direction,stones:true});
        // Fit the small soil pocket to the local terrain plane; a horizontal
        // dirt disc would float above the downhill side of a sloping verge.
        for(let i=start;i<soil.positions.length;i+=3)soil.positions[i+1]-=(normal.x*(soil.positions[i]-(p.x-ox))+normal.z*(soil.positions[i+2]-(p.z-oz)))/normal.y;
        review.soilPockets++;if(review.rootSamples.length<24)review.rootSamples.push({x:p.x,z:p.z,kind:p.kind,radius:footprint.radius,soilRadius:radius});
      }
    }
    if(soil.positions.length){
      const geometry=soil.geometry(),mesh=new THREE.Mesh(geometry,this.buildingKit.reclaimedLeaves);mesh.name='Sparse native shrub soil pockets';mesh.receiveShadow=true;mesh.userData.ownedGeometries=[geometry];group.add(mesh);
    }
    review.accepted=planted.length;group.userData.nativeGardenReview=review;
    group.userData.neighborhoodPlantings={plants:planted.length,trees:filler.trees.length};
    yield* this.undergrowth.buildGarden(this,group,planted,ox,oz);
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
  biomeAt(x,z) { return this.surfaceContext()?.climateAt(x,z,this.groundHeightAt(x,z)).biome??this.regionAt(z,x).name; }
  // One authored grammar per 512 m: long empty approaches, then a familiar
  // place intended for people who are conspicuously absent. Never random clutter.
  siteAt(z) {const index=Math.round((z-128)/512),center=index*512+128,place=this.regionAt(center);return {index,z:center,side:index===0?-1:hash(index,13,this.seed)>.5?1:-1,type:((index%3)+3)%3,active:!this.authored().junctionsNear(center,40).length>0&&!(place.grassland>.25)&&place.weights.countryside>.65&&hash(index,66,this.seed)>.73};}
  updateWeather(state) {
    if(this.waterUniforms)updateWaterWeather(this.waterUniforms,state||{});
    this.weather=state||{};updateSurfaceWeather(this,this.weather);
    this.wetness=THREE.MathUtils.clamp(state?.wetness??state?.weatherAmount??0,0,1);
    const wind=THREE.MathUtils.clamp(state?.wind??.3,0,1),grassWind=this.grass.material.userData.grassUniforms;
    // Keep wave propagation independent of the changing weather amplitude.
    // Multiplying absolute elapsed time by wind speed caused rapid phase jumps.
    if(grassWind)grassWind.windStrength.value=.22+wind*.78;
    // Wetness now lives in the spatial material mask, not a uniform varnish.
    this.roadMaterial.roughness=.96;this.branchMaterial.roughness=.96;
    this.roadMaterial.color.setHex(0xbabcc0).multiplyScalar(1-this.wetness*.16);
    this.branchMaterial.color.copy(this.roadMaterial.color);
    this.wallMaterial.roughness=THREE.MathUtils.lerp(1,.72,this.wetness);
    const streetNight=practicalLightLevel(state);
    this.streetLens.color.setHex(0x747c80).lerp(this.streetLens.emissive,streetNight);
    this.streetLens.emissiveIntensity=streetNight*14;
    this.streetGlow.opacity=streetNight*(.10+(state?.mist??0)*.12);
    this.roadsideLamp.emissiveIntensity=streetNight*16;
    this.roadsideLamp.color.setHex(0x676e70).lerp(this.roadsideLamp.emissive,streetNight);
    this.roadsideGlow.opacity=streetNight*(.135+(state?.mist??0)*.08);
    this.buildingKit.updateWeather(state);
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
      const {z,x,massive,scale,angle}=plan,w=plan.width,h=2.45*scale,postHeight=massive?8.0:5.8,faceY=postHeight-h*.45;
      const c=Math.cos(angle),sn=Math.sin(angle),point=(dx,dz)=>({x:x+c*dx+sn*dz,z:z-sn*dx+c*dz});
      const feet=[-w*.34,w*.34].map(dx=>point(dx,-.30*scale));
      const y=Math.max(this.heightAt(x,z),...feet.map(p=>this.heightAt(p.x,p.z)));
      const boardBox=(dx,dy,dz,bw,bh,bd,material)=>{const q=point(dx,dz);box(q.x,y+dy,q.z,bw,bh,bd,material,angle);};
      for(const q of feet){const foot=this.heightAt(q.x,q.z);post(q.x,foot,q.z,.13*scale,y+postHeight-foot,this.roadsideMetal);box(q.x,foot+.15,q.z,.48*scale,.3,.48*scale,this.concreteMaterial,angle);}
      boardBox(0,faceY,-.2*scale,w,h,.19+.4*scale,this.roadsideRoof);
      for(const reverse of [false,true]){const face=posterGeometry(w-.2,h-.2,plan.posterIndex);if(reverse)face.rotateY(Math.PI);face.translate(0,faceY,reverse?-.11-.4*scale:.105);face.rotateY(angle);face.translate(x-ox,y,z-oz);add(face,this.discoveryArt);}
      (group.userData.billboards||=[]).push({...plan,art:true});
      for(const dx of [-w*.31,w*.31]){
        boardBox(dx,postHeight+.2,.35,.10,.08,.72,this.roadsideMetal);boardBox(dx,postHeight+.14,.65,.32,.05,.18,this.roadsideLamp);
        const lamp=point(dx,.7),target=point(dx,.12);
        (group.userData.practicalLights||=[]).push({id:`billboard:${cell}:${dx}`,kind:'billboard',position:[lamp.x,y+postHeight+.08,lamp.z],target:[target.x,y+faceY-.45,target.z],power:1500,range:20,angle:1.08,color:0xffd5a2});
      }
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
        this.flyoverSigns.set(key,new MeshStandardNodeMaterial({map,roughness:.86,side:THREE.DoubleSide}));
      }
      const heading=roadApproachHeading(this,x,z,45,travel);
      post(x,y,z,.085,3.3,this.roadsideMetal);box(x,y+2.85,z,3.75,1.4,.10,this.roadsideRoof,heading);
      const face=new THREE.PlaneGeometry(3.65,1.3);face.rotateY(heading);face.translate(x-ox+Math.sin(heading)*.06,y+2.85,z-oz+Math.cos(heading)*.06);add(face,this.flyoverSigns.get(key));
      (group.userData.flyoverApproaches||=[]).push({...approach,branchId:plan.id,x,y,heading});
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
      this.placePalette ||= Object.fromEntries(Object.entries({cedar:0x665145,faded_sage:0x68776a,weathered_stone:0x686c65,ochre:0x776a50}).map(([name,color])=>[name,new MeshStandardNodeMaterial({color,metalness:.28,roughness:.72})]));
      const accent=this.placePalette[element.style?.palette]||this.roadsideMetal;
      if(element.kind==='notice_board'){
        const angle=roadApproachHeading(this,x,z,20)+side*Math.PI/2,c=Math.cos(angle),sn=Math.sin(angle);
        const point=(dx,dz)=>({x:x+c*dx+sn*dz,z:z-sn*dx+c*dz});
        const boardBox=(dx,dy,dz,w,h,d,m)=>{const q=point(dx,dz);box(q.x,y+dy,q.z,w,h,d,m,angle);};
        const addPanel=(g,dx,dz,reverse,material)=>{g.rotateY((reverse?side:-side)*Math.PI/2);g.translate(dx,1.9,dz);g.rotateY(angle);g.translate(x-ox,y,z-oz);add(g,material);};
        for(const dz of [-1,1]){const q=point(side*.15,dz);post(q.x,y,q.z,.055,1.0,this.roadsideMetal);}
        boardBox(0,1.9,0,.12,1.8,2.9,this.roadsideDark);
        boardBox(-side*.075,1.9,0,.025,1.7,2.8,this.roadsideRoof);
        const campaign=districtCampaign(this.seed,place.z);
        for(const reverse of [false,true]){
          const dx=(reverse?side:-side)*.105;
          addPanel(wornSignFace(1.65,1.65,37),dx,-.52,reverse,this.authoredRenderer.mapMaterial);
          addPanel(posterGeometry(.75,.375,campaign.familyIndex*8+campaign.variation),dx,.85,reverse,this.discoveryArt);
        }
        const tornTrim=new THREE.BoxGeometry(.09,.06,.65);tornTrim.rotateX(side*.16);tornTrim.translate(0,1.0,1.05);tornTrim.rotateY(angle);tornTrim.translate(x-ox,y,z-oz);add(tornTrim,this.roadsideMetal);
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
          const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');ctx.fillStyle={cedar:'#51483e',faded_sage:'#536359',weathered_stone:'#555b52',ochre:'#665b45'}[element.style?.palette]||'#3e4a3e';ctx.fillRect(0,0,512,192);ctx.strokeStyle='#bdc0a8';ctx.lineWidth=5;ctx.strokeRect(9,9,494,174);ctx.textAlign='center';ctx.fillStyle='#ddd8bc';ctx.font='48px Georgia';ctx.fillText(displayName,256,101,460);ctx.font='20px sans-serif';ctx.fillText('PLEASE DRIVE SLOWLY',256,150);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;this.placeSigns.set(cacheKey,new MeshStandardNodeMaterial({map:tex,roughness:.95,side:THREE.DoubleSide}));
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
    const g=new THREE.PlaneGeometry(size,size,segments,segments);g.rotateX(-Math.PI/2);const p=g.attributes.position;
    // This short-lived cache exists only while assembling the first
    // reserve. No rendered resources or collision meshes are serialised.
    const ground=!far&&size===64&&segments===16&&this.openingGround?.get(ox/64+','+oz/64);
    if(ground){
      for(let i=0;i<p.count;i++){
        g.attributes.uv.setXY(i,(ox+p.getX(i))/9,(oz+p.getZ(i))/9);
        p.setY(i,ground[i]);
      }
      let at=p.count;
      for(const [key,stride] of Object.entries(groundChannels)){
        const end=at+stride*p.count;
        g.setAttribute(key,new THREE.BufferAttribute(ground.slice(at,end),stride));
        at=end;
      }
      g.computeVertexNormals();
      return g;
    }
    // Fixed-size attributes avoid growing JS arrays and copying them again at
    // publication. Keep colour intermediates in double precision until the
    // cavity pass, preserving the original final Float32 values exactly.
    const colors=new Float64Array(p.count*3),treeCover=new Float32Array(p.count),fieldMask=new Float32Array(p.count),aridity=new Float32Array(p.count),surfaceRoad=new Float32Array(p.count*2);
    // The far grid advances in exact 16 m cells. Reuse only raw samples,
    // before river fitting, neighbour damping and normal generation. This
    // leaves newly exposed edges identical to a completely cold build.
    const cacheable=far&&this.county&&size===2048&&segments===128;
    const previous=cacheable&&this.farSamples;
    const offsetX=(ox-previous?.ox)/16,offsetZ=(oz-previous?.oz)/16;
    const reuse=previous&&previous.atlas===this.county&&previous.seed===this.seed&&
      Number.isInteger(offsetX)&&Number.isInteger(offsetZ);
    const heights=cacheable?new Float32Array(p.count):null;
    const surrounding=[];if(!far){const cx=Math.round(ox/this.size),cz=Math.round(oz/this.size);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){surrounding.push(...(yield* this.buildTreePlacements(cx+dx,cz+dz)));yield;}}
    for(let i=0;i<p.count;i++) {
      // Dense junction grading can be expensive per vertex. Four queries per
      // slice let the shared deadline regain control before a whole row runs.
      if(i%4===0)yield;
      const x=ox+p.getX(i),z=oz+p.getZ(i);
      g.attributes.uv.setXY(i,x/9,z/9);
      if(reuse){
        const col=i%(segments+1)+offsetX,row=Math.floor(i/(segments+1))+offsetZ;
        if(col>=0&&col<=segments&&row>=0&&row<=segments){
          const j=row*(segments+1)+col;
          p.setY(i,heights[i]=previous.heights[j]);
          treeCover[i]=previous.treeCover[j];
          fieldMask[i]=previous.fieldMask[j];
          aridity[i]=previous.aridity[j];
          surfaceRoad[2*i]=previous.surfaceRoad[2*j];
          surfaceRoad[2*i+1]=previous.surfaceRoad[2*j+1];
          for(let k=0;k<3;k++)colors[3*i+k]=previous.colors[3*j+k];
          continue;
        }
      }
      const y=this.heightAt(x,z,false,far),m=noise(x/31,z/31,this.seed+33)*.5+.5;
      p.setY(i,y-(far?.04:0));
      if(heights)heights[i]=p.getY(i);
      const roadParameters=groundSurfaceParameters(this,x,z);surfaceRoad[i*2]=roadParameters[0];surfaceRoad[i*2+1]=roadParameters[1];
      const district=this.county?.districts.at(x,z);aridity[i]=district?.kind==='desert'?district.weight:0;
      // Low-frequency grass/heather patches, rather than unrelated per-vertex noise.
      const d=Math.abs(x-this.roadCenter(z)),shade=THREE.MathUtils.lerp(.84,1.04,m),verge=1-THREE.MathUtils.smoothstep(Math.abs(d-6.5),0,3.0);
      let canopy=1;for(const tree of surrounding){const distanceSq=(x-tree.wx)**2+(z-tree.wz)**2,spread=tree.scale*tree.scale*22;if(distanceSq<spread*8){canopy*=1-Math.exp(-distanceSq/spread)*.27;canopy*=1-Math.exp(-distanceSq/(spread*.22))*.18;}}
      const groundShade=Math.max(.69,canopy);
      colors[i*3]=(.94+verge*.03)*shade*groundShade;colors[i*3+1]=shade*groundShade;colors[i*3+2]=(.91-verge*.01)*shade*groundShade;
      const field=this.ruralFieldAt(z);treeCover[i]=Math.max(1-canopy,this.forestAt(x,z,field)*THREE.MathUtils.smoothstep(d,5.5,12)*.72);fieldMask[i]=field?.type==='farmland'?field.weight*THREE.MathUtils.smoothstep(d,12,30):field?.type==='barren'?-field.weight*THREE.MathUtils.smoothstep(d,12,30):0;
    }
    if(cacheable){
      yield;
      this.farSamples={atlas:this.county,seed:this.seed,ox,oz,heights,treeCover,fieldMask,aridity,surfaceRoad,colors:colors.slice()};
    }
    if(far)yield* conformRiverRoadBackdrop(g,{atlas:this.county,ox,oz,size,segments});
    // A restrained soil-darkening term in concave ground. Read the finished
    // grid, never re-evaluate procedural heights per vertex or per frame.
    const stride=segments+1,step=size/segments;
    for(let iz=1;iz<segments;iz++)for(let ix=1;ix<segments;ix++){
      if(ix===1&&iz%4===1)yield;
      const i=iz*stride+ix,around=(p.getY(i-1)+p.getY(i+1)+p.getY(i-stride)+p.getY(i+stride))*.25;
      const damp=countyLandformDamp(ox+p.getX(i),oz+p.getZ(i),p.getY(i),around,step);
      for(let c=0;c<3;c++)colors[i*3+c]*=damp;
    }
    yield;
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('treeCover',new THREE.BufferAttribute(treeCover,1));g.setAttribute('fieldMask',new THREE.BufferAttribute(fieldMask,1));g.setAttribute('aridity',new THREE.BufferAttribute(aridity,1));g.setAttribute('surfaceRoad',new THREE.BufferAttribute(surfaceRoad,2));
    if(cacheable)this.farSamples.ridges=yield* refineRidges(this,g,ox,oz,reuse?previous.ridges:null);
    yield;
    g.computeVertexNormals();return g;
  }
  ribbon(oz,ox,inner,outer,material,group,raise=.06,skip,length=this.size,step=2,useGround=false,roadSurface=false) {return finishBuild(this.buildRibbon(oz,ox,inner,outer,material,group,raise,skip,length,step,useGround,roadSurface));}
  *buildRibbon(oz,ox,inner,outer,material,group,raise=.06,skip,length=this.size,step=2,useGround=false,roadSurface=false) {
    const positions=[],uv=[],indices=[],stripe=[],surfaceRoad=[];
    for(let j=0;j<=length/step;j++) {if(j%8===0)yield;const z=oz-length/2+j*step,c=this.roadCenter(z);const left=c+(typeof inner==='function'?inner(z):inner),right=c+(typeof outer==='function'?outer(z):outer);for(const x of [left,right]){stripe.push(x-left,right-left);surfaceRoad.push(x-c,this.roadHalfWidth(z));positions.push(x-ox,(roadSurface?highwaySurfaceAt(this,x,z)-.06:useGround?this.groundHeightAt(x,z):this.heightAt(x,z))+raise,z-oz);uv.push((x-c)/3.8,z/3.8);}}
    for(let j=0;j<length/step;j++){if(!this.highwayActive(oz-length/2+(j+.5)*step)||skip && skip(oz-length/2+j*step))continue;const a=j*2;indices.push(a,a+2,a+1,a+2,a+3,a+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('stripeSpan',new THREE.Float32BufferAttribute(stripe,2));g.setAttribute('surfaceRoad',new THREE.Float32BufferAttribute(surfaceRoad,2));g.setIndex(indices);g.computeVertexNormals();if(material===this.paintMaterial||material===this.centerPaintMaterial)markingBounds(ribbonMarkingCoordinates(g));const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);return mesh;
  }
  createRoad(ox,oz,group) {return finishBuild(this.buildRoad(ox,oz,group));}
  *buildHighwayProfile(ox,oz,group,options){return yield* buildHighwayProfile(this,ox,oz,group,options);}
  *buildRoad(ox,oz,group) {
    // One owner per longitudinal road tile. No duplicate coplanar road surfaces.
    const half=z=>this.roadHalfWidth(z);
    yield* this.buildHighwayProfile(ox,oz,group,{shoulder:true});
    yield* this.buildHighwayProfile(ox,oz,group);
    for(const side of [-1,1])(yield* this.buildRibbon(oz,ox,z=>side*(half(z)-.25)-.055,z=>side*(half(z)-.25)+.055,this.paintMaterial,group,.075,z=>this.branchAccess(side,z),this.size,2,false,true));
    // A broken line guides traffic into the auxiliary lane while it is still
    // joined to the carriageway; the solid edge resumes beyond the gore.
    for(const side of [-1,1])if([oz-32,oz,oz+32].some(z=>this.branchAt(z)?.side===side))(yield* this.buildRibbon(oz,ox,z=>side*(half(z)-.25)-.055,z=>side*(half(z)-.25)+.055,this.paintMaterial,group,.08,z=>{const b=this.branchAt(z);return !this.branchAccess(side,z)||b.offset-b.halfWidth-half(z)>1||((Math.floor(z/8)%2+2)%2)!==0;},this.size,2,false,true));
    for(const side of [-1,1])if([oz-32,oz,oz+32].some(z=>this.branchAt(z)?.side===side))(yield* this.buildRibbon(oz,ox,z=>side*(half(z)-.25)-.055,z=>side*(half(z)-.25)+.055,this.paintMaterial,group,.08,z=>{const b=this.branchAt(z);return !this.branchAccess(side,z)||b.offset-b.halfWidth-half(z)<=1;},this.size,2,false,true));
    for(const side of [-1,1])(yield* this.buildRibbon(oz,ox,side*.14-.045,side*.14+.045,this.centerPaintMaterial,group,.078,undefined,this.size,2,false,true));
    // Extra broken lane markings appear only on sufficiently broad highway sections.
    const laneOffset=this.county?.50:.52,laneThreshold=this.county?6.5:9.05;
    for(const side of [-1,1])(yield* this.buildRibbon(oz,ox,z=>side*half(z)*laneOffset-.05,z=>side*half(z)*laneOffset+.05,this.paintMaterial,group,.076,z=>half(z)<laneThreshold||((z%12+12)%12)>=4,this.size,2,false,true));
    yield;this.createLakeBridge(ox,oz,group);
    yield;this.createBranchRoad(ox,oz,group);
    yield;createBarriers(this,ox,oz,group);yield;addVillagePavement(this,ox,oz,group);yield;addVillageSpaces(this,ox,oz,group);yield;addFogTownStreets(this,ox,oz,group);
    for(const lot of this.buildingLotsNear(oz,48,undefined,false)){
      if(lot.countyDistrict)continue;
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
    // County lakes/rivers/sea are rendered by the county backdrop; authored
    // landmark basins own their separate meshes. Only the legacy world needs
    // these procedural route lakes.
    if(this.county)return;
    if(!this.boundary().detailAllowed(ox,oz))return;
    for(const lake of this.landscape().lakesNear(ox,oz,48)){
      if(Math.floor((lake.x+32)/64)!==Math.round(ox/64)||Math.floor((lake.z+32)/64)!==Math.round(oz/64))continue;
      const g=createBasinWaterGeometry(lake.rx,lake.rz,48);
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
  acquireGrass(capacity) {return acquireGrass(this,capacity);}
  recycleGrass(mesh) {return recycleGrass(this,mesh);}
  createChunk(cx,cz) {const chunk=finishBuild(this.buildChunk(cx,cz));this.scene.add(chunk.group);return chunk;}
  *buildChunk(cx,cz) {
    const size=this.size,ox=cx*size,oz=cz*size,g=yield* this.buildTerrainGeometry(ox,oz,size,16),group=new THREE.Group();group.position.set(ox,0,oz);group.userData.ownedGeometries=[g];
    // Fill the depth buffer with opaque road, car and street geometry
    // before shading the soil beneath. Leave the transparent pass alone.
    const terrain=new THREE.Mesh(g,this.terrainMaterial);terrain.renderOrder=1000;terrain.receiveShadow=true;group.add(fitStaticBounds(terrain));this.createLakes(ox,oz,group);
    const trees=yield* this.buildTreePlacements(cx,cz);group.userData.trees=[...trees];
    if(!this.detailAllowed(ox,oz,48))return {group,geometry:g};
    if(cx===highwayStripOwner(this,oz,size)){yield* this.buildRoad(ox,oz,group);yield;this.liminalKit.populate(group,ox,oz);}yield* this.buildBuildings(ox,oz,group);
    if(needsGroundDetail(this,ox,oz)){
      const grass=yield* buildGrassCover(this,g,cx,cz);
      if(grass){group.add(grass);group.userData.grass=grass;}
      yield* this.undergrowth.build(this,group,ox,oz);yield;
      yield* this.surfaceDetails.build(group,cx,cz,g);yield;
    }
    this.discoveryRenderer.populate(group,this.discoveryPlansNear(oz,64),ox,oz);
    yield* buildAuthoredApproaches(this,group,ox,oz);yield;this.authoredWayfinding.populate(group,ox,oz);yield;this.roadSignRenderer.populate(group,ox,oz);
    // Large campuses have independent extent-aware residency. Their centre tile
    // may retire while the driver is still in an outer hall or service court.
    return {group,geometry:g};
  }
  updateDistant(cx,cz) {
    const key=`${Math.floor(cx/4)},${Math.floor(cz/4)}`;if(key===this.farCell)return;this.farCell=key;
    this.farRequest={key,ox:Math.floor(cx/4)*256,oz:Math.floor(cz/4)*256};
  }
  *buildDistant({key,ox,oz}) {
    // This local patch supplies nearby ridge silhouettes; 32 m facets were
    // visible behind Keeper Pier. Keep the wider county backdrop independent.
    const g=yield* this.buildTerrainGeometry(ox,oz,2048,128,true),samples=new Float32Array(this.roadSamples.length);
    for(let i=0;i<=512;i++){if(i%16===0)yield;const z=oz-1024+i*4,p=this.regionAt(z);samples[i*4]=this.roadCenter(z);samples[i*4+1]=p.weights.mountain;samples[i*4+2]=p.weights.village;samples[i*4+3]=this.roadHalfWidth(z);}
    const group=new THREE.Group();group.userData.ownedGeometries=[g];group.position.set(ox,0,oz);
    // Split the regular grid into conservative, view-specific draw ranges.
    // The adaptive pass inserts extra summits and has its own index layout.
    if(g.attributes.position.count===129*129&&g.index.count===128*128*6){
      const sectors=terrainSectors(g,this.farMaterial);
      yield* sectors.updateBounds();
      for(const surface of sectors.group.children)surface.renderOrder=1100;
      group.add(sectors.group);
    }else{
      const surface=new THREE.Mesh(g,this.farMaterial);
      surface.renderOrder=1100;
      group.add(surface);
    }
    group.userData.applyCoverage=yield* terrainCoverage(g,ox,oz);
    yield* this.buildHighwayProfile(ox,oz,group,{length:2048,step:4,lower:.035});
    for(const side of [-1,1])yield* this.buildRibbon(oz,ox,z=>side*(this.roadHalfWidth(z)-.25)-.055,z=>side*(this.roadHalfWidth(z)-.25)+.055,this.paintMaterial,group,.035,undefined,2048,4,false,true);
    return{group,samples,oz,key};
  }
  release(chunk) {return releaseChunk(this,chunk);}
  preload(position,options) {return preloadWorld(this,position,options);}
  preloadAsync(position,options) {return preloadWorldAsync(this,position,options);}
  readyAround(position,radius=180,options) {return isWorldReady(this,position,radius,options);}
  prioritizeJourney(tiles,position) {return prioritizeJourney(this,tiles,position);}
  update(position,options) {return updateWorld(this,position,options);}
  scenerySnapshot(position=this.lastPosition,radius=180) {
    const trees=[];for(const chunk of this.chunks.values())for(const t of chunk.group.userData.trees||[])if(Math.hypot(t.wx-position.x,t.wz-position.z)<radius)trees.push({id:t.id,position:[t.wx,t.y,t.wz],scale:t.scale,rotation:t.rotation});
    return trees.sort((a,b)=>a.id.localeCompare(b.id));
  }
  get state() {return getWorldState(this);}
  dispose() {return disposeWorld(this);}
}
