import {PhysicalLightingModel} from 'three/webgpu';
import {MeshPhysicalNodeMaterial} from './render/materials.js';
import {vec4,float,mix,floor,texture,positionWorld,normalViewGeometry,cameraViewMatrix,cameraPosition,materialReference} from 'three/tsl';
import {surfaceLayer,live} from './render/surface-nodes.js';
import {groundSurface} from './render/ground-surface.js';
import {roadSurface} from './render/road-surface.js';
import {vergeSurface} from './render/verge-surface.js';
import {markingPosition} from './render/road-marking-nodes.js';
import {paintSurface} from './render/paint-surface.js';
import {ecologyUniform} from './ground-ecology.js';
import * as THREE from 'three';
import {getPavementCells,pavementQuads} from './paving.js';
import {COUNTY_LANDFORMS} from './county-landforms.js';

function uniforms(world){
  const u=world.surfaceUniforms ||= {surfaceWetness:{value:0},surfaceAutumn:{value:0},surfaceSnow:{value:0},surfaceSummer:{value:0}};
  u.surfaceTime ||= {value:0};u.surfaceRain ||= {value:0};return u;
}
// Called once per streamed terrain vertex, not per frame or fragment. A bridge
// footprint does not turn the soil underneath it into a motorway shoulder.
export function groundSurfaceParameters(world,x,z){
  const context=world.surfaceContext?.();
  if(!context)return [Math.abs(x-world.roadCenter(z))-(world.roadHalfWidth(z)-8.1),world.regionAt(z).weights.mountain||0];
  const distance=context.clearance(x,z,{height:0,includeSupports:false});
  return [Math.min(1000,Number.isFinite(distance)?distance+8.1:1000),world.regionAt(z,x).weights.mountain||0];
}

// Material coordinates follow the actual shared road edges. Projecting onto
// each segment's centre chord changed the lateral value at curved joins, so
// snow/tyre lanes jumped by 30–40 cm even on perfectly coplanar road faces.
// Invert the bilinear quad once per generated vertex; no shader/runtime query.
export function roadSurfaceCoordinates(cell,x,z){
  // Junction ownership can expand the inner two corners into one apron fan
  // vertex. Its footprint is not a lane chart; the original shared lane edges
  // are retained as markingPoints. Using the collapsed fan caused [0,0] and
  // world-X snow/tyre stripes across an otherwise curved carriageway.
  const p=cell.markingPoints||cell.points,half=cell.width/2;
  if(p?.length!==4||!Number.isFinite(half)||half<=0)return [0,0];
  const fallback=()=>{
    const a=cell.centers?.[0]||[(p[0][0]+p[1][0])*.5,0,(p[0][2]+p[1][2])*.5];
    const b=cell.centers?.[1]||[(p[2][0]+p[3][0])*.5,0,(p[2][2]+p[3][2])*.5];
    const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    return [length>1e-8?((x-a[0])*dz-(z-a[2])*dx)/length:0,half];
  };
  const ax=p[1][0]-p[0][0],az=p[1][2]-p[0][2],bx=p[2][0]-p[0][0],bz=p[2][2]-p[0][2];
  const cx=p[3][0]-p[2][0]-ax,cz=p[3][2]-p[2][2]-az,qx=x-p[0][0],qz=z-p[0][2],det=ax*bz-az*bx;
  if(Math.abs(det)<1e-9)return fallback();
  let u=(qx*bz-qz*bx)/det,t=(ax*qz-az*qx)/det;
  for(let i=0;i<4;i++){
    const ex=qx-u*ax-t*bx-u*t*cx,ez=qz-u*az-t*bz-u*t*cz,ux=ax+t*cx,uz=az+t*cz,tx=bx+u*cx,tz=bz+u*cz,d=ux*tz-uz*tx;
    if(Math.abs(d)<1e-9)break;
    u+=(ex*tz-ez*tx)/d;t+=(ux*ez-uz*ex)/d;
  }
  if(!Number.isFinite(u)||!Number.isFinite(t))return fallback();
  // Do not clamp u: shoulders intentionally continue beyond the asphalt edge.
  return [(1-2*u)*half,half];
}

// A widened turn's ownership apron may extend beyond any one lane segment.
// Both its lane distance and asphalt/mud finish must use one canonical chart,
// rather than extrapolating the particular triangle owner's short segment.
// These charts are sampled only while generating vertices. Ordinary quads keep
// their existing charts; no fragment lookup or per-frame query is introduced.
export const ROAD_MATERIAL_CHART_LIMITS=Object.freeze({charts:32,points:96,edges:2048,values:256,depth:8,stride:5,typedBytes:2097152});
const roadCharts=new WeakMap(),chartKey=(x,z)=>`${Math.round(x*1e5)},${Math.round(z*1e5)}`;
function chartBytes(chart){return chart.data.byteLength+(chart.edges?.byteLength||0);}
function trimCharts(state){
 let bytes=[...state.charts.values()].reduce((n,c)=>n+chartBytes(c),0);
 while(state.charts.size>ROAD_MATERIAL_CHART_LIMITS.charts||bytes>ROAD_MATERIAL_CHART_LIMITS.typedBytes){
  const id=state.charts.keys().next().value;bytes-=chartBytes(state.charts.get(id));state.charts.delete(id);
 }
}
function junctionChart(county,cell){
 if(!county||!cell.markingPoints)return null;
 const road=county.roads?.get(cell.edge);if(!road||road.count<2)return null;
 let state=roadCharts.get(county);
 if(!state){state={charts:new Map(),builds:0,samples:0,reduced:0,edgeLimits:0,welds:0,depthLimits:0};roadCharts.set(county,state);}
 if(state.charts.has(road.id))return state.charts.get(road.id);
 const count=Math.min(ROAD_MATERIAL_CHART_LIMITS.points,road.count),data=new Float64Array(count*5);
 for(let i=0;i<count;i++){
  const index=road.start+Math.round(i*(road.count-1)/(count-1)),k=index*8,n=i*5;
  data[n]=county.points[k];data[n+1]=county.points[k+2];data[n+2]=county.points[k+3];
  data[n+3]=county.points[k+5];data[n+4]=-county.points[k+4];
 }
 const chart={id:road.id,data,count,half:road.width/2,length:road.length,transition:road.accessTransition,state,values:new Map(),ready:false,edges:null};
 state.charts.set(road.id,chart);state.builds++;if(count<road.count)state.reduced++;trimCharts(state);
 return chart;
}

// Clipped apron faces can share an edge with different subdivisions. Merely
// evaluating a nonlinear lane field at every vertex still creates a seam:
// one face interpolates A--B while its neighbour interpolates A--T--B. Collect
// those actual edges cooperatively, then weld T's attributes to A--B. Geometry,
// ownership and physics remain byte-for-byte unchanged. Work is bounded to a
// single short junction road, never a radius/full-world scan.
export function* prepareJunctionMaterialChart(county,cell){
 const chart=junctionChart(county,cell);if(!chart||chart.ready)return;
 // Another chunk can resume the same small builder if the first chunk is
 // cancelled while streaming. Never wait on an abandoned generator's flag.
 if(!chart.preparation){chart.preparation=collectJunctionEdges(county,chart);yield;}
 while(!chart.ready){const next=chart.preparation.next();if(next.done)break;yield;}
}
function* collectJunctionEdges(county,chart){
 const edges=new Map();let work=0,limited=false;
 for(const c of county.cellItemsForRoad?.(chart.id,{profiled:false})||[]){
  yield; // one cached/decoded cell is the largest query unit
  for(const face of c.pavement||[c.points]){
   const order=face.length===4?[0,1,3,2]:face.map((_,i)=>i);
   for(let n=0;n<order.length;n++){
    const p=face[order[n]],q=face[order[(n+1)%order.length]],pk=chartKey(p[0],p[2]),qk=chartKey(q[0],q[2]);
    if(pk!==qk){const first=pk<qk,edgeKey=first?`${pk}|${qk}`:`${qk}|${pk}`;
     if(!edges.has(edgeKey)){
      if(edges.size>=ROAD_MATERIAL_CHART_LIMITS.edges){limited=true;break;}
      edges.set(edgeKey,first?[p[0],p[2],q[0],q[2]]:[q[0],q[2],p[0],p[2]]);
     }
    }
    if(++work%32===0)yield;
   }
   if(limited)break;
  }
  if(limited)break;
 }
 // Oversized custom junctions keep the canonical lane chart but do not apply a
 // partial, traversal-order-dependent weld. The shipped atlas stays under cap.
 if(limited){chart.state.edgeLimits++;chart.edges=new Float64Array(0);}
 else{
  chart.edges=new Float64Array(edges.size*5);let i=0;
  for(const [ax,az,bx,bz] of edges.values()){
   chart.edges.set([ax,az,bx,bz,(bx-ax)**2+(bz-az)**2],i);i+=5;
   if(i%160===0)yield;
  }
 }
 chart.values.clear();chart.ready=true;chart.preparation=null;trimCharts(chart.state);
}
export function roadMaterialChartState(county){
 const s=roadCharts.get(county),charts=s?[...s.charts.values()]:[];
 return {charts:charts.length,bytes:charts.reduce((n,c)=>n+chartBytes(c),0),values:charts.reduce((n,c)=>n+c.values.size,0),
  edges:charts.reduce((n,c)=>n+(c.edges?.length||0)/5,0),pending:charts.filter(c=>!c.ready).length,
  builds:s?.builds||0,samples:s?.samples||0,reduced:s?.reduced||0,welds:s?.welds||0,depthLimits:s?.depthLimits||0,edgeLimits:s?.edgeLimits||0,
  maximumCharts:ROAD_MATERIAL_CHART_LIMITS.charts,maximumPoints:ROAD_MATERIAL_CHART_LIMITS.points,
  maximumEdgesPerChart:ROAD_MATERIAL_CHART_LIMITS.edges,maximumValues:ROAD_MATERIAL_CHART_LIMITS.charts*ROAD_MATERIAL_CHART_LIMITS.values,
  maximumTypedBytes:ROAD_MATERIAL_CHART_LIMITS.typedBytes};
}
function canonicalMaterialParameters(chart,x,z){
 const p=chart.data;let closest=Infinity,lateral=0,station=0;
 for(let i=0;i<chart.count-1;i++){
  const a=i*5,b=a+5,dx=p[b]-p[a],dz=p[b+1]-p[a+1],length2=dx*dx+dz*dz;
  if(length2<1e-12)continue;
  const t=Math.max(0,Math.min(1,((x-p[a])*dx+(z-p[a+1])*dz)/length2)),ex=x-p[a]-dx*t,ez=z-p[a+1]-dz*t,d2=ex*ex+ez*ez;
  if(d2>=closest)continue;
  const nx=p[a+3]+(p[b+3]-p[a+3])*t,nz=p[a+4]+(p[b+4]-p[a+4])*t,n=Math.hypot(nx,nz)||1;
  closest=d2;lateral=(ex*nx+ez*nz)/n;station=p[a+2]+(p[b+2]-p[a+2])*t;
 }
 let finish=null;
 if(chart.transition){
  const end=Math.min(60,chart.length*.45),start=Math.min(18,end*.3),fromAsphalt=chart.transition.from==='asphalt';
  let t=fromAsphalt?(station-start)/(end-start):(station-(chart.length-end))/(end-start);
  t=Math.max(0,Math.min(1,t));const blend=t*t*(3-2*t);finish=[fromAsphalt?blend:1-blend,1];
 }
 return {road:[lateral,chart.half],finish,station};
}
function weldedMaterialParameters(chart,x,z,depth=0,visiting=new Set()){
 const key=chartKey(x,z),cached=chart.values.get(key);if(cached)return cached;
 const edges=chart.edges;let chosen=-1,longest=0,along=0;
 if(depth<ROAD_MATERIAL_CHART_LIMITS.depth&&!visiting.has(key))for(let i=0;i<(edges?.length||0);i+=5){
  const ax=edges[i],az=edges[i+1],bx=edges[i+2],bz=edges[i+3],length2=edges[i+4];
  if(length2<=longest||x<Math.min(ax,bx)-.0001||x>Math.max(ax,bx)+.0001||z<Math.min(az,bz)-.0001||z>Math.max(az,bz)+.0001)continue;
  const dx=bx-ax,dz=bz-az,t=((x-ax)*dx+(z-az)*dz)/length2;
  if(t<1e-6||t>1-1e-6)continue;
  const ex=x-ax-t*dx,ez=z-az-t*dz;if(ex*ex+ez*ez>1e-8)continue;
  chosen=i;longest=length2;along=t;
 }
 let value;
 if(chosen>=0){
  visiting.add(key);
  const a=weldedMaterialParameters(chart,edges[chosen],edges[chosen+1],depth+1,visiting),b=weldedMaterialParameters(chart,edges[chosen+2],edges[chosen+3],depth+1,visiting);
  visiting.delete(key);
  const blend=(a,b)=>a+(b-a)*along;
  value={road:a.road.map((v,i)=>blend(v,b.road[i])),finish:a.finish?.map((v,i)=>blend(v,b.finish[i]))||null,station:blend(a.station,b.station)};
  chart.state.welds++;
 }else{
  if(depth>=ROAD_MATERIAL_CHART_LIMITS.depth)chart.state.depthLimits++;
  value=canonicalMaterialParameters(chart,x,z);
 }
 if(chart.values.size>=ROAD_MATERIAL_CHART_LIMITS.values)chart.values.delete(chart.values.keys().next().value);
 chart.values.set(key,value);return value;
}
export function junctionMaterialParameters(county,cell,x,z){
 const chart=junctionChart(county,cell);if(!chart)return null;chart.state.samples++;
 return weldedMaterialParameters(chart,x,z);
}

// Shade only the indirect light on ground receivers. Preserve paint, direct
// lighting, headlamps and the normal map through every weather transition.
function shelter(world,material){
  if(!world.skyAccess)return;
  material.aoNode=float(1).sub(world.skyAccess.occlusion.mul(.86));
}
function bindSurface(material,sample,shared){
  surfaceLayer(material,'terrain-surface',0,channels=>{
    const fields=sample(shared,vec4(materialReference('color','color'),channels.alpha),channels.normal,channels.roughness,normalViewGeometry,cameraViewMatrix,materialReference('normalScale','vec2'),cameraPosition);
    return {color:fields.get('color').rgb,alpha:fields.get('color').a,normal:fields.get('normal'),roughness:fields.get('roughness'),clearcoat:fields.get('clearcoat'),clearcoatRoughness:fields.get('clearcoatRoughness'),clearcoatNormal:fields.get('clearcoatNormal')};
  });
}
export function configureGround(world,material){
  material.userData.surfaceFamily='ground';
  if(material===world.terrainMaterial)shelter(world,material);
  material.defines={...material.defines,PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};
  const cemetery=world.authored?.().plan?.('sad_hill'),snowRegion=COUNTY_LANDFORMS.regions.find(r=>r.id==='black-fell-foothills');
  const shared={...uniforms(world),ecologySeed:ecologyUniform(world),
    scouredSnowRegion:{value:new THREE.Vector4(snowRegion.x,snowRegion.z,snowRegion.rx,snowRegion.rz)},scouredSnowFrame:{value:new THREE.Vector2(Math.cos(snowRegion.angle),Math.sin(snowRegion.angle))},
    cemeteryCenter:{value:new THREE.Vector2(cemetery?.x??1e8,cemetery?.z??1e8)},
    uGroundGrass:{value:world.grassTexture},uGroundRock:{value:world.rockTexture},uGroundSoil:{value:world.botanicalSoilTexture||world.forestTexture},uGroundSoilNormal:{value:world.botanicalSoilNormal||null},uGroundGravel:{value:world.gravelTexture},rockWeathering:{value:world.rockWeatheringTexture}};
  bindSurface(material,groundSurface,shared);
  if(material===world.farMaterial){
    const cover=floor(positionWorld.xz.add(32).div(64)).sub(live({value:world.nearCoverageOrigin},'vec2')).add(.5).div(world.gridSize||11);
    const inside=cover.x.greaterThanEqual(0).and(cover.y.greaterThanEqual(0)).and(cover.x.lessThan(1)).and(cover.y.lessThan(1));
    material.maskNode=inside.and(texture(world.nearCoverage,cover).r.greaterThan(.5)).not();
  }
}
// The open-sky environment has no buildings or trees. Attenuate only
// its reflected light in the street canyon. Leave local lamps, the sun,
// diffuse bounce and screen-space reflections at their measured strengths.
class StreetLighting extends PhysicalLightingModel {
  indirectSpecular(builder){
    super.indirectSpecular(builder);
    const sky=this.skyVisibility;
    builder.context.reflectedLight.indirectSpecular.mulAssign(sky);
    this.clearcoatSpecularIndirect?.mulAssign(sky);
  }
}
export class AsphaltMaterial extends MeshPhysicalNodeMaterial {
  copy(source){super.copy(source);this.streetSky=source.streetSky;return this;}
  setupLightingModel(){
    const lighting=new StreetLighting(this.useClearcoat);
    lighting.skyVisibility=this.streetSky?live(this.streetSky):1;
    return lighting;
  }
}
export function configureRoad(world,material=world.roadMaterial){
  if(material instanceof AsphaltMaterial)material.streetSky=uniforms(world).streetSky??={value:1};
  shelter(world,material);
  const maps=world.roadPBR;
  if(maps){material.map=maps.color;material.normalMap=maps.normal;material.roughnessMap=maps.surface;}
  else if(world.pavements){material.normalMap=world.pavements.asphalt.normalMap;material.roughnessMap=world.pavements.asphalt.roughnessMap;}
  material.normalScale.set(2.9,2.9);material.userData.surfaceFamily='road';
  // The shared open-sky HDR probe has no local occlusion. Combined with a
  // second clearcoat lobe it made wet basins read like opaque white patches.
  // Keep the existing normal/roughness detail and local SSR, but restrain the
  // substrate's specular response beneath the wet film. Live weather uniforms
  // avoid pipeline rebuilds; dry roads retain their original response.
  material.specularIntensityNode=mix(1,.48,live(uniforms(world).surfaceWetness).clamp());
  material.defines={...material.defines,SURFACE_FOG_GROUND:1};
  bindSurface(material,roadSurface,{...uniforms(world),roadColor:{value:material.map},roadNormal:{value:material.normalMap},roadSurface:{value:material.roughnessMap},uShoulder:{value:world.gravelTexture},uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange}});
}
export function configureAuxiliarySurfaces(world){
  const verge=world.vergeMaterial,paint=world.paintMaterial;
  shelter(world,verge);shelter(world,paint);
  verge.map=world.gravelTexture;verge.normalMap=world.botanicalSoilNormal||null;verge.normalScale.set(.6,.6);verge.color.copy(world.terrainMaterial.color);
  verge.userData.surfaceFamily='verge';paint.userData.surfaceFamily='road-marking';
  paint.defines={...paint.defines,SURFACE_FOG_GROUND:1};
  bindSurface(verge,vergeSurface,{...uniforms(world),map:{value:verge.map},uVergeGrass:{value:world.grassTexture},uVergeSoil:{value:world.botanicalSoilTexture||world.forestTexture}});
  paint.positionNode=markingPosition();paint.transparent=true;paint.depthWrite=false;
  bindSurface(paint,paintSurface,uniforms(world));
}

export function updateSurfaceWeather(world,state){
  const u=uniforms(world),phase=(state.seasonPhase??((state.elapsed||0)/(1800*7)))%4;
  const weight=center=>{const d=Math.min(Math.abs(phase-center),4-Math.abs(phase-center));return 1-THREE.MathUtils.smoothstep(d,.25,1.0);};
  u.surfaceWetness.value=state.wetness||0;
  if(u.streetSky)u.streetSky.value=1-.72*(state.hillLight||0)*u.surfaceWetness.value;
  u.surfaceAutumn.value=state.gloomy?0:weight(2.5);u.surfaceSnow.value=(state.snowBlend??weight(3.5))*.92;u.surfaceSummer.value=state.gloomy?0:weight(1.5);
  u.surfaceTime.value=state.elapsed||0;u.surfaceRain.value=state.rainIntensity||0;
}

/** Human-scale pavement occurs around village cores, with open driveways. */
export function addVillagePavement(world,ox,oz,group){
  const positions=[],indices=[];
  const quad=(a,b,c,d)=>{const i=positions.length/3;positions.push(...a,...b,...c,...d);indices.push(i,i+2,i+1,i,i+3,i+2);};
  for(const cell of getPavementCells(world,oz-32,oz+32))for(const face of pavementQuads(cell))quad(...face.map(([x,y,z])=>[x-ox,y,z-oz]));
  if(!positions.length)return;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(positions.flatMap((v,i)=>i%3===1?[]:[v]),2));g.setIndex(indices);g.computeVertexNormals();
  world.concreteMaterial.side=THREE.DoubleSide;const mesh=new THREE.Mesh(g,world.concreteMaterial);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);
}
