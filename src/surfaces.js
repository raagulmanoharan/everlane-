import {ecologyGLSL,ecologyUniform} from './ground-ecology.js';
import * as THREE from 'three';
import {getPavementCells,pavementQuads} from './paving.js';
import {rockWeatheringGLSL} from './rock-weathering.js';
import {wetSurfaceGLSL} from './wet-surface.js';
import {asphaltSamplingGLSL} from './road-material.js';
import {COUNTY_LANDFORMS} from './county-landforms.js';

const field = `
float surfaceHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float surfaceNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(surfaceHash(i),surfaceHash(i+vec2(1.,0.)),f.x),mix(surfaceHash(i+vec2(0.,1.)),surfaceHash(i+vec2(1.)),f.x),f.y);}
`;
// Noise chooses offsets continuously rather than repeating a fixed UV tile.
// Both reads use the unwarped derivatives, keeping distant terrain mip-filtered.
const stochastic = `
vec3 terrainSample(sampler2D tex,vec2 uv){
 float k=surfaceNoise(uv*.071)*8.,i=floor(k),f=fract(k);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 vec2 a=sin(vec2(3.,7.)*i+vec2(1.,2.))*13.7,b=sin(vec2(3.,7.)*(i+1.)+vec2(1.,2.))*13.7;
 vec3 ca=textureGrad(tex,uv+a,dx,dy).rgb,cb=textureGrad(tex,uv+b,dx,dy).rgb;
 float w=smoothstep(.16,.84,f-.08*dot(ca-cb,vec3(1.)));
 return mix(ca,cb,w);
}
vec3 terrainRelief(vec3 n,vec3 eye,float h){
 vec3 dx=dFdx(eye),dy=dFdy(eye),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);
 vec3 perturbed=abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
 return dot(perturbed,perturbed)>1.e-12?normalize(perturbed):n;
}
`;
function uniforms(world){
  const u=world.surfaceUniforms ||= {surfaceWetness:{value:0},surfaceAutumn:{value:0},surfaceSnow:{value:0},surfaceSummer:{value:0}};
  u.surfaceTime ||= {value:0};u.surfaceRain ||= {value:0};return u;
}
function worldPosition(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSurfaceWorld; varying vec3 vSurfaceNormal;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceWorld=(modelMatrix*vec4(position,1.)).xyz;vSurfaceNormal=normalize(mat3(modelMatrix)*normal);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vSurfaceWorld;varying vec3 vSurfaceNormal;
uniform float surfaceWetness,surfaceAutumn,surfaceSnow,surfaceSummer;
${field}
${stochastic}`);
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

function roadCoordinates(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 surfaceRoad;varying vec2 vSurfaceRoad;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceRoad=surfaceRoad;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSurfaceRoad;');
}

export function configureGround(world,material){
  material.defines={...material.defines,PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};
  const far=material===world.farMaterial;
  material.onBeforeCompile=shader=>{
    const cemetery=world.authored?.().plan?.('sad_hill');
    const snowRegion=COUNTY_LANDFORMS.regions.find(r=>r.id==='black-fell-foothills');
    shader.uniforms.scouredSnowRegion={value:new THREE.Vector4(snowRegion.x,snowRegion.z,snowRegion.rx,snowRegion.rz)};
    shader.uniforms.scouredSnowFrame={value:new THREE.Vector2(Math.cos(snowRegion.angle),Math.sin(snowRegion.angle))};
    shader.uniforms.cemeteryCenter={value:new THREE.Vector2(cemetery?.x??1e8,cemetery?.z??1e8)};
    Object.assign(shader.uniforms,uniforms(world),{ecologySeed:ecologyUniform(world),uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange},uGroundGrass:{value:world.grassTexture},uGroundRock:{value:world.rockTexture},uGroundSoil:{value:world.botanicalSoilTexture||world.forestTexture},uGroundGravel:{value:world.gravelTexture},uNearChunks:{value:world.nearCoverage},uNearOrigin:{value:world.nearCoverageOrigin},uCoverageSize:{value:world.gridSize||11}});
    worldPosition(shader);
    roadCoordinates(shader);
    shader.uniforms.rockWeathering={value:world.rockWeatheringTexture};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+rockWeatheringGLSL);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float treeCover;attribute float fieldMask;attribute float aridity;varying float vTreeCover;varying float vFieldMask;varying float vAridity;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTreeCover=treeCover;vFieldMask=fieldMask;vAridity=aridity;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D uGroundGrass,uGroundRock,uGroundSoil,uGroundGravel,uRoadCenters,uNearChunks;
uniform vec2 uRoadRange,uNearOrigin,cemeteryCenter;uniform float uCoverageSize;varying float vTreeCover;varying float vFieldMask;varying float vAridity;
uniform vec4 scouredSnowRegion;uniform vec2 scouredSnowFrame;
${ecologyGLSL}`)
      .replace('#include <map_fragment>',`
${far?'vec2 cover=(floor((vSurfaceWorld.xz+32.)/64.)-uNearOrigin+.5)/uCoverageSize;if(all(greaterThanEqual(cover,vec2(0.)))&&all(lessThan(cover,vec2(1.)))&&texture2D(uNearChunks,cover).r>.5)discard;':''}
vec2 p=vSurfaceWorld.xz, rotated=mat2(.764,-.645,.645,.764)*p;
float broad=surfaceNoise(p*.027),fine=surfaceNoise(p*.61);
vec3 grass=terrainSample(uGroundGrass,p*.38);
grass*=mix(vec3(.82,.96,.72),vec3(1.04,1.08,.87),smoothstep(.24,.76,broad));
vec3 meadow=ecologyWeights(p);
grass=mix(grass,grass*vec3(1.22,1.02,.70),meadow.x*.56);
grass=mix(grass,grass*vec3(.88,.81,.88),meadow.y*.42);
grass=mix(grass,grass*vec3(.82,.95,.77),meadow.z*.36);
grass=mix(grass,grass*vec3(1.14,.96,.72),surfaceSummer*.15+surfaceAutumn*.55);
vec3 soil=terrainSample(uGroundSoil,p*.5);
vec3 grit=terrainSample(uGroundGravel,p*.64)*vec3(.79,.83,.77);
grit=mix(grit,vec3(dot(grit,vec3(.2126,.7152,.0722)))*vec3(.94,.99,1.03),.72);
${world.county?'float dist=vSurfaceRoad.x;float regionalMountain=vSurfaceRoad.y;':`float rs=clamp((p.y-uRoadRange.x)/uRoadRange.y,0.,512.),ri=floor(rs);
vec4 region=mix(texture2D(uRoadCenters,vec2((ri+.5)/513.,.5)),texture2D(uRoadCenters,vec2((min(ri+1.,512.)+.5)/513.,.5)),fract(rs));
float dist=abs(p.x-region.r)-(region.a-8.1);float regionalMountain=region.g;`}
float ragged=surfaceNoise(p*2.1)*.13+surfaceNoise(p*.31)*.28;
float shoulderNoise=surfaceNoise(p*.83+17.);
float gravelBand=1.-smoothstep(8.00+ragged,8.70+ragged+shoulderNoise*.35,dist);
float earthBand=(1.-smoothstep(8.6+ragged,9.9+ragged+shoulderNoise*.5,dist))*(.5+shoulderNoise*.45);
float undergrowth=smoothstep(.08,.42,vTreeCover)*smoothstep(8.55,12.05,dist)*(.58+surfaceAutumn*.16);
// Old cultivation survives only as broken furrows beneath recolonising plants.
float furrows=.96+.04*sin(p.x*1.15+surfaceNoise(p*.08)*2.);
vec3 farmSoil=soil*vec3(.86,.81,.72)*furrows;
vec2 soilWarp=vec2(surfaceNoise(p*.031),surfaceNoise(p*.027+31.))*18.;
float exposedEarth=smoothstep(.50,.74,surfaceNoise((p+soilWarp)*.12)*.6+surfaceNoise(p*.49)*.4);
float patchSoil=max((1.-smoothstep(.08,.32,meadowPatch(p)))*.24,exposedEarth*.20)*smoothstep(8.55,10.,dist);
vec3 ground=mix(grass,soil,max(patchSoil,max(earthBand,undergrowth)));ground=mix(ground,farmSoil,max(0.,vFieldMask)*(.10+exposedEarth*.32));ground=mix(ground,grit,gravelBand);
// Project cliff stone along the dominant side of steep surfaces. A second
// top-down sample keeps gradual shoulders seamless and limits texture cost.
vec3 terrainNormal=abs(normalize(vSurfaceNormal));float slope=1.-terrainNormal.y;
vec2 cliffUV=terrainNormal.x>terrainNormal.z?vec2(vSurfaceWorld.z,vSurfaceWorld.y):vec2(vSurfaceWorld.x,vSurfaceWorld.y);
// World-anchored, non-periodic offsets and rotated scales break the stone
// tile grid. Implicit texture derivatives retain mip filtering across the smooth warp.
vec2 stoneWarp=vec2(surfaceNoise(p*.019),surfaceNoise(p*.023+vec2(31.,17.)))*5.;
vec2 stoneUV=p*.24+stoneWarp,faceUV=cliffUV*.24+stoneWarp;
vec3 rockTop=terrainSample(uGroundRock,stoneUV),rockFace=terrainSample(uGroundRock,faceUV);
rockTop*=.87+.19*surfaceNoise(p*.011);rockFace*=.87+.19*surfaceNoise(vec2(cliffUV.x*.013,cliffUV.y*.021));
vec3 rock=mix(rockTop,rockFace,smoothstep(.08,.38,slope));
float stoneLuma=dot(rock,vec3(.2126,.7152,.0722));rock=mix(rock,vec3(stoneLuma),.48)*vec3(.84,.88,.94);
vec3 mappedRockNormal;float mappedRockHeight,mappedRockRoughness;
weatheredRock(vSurfaceWorld,vSurfaceNormal,mappedRockNormal,mappedRockHeight,mappedRockRoughness);
rock*=.70+mappedRockHeight*.58;
float moss=smoothstep(.48,.72,surfaceNoise(p*.065+vSurfaceWorld.y*.018))*.32;
rock=mix(rock,grass*vec3(.70,.78,.61),moss);
ground=mix(ground,rock,max(0.,-vFieldMask)*(.28+exposedEarth*.38));
float exposed=smoothstep(.10,.36,slope+surfaceNoise(p*.08)*.10);
float mountainRock=regionalMountain*smoothstep(9.,35.,dist)*(.45+surfaceNoise(p*.037)*.42);
float uplandRock=smoothstep(200.,700.,dist)*smoothstep(.035,.25,slope);
float rockCoverage=min(.98,max(uplandRock,exposed*.95+mountainRock));
ground=mix(ground,rock,rockCoverage);
vec3 badlands=mix(soil*vec3(1.05,.94,.80),rock*vec3(1.16,1.04,.87),.48+exposedEarth*.35);
ground=mix(ground,badlands,vAridity*.95);
float mottling=surfaceNoise((p+soilWarp)*.045)*.68+surfaceNoise(p*.42)*.32;
ground*=mix(.94,1.04,smoothstep(.22,.78,mottling));
float weatheredStrata=sin(vSurfaceWorld.y*.64+surfaceNoise(cliffUV*.07)*7.)*.5+.5;
ground*=1.-slope*weatheredStrata*.10;
// Local short limestone-valley turf: weathered soil between clumps rather than
// enormous photographed blades stretched over the entire grave field.
float cemeteryTurf=1.-smoothstep(150.,190.,distance(p,cemeteryCenter));
vec3 cemeterySoil=mix(soil*vec3(.88,.87,.78),grass*vec3(.65,.74,.55),.30+surfaceNoise(p*.23)*.20);
ground=mix(ground,cemeterySoil,cemeteryTurf);
// Rain darkens porous earth and forest litter; raised vegetation keeps its
// own leaf response. Avoid a luminous green substrate between the blades.
ground*=1.-surfaceWetness*(.28+patchSoil*.12+undergrowth*.10);
float snowMask=surfaceSnow*smoothstep(.32,.83,abs(vSurfaceNormal.y))*(.87+.13*fine)*smoothstep(8.25,9.65,dist);
// The named Black Fell slopes share the terrain envelope. Wind strips raised,
// windward ribs while snow collects on sheltered flatter ground. This cannot
// lower snow globally or alter a village/road simply because it is in winter.
vec2 snowDelta=p-scouredSnowRegion.xy;
vec2 snowLocal=vec2(dot(snowDelta,scouredSnowFrame),dot(snowDelta,vec2(-scouredSnowFrame.y,scouredSnowFrame.x)));
float snowRegionWeight=${world.county?'1.':'0.'}*(1.-smoothstep(.75,1.,length(snowLocal/scouredSnowRegion.zw)))*(1.-smoothstep(450.,650.,vSurfaceWorld.y))*smoothstep(2.,20.,vSurfaceWorld.y);
float snowTreatment=snowRegionWeight*smoothstep(.025,.20,slope)*smoothstep(12.,45.,dist);
float windwardSnow=smoothstep(-.12,.55,dot(normalize(vSurfaceNormal).xz,vec2(.92,.39)));
float snowScour=snowTreatment*(.30+.55*windwardSnow)*smoothstep(.25,.72,mappedRockHeight);
snowMask*=1.-snowScour;
vec3 exposedGround=diffuseColor.rgb*ground;
ground=mix(ground,vec3(.85,.88,.87)*(.96+.04*fine),snowMask);
diffuseColor.rgb*=ground;
// Snow covers the colored grass material too; otherwise its green base tint
// turns the entire winter landscape pale green instead of snow.
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.82)*(.92+.08*fine),snowMask*.82);
// On the exposed ribs use one neutral snow layer. Double mixing would cover
// the newly exposed rock again and recreate the smooth white shelf.
diffuseColor.rgb=mix(diffuseColor.rgb,mix(exposedGround,vec3(.78,.82,.82)*(.92+.08*fine),snowMask),snowTreatment);
// Fresnel reflection belongs to the PBR specular lobe, not diffuse albedo.
// Adding a grey grazing-angle wash here made the entire verge look milky.
`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float groundRelief=(surfaceNoise(vSurfaceWorld.xz*3.1)*.34+surfaceNoise(vSurfaceWorld.xz*.73)*.66)*(.018+.085*slope);
normal=terrainRelief(normal,-vViewPosition,groundRelief*(1.-snowMask*.7));
float snowRockRelief=1.-snowMask*(1.-snowTreatment*.38);
normal=normalize(mix(normal,mat3(viewMatrix)*mappedRockNormal,rockCoverage*snowRockRelief*.85));
normal=weatheredReliefNormal(normal,-vViewPosition,mappedRockHeight*1.2*rockCoverage*snowRockRelief);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(mix(.88+surfaceNoise(vSurfaceWorld.xz*.61)*.12,mappedRockRoughness,rockCoverage)-surfaceWetness*patchSoil*.16,.55,1.);`);
  };
  material.customProgramCacheKey=()=>`everwild-surface-ground-v16-${far}-${!!world.county}`;
}

export function configureRoad(world,material=world.roadMaterial){
  const maps=world.roadPBR;
  if(maps){material.map=maps.color;material.normalMap=maps.normal;material.roughnessMap=maps.surface;}
  else if(world.pavements){material.normalMap=world.pavements.asphalt.normalMap;material.roughnessMap=world.pavements.asphalt.roughnessMap;}
  // Shared scene HDR intensity is authoritative in Three r180. Per-material
  // envMapIntensity is ignored when envMap is inherited from scene.environment.
  material.normalScale.set(3.1,3.1);
  const mainRoad=material===world.roadMaterial;
  material.defines={...material.defines,SURFACE_FOG_GROUND:1};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms(world),{roadColor:{value:material.map},roadNormal:{value:material.normalMap},roadSurface:{value:material.roughnessMap},uShoulder:{value:world.gravelTexture},uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange}});worldPosition(shader);
    roadCoordinates(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      #ifdef USE_NORMALMAP
      vNormalMapUv=(modelMatrix*vec4(position,1.)).xz/3.;
      #endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D uShoulder,uRoadCenters;uniform vec2 uRoadRange;uniform float surfaceTime,surfaceRain;
      ${wetSurfaceGLSL}
      ${asphaltSamplingGLSL}`)
      .replace('#include <map_fragment>',`
vec2 p=vSurfaceWorld.xz,roadA,roadB;float roadBlend;
asphaltCoordinates(p,roadA,roadB,roadBlend);
vec2 roadDx=dFdx(p/3.),roadDy=dFdy(p/3.);
vec3 roadData=asphaltRead(roadSurface,roadA,roadB,roadBlend,roadDx,roadDy);
// Millimetre-scale offset parallax uses the admitted height channel. It fades
// before the horizon and never displaces the driving/collision mesh.
float reliefFade=1.-smoothstep(8.,28.,length(vViewPosition));
if(reliefFade>.001){
 vec3 viewWorld=normalize(cameraPosition-vSurfaceWorld);
 vec2 shift=clamp(viewWorld.xz/max(abs(viewWorld.y),.25),vec2(-3.),vec2(3.))*(roadData.r-.55)*.004*reliefFade;
 roadA-=shift;roadB-=shift;
 roadData=asphaltRead(roadSurface,roadA,roadB,roadBlend,roadDx,roadDy);
}
vec3 road=asphaltRead(roadColor,roadA,roadB,roadBlend,roadDx,roadDy);
float across=abs(vSurfaceRoad.y>0.?vSurfaceRoad.x:vMapUv.x*3.8);
float rw=vSurfaceRoad.y;
${mainRoad?'if(rw<=0.){float ri=clamp((p.y-uRoadRange.x)/uRoadRange.y,0.,512.);rw=texture2D(uRoadCenters,vec2((floor(ri)+.5)/513.,.5)).a;}':''}
float edgeAcross=rw>0.?across-rw+8.1:across;
float worn=rw>0.?max(smoothstep(7.65,8.36,edgeAcross+wetNoise(p*1.7)*.32)*(.38+wetNoise(p*3.9)*.62),smoothstep(8.03,8.34,edgeAcross+wetNoise(p*2.7)*.07)):0.;
vec3 grit=texture2D(uShoulder,p*2.7).rgb;
float gritLuma=dot(grit,vec3(.2126,.7152,.0722));
grit=mix(grit,vec3(gritLuma)*vec3(.94,.99,1.03),.84)*(1.1+wetNoise(p*.83+17.)*.12);
float irregular=wetNoise(p*1.7),age=wetNoise(p*.045);
float repair=roadRepair(p),repairEdge=4.*repair*(1.-repair);
// Dark bitumen stays dark under a bright overcast environment. Local repairs
// and exposed aggregate remain differentiated; no global exposure adjustment.
road*=mix(.55,.77,age);
road*=1.-repair*.24-repairEdge*.13;
road=mix(road,grit,worn);
float laneWidth=rw>0.?rw/(rw>6.5?2.:1.):3.7;
// Widened junction aprons and shoulders are not extra lanes. Do not repeat
// tracks periodically outside the retained physical lane footprint.
float laneCenter=(min(floor(across/laneWidth),rw>6.5?1.:0.)+.5)*laneWidth;
float tyre=exp(-pow((abs(across-laneCenter)-.80)/.30,2.))
 *step(.001,rw)*(1.-smoothstep(rw-.18,rw+.18,across));
road*=1.-tyre*.055;
float roadWater=pooledWater(p,surfaceWetness,surfaceSnow)*(1.-worn);
// Water enters low parts of the actual scanned aggregate first. Soft edges and
// continuous dampness avoid pale, opaque camouflage-like puddle decals.
roadWater*=1.-smoothstep(.67,.86,roadData.r);
// Absorption darkens wet bitumen; the water's reflection is added by the PBR
// lobes, not by lifting the diffuse colour into a grey puddle decal.
road*=1.-surfaceWetness*mix(.60,.28,worn)-roadWater*.08;
road*=mix(mix(.78,1.,smoothstep(.24,.72,roadData.r)),1.,worn);
float drift=wetNoise(p*vec2(.23,.065))*.65+wetNoise(p*vec2(.75,.28))*.35;
float brokenSurface=smoothstep(.52,.79,wetNoise(p*.61+23.)*.65+wetNoise(p*2.8+9.)*.35);
float vergeSnow=smoothstep(3.8+drift*1.1,7.75,edgeAcross)*(.68+.32*drift);
float blown=smoothstep(.60,.78,drift)*smoothstep(2.5,7.6,edgeAcross)*.42;
float slush=surfaceSnow*clamp(vergeSnow+blown,0.,.92)*(1.-clamp(tyre,0.,1.)*.76);
// Uneven dirty ice follows broken aggregate and depressions rather than
// becoming an immaculate parallel white band over the worn road.
slush*=mix(.48,1.,smoothstep(.18,.76,irregular*.55+roadData.r*.45));
vec3 dirtySlush=mix(vec3(.31,.33,.33),vec3(.72,.75,.74),smoothstep(.24,.82,drift));
road=mix(road,dirtySlush*(.78+.22*irregular),slush);
road*=1.-brokenSurface*.12*(1.-slush);
diffuseColor.rgb*=road;`)
      .replace('#include <roughnessmap_fragment>',`
float roughnessFactor=clamp(roadData.g*.98,.48,.98);
roughnessFactor=mix(roughnessFactor,.20+roadData.g*.25,surfaceWetness);
roughnessFactor=mix(roughnessFactor,roughnessFactor*.86,repair);
roughnessFactor=max(.14,mix(roughnessFactor,.14+roadData.g*.08,roadWater));
roughnessFactor=mix(roughnessFactor,.92,worn);
roughnessFactor=mix(roughnessFactor,min(.88,roughnessFactor+.21),brokenSurface*(1.-roadWater));
roughnessFactor=mix(roughnessFactor,.95,slush);`)
      .replace('#include <normal_fragment_maps>',`
#ifdef USE_NORMALMAP_TANGENTSPACE
vec3 stoneNormal=asphaltRead(roadNormal,roadA,roadB,roadBlend,roadDx,roadDy)*2.-1.;
stoneNormal.xy*=normalScale*mix(1.,.32,roadWater)*(1.-slush*.52);
normal=normalize(tbn*normalize(stoneNormal));
#endif
float rippleHeight=rainRipple(p,surfaceTime)*roadWater*surfaceRain;
// Scanned aggregate is millimetres across and correctly disappears into mips
// farther ahead. Centimetre-scale weathering gives the middle ground relief
// without enlarging the stones or adding displacement to the driving surface.
float weatheredRelief=(wetNoise(p*1.3)*.035+wetNoise(p*3.9+41.)*.016-repairEdge*.012-brokenSurface*.018)
 *(1.-roadWater*.88)*(1.-slush*.52)*(1.-smoothstep(45.,120.,length(vViewPosition)));
normal=terrainRelief(normal,-vViewPosition,weatheredRelief+rippleHeight+(wetNoise(p*18.)-.5)*.009*worn*(1.-smoothstep(10.,35.,length(vViewPosition))));`)
      .replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
// The wet film follows the stones instead of varnishing a smooth road plane.
clearcoatNormal=normalize(mix(normal,nonPerturbedNormal,roadWater*.28));
#endif`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat=surfaceWetness*mix(.20,.56,roadWater)*(1.-surfaceSnow)*(1.-worn*.8);
material.clearcoatRoughness=clamp(mix(.12+roadData.g*.10,.10+roadData.g*.06,roadWater),.10,.50);
#endif`);
  };
  material.customProgramCacheKey=()=> `everwild-scanned-asphalt-v6:${mainRoad}`;
}

export function configureAuxiliarySurfaces(world){
  world.paintMaterial.defines={...world.paintMaterial.defines,SURFACE_FOG_GROUND:1};
  world.vergeMaterial.map=world.gravelTexture;world.vergeMaterial.normalMap=world.botanicalSoilNormal||null;world.vergeMaterial.normalScale.set(.6,.6);world.vergeMaterial.color.copy(world.terrainMaterial.color);
  world.vergeMaterial.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms(world),{uVergeGrass:{value:world.grassTexture},uVergeSoil:{value:world.botanicalSoilTexture||world.forestTexture},uRoadCenters:{value:world.roadLookup},uRoadRange:{value:world.roadRange}});worldPosition(shader);
    roadCoordinates(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_NORMALMAP
vNormalMapUv=(modelMatrix*vec4(position,1.)).xz*.5;
#endif`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uVergeGrass,uVergeSoil,uRoadCenters;uniform vec2 uRoadRange;')
      .replace('#include <map_fragment>',`
vec2 p=vSurfaceWorld.xz,rotated=mat2(.764,-.645,.645,.764)*p;
float edge=vSurfaceRoad.y>0.?abs(vSurfaceRoad.x)-vSurfaceRoad.y+8.1:10.;
vec3 grit=terrainSample(map,p*.64)*vec3(.79,.83,.77);
grit=mix(grit,vec3(dot(grit,vec3(.2126,.7152,.0722)))*vec3(.94,.99,1.03),.72);
vec3 soil=terrainSample(uVergeSoil,p*.5);
vec3 grass=terrainSample(uVergeGrass,p*.38);
grass*=mix(vec3(.82,.96,.72),vec3(1.04,1.08,.87),smoothstep(.24,.76,surfaceNoise(p*.027)));
grass=mix(grass,grass*vec3(1.14,.96,.72),surfaceSummer*.15+surfaceAutumn*.55);
float ragged=surfaceNoise(p*2.1)*.13+surfaceNoise(p*.31)*.28;
float shoulderNoise=surfaceNoise(p*.83+17.);
float gritBand=1.-smoothstep(8.00+ragged,8.70+ragged+shoulderNoise*.35,edge),earthBand=(1.-smoothstep(8.6+ragged,9.9+ragged+shoulderNoise*.5,edge))*(.5+shoulderNoise*.45);
vec3 ground=mix(mix(grass,soil,earthBand),grit,gritBand);ground*=1.-surfaceWetness*.28;
ground=mix(ground,vec3(.84,.87,.86),surfaceSnow*smoothstep(8.25,9.65,edge)*.92);
diffuseColor.rgb*=ground;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float shoulderFootprint=max(length(dFdx(p)),length(dFdy(p)));
float shoulderRelief=(surfaceNoise(p*14.)-.5)*.009*(1.-smoothstep(.03,.16,shoulderFootprint))+(surfaceNoise(p*3.1)-.5)*.024;
normal=terrainRelief(normal,-vViewPosition,shoulderRelief);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(.92-surfaceWetness*earthBand*.22+(shoulderNoise-.5)*.12,.62,1.);`);
  };
  world.vergeMaterial.customProgramCacheKey=()=> 'everwild-earth-verge-v5';
  // Road paint loses tiny chips rather than remaining an immaculate solid stripe.
  world.paintMaterial.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms(world));worldPosition(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 stripeSpan;varying vec2 vStripeSpan;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStripeSpan=stripeSpan;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vStripeSpan;\n'+wetSurfaceGLSL);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float paintFootprint=max(length(dFdx(vSurfaceWorld.xz)),length(dFdy(vSurfaceWorld.xz)));
float paintAA=1.-smoothstep(.02,.12,paintFootprint);
float wear=surfaceNoise(vSurfaceWorld.xz*38.);
float paintPatch=surfaceNoise(vSurfaceWorld.xz*vec2(1.2,.7)+27.),paintChips=surfaceNoise(vSurfaceWorld.xz*vec2(17.,6.));
float paintEdge=min(vStripeSpan.x,vStripeSpan.y-vStripeSpan.x);
float paintMissing=smoothstep(.50,.76,paintChips)*smoothstep(.38,.68,paintPatch);
float paintFray=(.004+paintPatch*.018+paintChips*.008)*(1.-smoothstep(.02,.14,paintFootprint));
if(paintAA>.3&&((paintMissing>.35&&wear>.34)||(vStripeSpan.y>0.&&paintEdge<paintFray)))discard;
float paintWater=pooledWater(vSurfaceWorld.xz,surfaceWetness,surfaceSnow);
diffuseColor.rgb*=(.63+.28*paintPatch)*(.84+.16*wear)*(1.-paintMissing*.18);
diffuseColor.rgb*=1.-surfaceWetness*.08-paintWater*.12;`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(.82,.16,paintWater)*(1.-surfaceSnow)+surfaceSnow*.95;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
normal=terrainRelief(normal,-vViewPosition,(wear*.0018+paintChips*.0012)*paintAA*(1.-paintWater));`);
  };
  world.paintMaterial.customProgramCacheKey=()=> 'everwild-worn-road-paint-v3';
}

export function updateSurfaceWeather(world,state){
  const u=uniforms(world),phase=(state.seasonPhase??((state.elapsed||0)/(1800*7)))%4;
  const weight=center=>{const d=Math.min(Math.abs(phase-center),4-Math.abs(phase-center));return 1-THREE.MathUtils.smoothstep(d,.25,1.0);};
  u.surfaceWetness.value=state.wetness||0;u.surfaceAutumn.value=state.gloomy?0:weight(2.5);u.surfaceSnow.value=(state.snowBlend??weight(3.5))*.92;u.surfaceSummer.value=state.gloomy?0:weight(1.5);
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
