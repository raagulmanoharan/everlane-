import {installGrassRows} from './render/grass-rows.js';
import * as THREE from 'three';
import {ecologyAt,ecologyUniform,meadowPatchAt} from './ground-ecology.js';
import {buildingVegetationExcludes} from './overgrowth.js';
import {configureGrassNodes} from './render/grass-nodes.js';
import {GROUND_DETAIL,groundDetailVariant,tuftProfile} from './groundcover-profile.js';
import {buildBadlandsEcology} from './badlands-ecology.js';
import {buildCountyPavementGrowthClearance,fitGrassClumpToPavement} from './pavement-growth-clearance.js';

// One shared tuft/material and one capacity class, recycled with terrain chunks.
export const GRASS_GRID=80;
const COUNTY_GRID=60,MOBILE_GRID=44;
export const COUNTY_PATCH_CAPACITY=(COUNTY_GRID/2)**2;
export const GRASS_CAPACITY=GRASS_GRID*GRASS_GRID;
export const GRASS_FADE=[78,132];
export const GRASS_CULL=GRASS_FADE[1]+Math.SQRT2*32+2;
// The base is a low mat under nearby mesh blades, then gradually supplies
// distant height as those blades fade. Never shrink its ground footprint.
export const GRASS_STANDIN_HANDOFF_GLSL=`
float grassStandinHandoff(float distanceToViewer){
 return mix(.75,1.,smoothstep(${GROUND_DETAIL.full.toFixed(1)},${GROUND_DETAIL.end.toFixed(1)},distanceToViewer));
}`;
const up=new THREE.Vector3(0,1,0),aridTint=new THREE.Color(.36,.33,.24);
function hash(x,z,s){let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(s|0,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}

// Use the already-built triangles, rather than evaluating the procedural world
// twenty times for each root and normal. Also matches the actual rendered slope.
export function terrainGrassSample(geometry,size,x,z,out){
  const p=geometry.attributes.position,n=Math.round(Math.sqrt(p.count))-1,step=size/n;
  const gx=Math.max(0,Math.min(n-1e-6,(x+size/2)/step)),gz=Math.max(0,Math.min(n-1e-6,(z+size/2)/step));
  const ix=Math.floor(gx),iz=Math.floor(gz),u=gx-ix,v=gz-iz,i=iz*(n+1)+ix;
  const a=p.getY(i),b=p.getY(i+1),c=p.getY(i+n+1),d=p.getY(i+n+2);
  const dx=u+v<=1?b-a:d-c,dz=u+v<=1?c-a:d-b;
  out.y=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  const aridity=geometry.attributes.aridity;if(aridity){const a=aridity.getX(i),b=aridity.getX(i+1),c=aridity.getX(i+n+1),d=aridity.getX(i+n+2);out.aridity=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}else out.aridity=0;
  out.normal.set(-dx/step,1,-dz/step).normalize();return out;
}

export function* buildGrassCover(world,geometry,cx,cz){
  const size=world.size,ox=cx*size,oz=cz*size,seed=world.seed;
  // Keep the same total tuft footprint with fewer independently sampled
  // roots. The final pavement fit still bounds each clump along a road.
  const grid=world.county?(world.mobile?MOBILE_GRID:COUNTY_GRID):GRASS_GRID,step=size/grid;
  // Keep detail bounded around the playable road landscape; distant vegetation
  // remains a ground material, not millions of offscreen grass instances.
  if(!world.county&&Math.abs(world.boundary().offset(ox,oz))>192+size&&!world.authored?.().detailAllowed(ox,oz,32))return null;
  // Each quadrant owns exactly one slot per possible cell.
  const split=!!world.county, capacity=split?(grid/2)**2:GRASS_CAPACITY;
  const acquirePatch=()=>{
    const mesh=world.acquireGrass(capacity);
    mesh.userData.detailVariants ||= new Uint8Array(capacity);
    mesh.count=0;
    if(split&&world.grassViewer){
      const rows=mesh.userData.grassRows??=installGrassRows(mesh,grid/2,world.grassViewer,tuftProfile(world).fade?.[1]??GRASS_FADE[1]);
      rows.reset();
    }
    return {mesh,minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity};
  };
  const patches=[acquirePatch()];
  const q=new THREE.Quaternion(),turn=new THREE.Quaternion(),point=new THREE.Vector3(),scale=new THREE.Vector3(),tint=new THREE.Color();
  let transferred=false;
  try{
  const pavement=yield* buildCountyPavementGrowthClearance(world,ox,oz);
  const bay=world.narrativeBays?.growthClearance(ox,oz);

  const badlandsEcology=yield* buildBadlandsEcology(world,geometry,ox,oz);
  if(split)for(let i=1;i<4;i++){yield;patches.push(acquirePatch());}
  const surface={y:0,normal:new THREE.Vector3()},ecology=[0,0,0],ecologySeed=ecologyUniform(world).value;
  const footprint={clearance:Infinity};
  const cemeteries=(world.authored?.().near?.(oz,size)||[]).filter(p=>p.id==='sad_hill');
  if(cemeteries[0])world.grassCemetery?.value.set(cemeteries[0].x,cemeteries[0].z,156);
  for(let i=0;i<grid*grid;i++){
    if(i%8===0)yield;
    // Jittered cells preserve organic placement without random large empty holes.
    const ix=i%grid,iz=Math.floor(i/grid),sx=cx*grid+ix,sz=cz*grid+iz;
    const jitter=split?.82:.38;
    const x=(ix+.5+(hash(sx,sz,seed+411)-.5)*jitter)*step-size/2,z=(iz+.5+(hash(sx,sz,seed+427)-.5)*jitter)*step-size/2;
    const wx=ox+x,wz=oz+z,d=Math.abs(wx-world.roadCenter(wz));
    const shoulderDistance=world.county?world.roadClearance(wx,wz):d-world.roadHalfWidth(wz);
    if(shoulderDistance<.25||(!world.county&&d>192&&!world.authored?.().detailAllowed(wx,wz)))continue;
    terrainGrassSample(geometry,size,x,z,surface);
    if(surface.normal.y<.68)continue;
    const patch=meadowPatchAt(wx,wz,ecologySeed),random=hash(sx,sz,seed+617);
    const arid=surface.aridity||0;
    // Wet badlands retain low hardy cover; their aridity shapes height/species,
    // not huge empty patches among a few isolated identical grass cards.
    const density=(.995+patch*.005)*THREE.MathUtils.smoothstep(surface.normal.y,.68,.86)*(1-arid*.30);
    if(random>density*THREE.MathUtils.smoothstep(shoulderDistance,.22,.95))continue;
    const pavementDistance=pavement?.records?pavement.at(wx,wz,surface.y-.035):undefined;
    // Protect the carriageway as well as pavements and walkways. A root
    // outside the painted edge can still swing several metres into a lane.
    footprint.clearance=Math.min(shoulderDistance,pavementDistance??Infinity);
    if(bay)footprint.clearance=Math.min(footprint.clearance,bay(wx,wz));
    if(footprint.clearance<.15)continue;
    if((world.groundcoverExcludes?.(wx,wz,.15,world.county?shoulderDistance:undefined,pavementDistance,footprint)??world.discoveryExcludes(wx,wz))||world.neighborhoodLaneAt(wx,wz)>0||world.waterAt(wx,wz)||world.liminalExcludes(wx,wz)||world.branchExcludes(wx,wz,1)||buildingVegetationExcludes(world,wx,wz))continue;
    if(d<11.5){const site=world.siteAt(wz);if(site.active&&Math.abs(wz-site.z)<15)continue;}
    // Forest and field queries have no effect on rejected roots.
    const field=world.ruralFieldAt(wz),woodland=world.forestAt(wx,wz,field);
    const variation=hash(sx,sz,seed+433),accent=hash(sx,sz,seed+434),tall=field?.tall??(field?.type==='wild_field'?field.weight:0);
    const shoulderScale=THREE.MathUtils.lerp(.42,1,THREE.MathUtils.smoothstep(shoulderDistance,.25,1.7));
    const thicket=THREE.MathUtils.smoothstep(patch,.48,.88)*Math.max(.35,woodland);
    const width=(2.22+variation*.72)*shoulderScale*(1+thicket*.10)*(split?68/grid:1);
    // Matted low growth beneath irregular tall colonies; no mown field interior.
    const basal=(.32+patch*patch*.45+variation*.19)*(1-woodland*.25)*(1-arid*.35);
    // Adjacent stems share moisture and shelter. Matted pockets and long
    // seed heads follow the same nine-metre field as the ground material.
    const vigour=split?THREE.MathUtils.smoothstep(patch,.22,.77):.5;
    const height=(accent<.73-patch*.40?basal:basal+(.24+patch*.73+tall*.32)*(1-woodland*.30)*(1-arid*.35))*(1+thicket*.30)*(.69+vigour*.62);
    q.setFromUnitVectors(up,surface.normal);q.multiply(turn.setFromAxisAngle(up,hash(sx,sz,seed+435)*Math.PI*2));
    const cemetery=cemeteries.some(p=>Math.hypot(wx-p.x,wz-p.z)<156);
    // Grave fields need connected low growth. The old compounded footprint
    // shrink left repeated isolated leaf prints even with a dense root lattice.
    const turfWidth=cemetery?.82+patch*.22:1,turfHeight=cemetery?.66+patch*patch*.70+(accent>.9?.26:0):1;
    scale.set(width*turfWidth,height*shoulderScale*turfHeight,width*(.88+accent*.23)*turfWidth);
    // Roots remain dense on soil. Only the broad clump contracts at a paved
    // edge; formerly its 2m cards projected from a root merely .15m away.
    // Keep the road exclusion intact, but let narrow verges grow low
    // spreading tufts instead of stretching the same tuft into a pillar.
    if(split&&footprint.clearance<2.8){
      const shelter=THREE.MathUtils.smoothstep(footprint.clearance,.70,2.8);
      scale.y*=THREE.MathUtils.lerp(.36+.25*variation,1,shelter);
    }
    if(footprint.clearance<Infinity)fitGrassClumpToPavement(scale,surface.normal,footprint.clearance,.82,accent);
    world.matrix.compose(point.set(x,surface.y-.035,z),q,scale);
    const patchData=patches[split?Number(ix>=grid/2)+2*Number(iz>=grid/2):0];
    const grass=patchData.mesh,used=grass.count++;
    patchData.minX=Math.min(x,patchData.minX);patchData.maxX=Math.max(x,patchData.maxX);
    patchData.minY=Math.min(surface.y,patchData.minY);patchData.maxY=Math.max(surface.y,patchData.maxY);
    patchData.minZ=Math.min(z,patchData.minZ);patchData.maxZ=Math.max(z,patchData.maxZ);
    grass.userData.grassRows?.include(iz%(grid/2),used,x,surface.y,z);
    grass.setMatrixAt(used,world.matrix);grass.userData.detailVariants[used]=groundDetailVariant(wx,wz);ecologyAt(wx,wz,ecologySeed,ecology);tint.setRGB(...ecology);if(arid)tint.lerp(aridTint,arid*.75);grass.setColorAt(used,tint);
  }
  const batch=split?new THREE.Group():patches[0].mesh;
  if(split)batch.count=0;
  batch.userData.badlandsEcology=badlandsEcology;
  for(const {mesh,minX,maxX,minY,maxY,minZ,maxZ} of patches){
    if(!mesh.count)continue;
    // Cover the full jittered root box, wind, slope and tallest tuft. Avoid
    // Three's second O(roots) matrix pass at the end of a cooperative build.
    const sphere=mesh.boundingSphere ||= new THREE.Sphere();
    sphere.center.set((minX+maxX)/2,(minY+maxY)/2,(minZ+maxZ)/2);
    sphere.radius=Math.hypot(maxX-minX,maxY-minY,maxZ-minZ)/2+(world.mobile?6:4);
    // The wind-expanded sphere remains the frustum bound. Only roots
    // determine shader distance, even on a cliff. Allow for world float32
    // rounding at the county limits and refresh on every pool checkout.
    if(split)mesh.userData.rootBounds={minX:minX-.025,maxX:maxX+.025,minZ:minZ-.025,maxZ:maxZ+.025};
    for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,mesh.count*attribute.itemSize);
      attribute.needsUpdate=true;
    }
    if(split){batch.add(mesh);batch.count+=mesh.count;}
  }
  transferred=batch.count>0;
  return transferred?batch:null;
  }finally{
    for(const {mesh} of patches)if(!transferred||!mesh.count)world.recycleGrass(mesh);
  }
}

export function configureGrassCover(world,{material=world.grass.material,detail=false,detailVariant=0}={}){
 world.grassViewer ||= {value:new THREE.Vector3()};world.grassCemetery ||= {value:new THREE.Vector3()};
 material.name ||= detail?'Ground cover detail '+detailVariant:'Ground cover stand-in';
 material.defines={...material.defines,SURFACE_FOG_PLANT:1,MATERIAL_RELIEF:1};
 configureGrassNodes(world,material,{detail,detailVariant,fade:tuftProfile(world).fade??GRASS_FADE});
}
