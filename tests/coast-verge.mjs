// Offline survey of the actual rendered planting matrices. Road polygons
// provide an independent distance oracle, not the planting exclusion query.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createTurnouts} from '../src/narrative/turnouts.js';
import {receivingCell} from '../src/authored-road-surfaces.js';
import {roadPolygon} from '../src/road-paving.js';
import {buildGrassCover} from '../src/grass-cover.js';
import {finishBuild} from '../src/cooperative.js';
import {shapeEZGrass} from '../src/ez-grass.js';
import {createMeadowGrassGeometry} from '../src/meadow-grass.js';
import {createFernGeometry} from '../src/fern-geometry.js';
import {planUndergrowth} from '../src/overgrowth.js';
import {nativePlantVariant,nativePlantFootprint,nativePlantMatrix} from '../src/native-plant-footprint.js';
import {buildCountyPavementGrowthClearance} from '../src/pavement-growth-clearance.js';
import {grassSource} from './ez-grass-source.mjs';
const wide=process.argv.includes('--corridor'),free=process.argv.includes('--free');
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
 county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,
 matrix:new T.Matrix4(),treeCache:new Map(),buildingCache:new Map(),
 grass:{geometry:shapeEZGrass(grassSource()),material:new T.MeshBasicMaterial()}
});
const {sites}=createTurnouts(world,!free);
const tiles=new Set(),p=county.points;
function mark(id,i,margin=0){
 const r=county.roads.get(id),a=(r.start+i)*8;
 for(const side of [-1,0,1]){
  const x=p[a]-p[a+5]*margin*side,z=p[a+2]+p[a+4]*margin*side;
  tiles.add(Math.round(x/64)+','+Math.round(z/64));
 }
}
const coast=part=>'greywater-coast/part-'+part;
const list=['coast-feeder-88',...['87-1','87-2','88-1','88-2','89-1','89-2'].map(coast)];
if(process.argv.includes('--approaches')){
 for(const id of county.roads.keys()){
  const part=/^greywater-coast\/part-(\d+)-/.exec(id);
  if(part&&Number(part[1])>=77&&Number(part[1])<=99&&!list.includes(id))list.push(id);
 }
}
if(process.argv.includes('--tile')){
 for(const key of process.argv.slice(process.argv.indexOf('--tile')+1))tiles.add(key);
}else if(process.argv.includes('--county')){
 // Evenly spaced samples within each class include small road families
 // that would be underrepresented by sampling the longest roads alone.
 const groups=new Map();
 for(const [id,r] of county.roads){
  const kind=r.kind+(r.urban?'-urban':'');
  if(!groups.has(kind))groups.set(kind,[]);
  groups.get(kind).push(id);
 }
 for(const ids of groups.values()){
  const count=Math.min(ids.length,32);
  for(let j=0;j<count;j++){
   const id=ids[Math.floor((j+.5)*ids.length/count)],road=county.roads.get(id);
   mark(id,Math.floor((road.count-1)*((j*17+5)%31)/31));
  }
 }
}else if(wide){
 for(const id of list){
  const r=county.roads.get(id);
  for(let i=0;i<(id===list[0]?777:r.count);i++)mark(id,i,r.width/2+5);
 }
 for(const s of sites.values())mark(s.road,s.index,10);
 // Additional bridge, ramp, city, rural and junction samples across the atlas.
 for(const [id,r] of county.roads)if(r.count>4&&r.start%1853===0)mark(id,2);
}else{
 for(const [id,i] of [[list[0],776],[list[0],33],[list[0],2],[coast('87-1'),17],[coast('88-2'),1],
   [coast('88-2'),36],[coast('89-1'),2],[coast('89-1'),35],[coast('89-2'),8]])mark(id,i);
}
// Include the failing corner, apron, slope and flyover in the regular suite.
// --baseline keeps the original nine-tile comparison reproducible on ec82d84.
if(process.argv.length===2){
 for(const key of ['-188,-355','-470,-174','243,-33','145,-858','-319,-69'])tiles.add(key);
}
function gap(poly,x,z){
 let d=Infinity,inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i],u=b[0]-a[0],v=b[2]-a[2];
  if((a[2]>z)!==(b[2]>z)&&x<(z-a[2])*u/v+a[0])inside=!inside;
  const s=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[2])*v)/(u*u+v*v||1)));
  d=Math.min(d,(x-a[0]-s*u)**2+(z-a[2]-s*v)**2);
 }
 return inside?-Math.sqrt(d):Math.sqrt(d);
}
const report={mode:free?'free':'story',tiles:tiles.size,plants:0,near:0,roots:0,still:0,swept:0,worst:0};
const {position:verts}=world.grass.geometry.attributes;
const mat=new T.Matrix4(),pt=new T.Vector3(),scale=new T.Vector3(),rot=new T.Quaternion(),tip=new T.Vector3();
const roads=new Set(),examples=[],misses={};
const accents=process.argv.includes('--tall')||process.argv.length===2,models=new Map();
const {fitNativeVerge}=accents?await import('../src/native-plant-footprint.js'):{};
if(accents){
 Object.assign(report,{accents:0,risks:0,fitted:0,afterFit:0});
 for(let variant=0;variant<3;variant++){
  const grass=createMeadowGrassGeometry({seed:variant*71,bladeCount:24,rootSpread:.42});
  for(const kind of ['grass','fern']){
   const forms=kind==='grass'?[grass,world.grass.geometry]:[true,false].map(high=>createFernGeometry(73+variant*19,high));
   models.set(kind+variant,{kind,stages:forms.map(geometry=>({parts:[{geometry}]}))});
  }
 }
}
for(const tile of tiles){
 const [cx,cz]=tile.split(',').map(Number),ox=cx*64,oz=cz*64;
 const polygons=[];
 for(const raw of county.cellsNear(ox,oz,61)){
  const c=receivingCell(world,raw);
  for(const poly of c.pavement??[roadPolygon(c)]){
   // Ordinary owned polygons have winding order. A turnout's base
   // and apron are four-point strips in the renderer.
   const face=c.turnout&&poly.length===4&&(poly===c.points||poly===c.turnout.apron)
     ?roadPolygon({points:poly}):poly;
   const xs=poly.map(v=>v[0]),zs=poly.map(v=>v[2]);
   polygons.push({id:c.edge,poly:face,l:Math.min(...xs)-8,r:Math.max(...xs)+8,n:Math.min(...zs)-8,s:Math.max(...zs)+8,
    elevated:c.structure==='deck',top:Math.max(...poly.map(v=>v[1])),y:Math.min(...poly.map(v=>v[1]))});
  }
 }
 const g=world.terrainGeometry(ox,oz,64,16),batch=finishBuild(buildGrassCover(world,g,cx,cz));
 if(accents){
  const pavement=finishBuild(buildCountyPavementGrowthClearance(world,ox,oz));
  const plants=finishBuild(planUndergrowth(world,ox,oz,world.treesAt(cx,cz),batch?.userData.badlandsEcology));
  for(const plant of plants){
   const {x,z}=plant,{kind,variant}=nativePlantVariant(plant,ox,oz,world.seed);
   if(kind==='shrub')continue;
   const model=models.get(kind+variant),normal=world.groundNormalAt(x,z);
   if(normal.y<.68)continue;
   const matrix=nativePlantMatrix(plant,kind,normal,world.groundHeightAt(x,z)),y=matrix.elements[13];
   const {radius}=nativePlantFootprint(model,plant,normal);
   let d=Infinity;
   for(const cell of polygons){
    if(x<cell.l||x>cell.r||z<cell.n||z>cell.s||cell.elevated&&(y+6<cell.y||y>cell.top+2))continue;
    d=Math.min(d,gap(cell.poly,x,z));
   }
   report.accents++;
   if(d<radius)report.risks++;
   const scale=matrix.getMaxScaleOnAxis();
   if(!fitNativeVerge(model,plant,normal,matrix,pavement))continue;
   const ratio=matrix.getMaxScaleOnAxis()/scale;
   if(ratio<1)report.fitted++;
   if((radius-.12)*ratio+.12>d+.002)report.afterFit++;
  }
 }
 g.dispose();
 for(const mesh of batch?.children||[]){
  report.plants+=mesh.count;
  for(let k=0;k<mesh.count;k++){
   mesh.getMatrixAt(k,mat);
   const x=ox+mat.elements[12],z=oz+mat.elements[14],y=mat.elements[13];
   let d=Infinity,nearest;
   for(const cell of polygons){
    if(x<cell.l||x>cell.r||z<cell.n||z>cell.s||cell.elevated&&(y+6<cell.y||y>cell.top+2))continue;
    const distance=gap(cell.poly,x,z);
    if(distance<d){d=distance;nearest=cell;}
   }
   if(d>=8)continue;
   report.near++;roads.add(nearest.id);
   mat.decompose(pt,rot,scale);
   // Independent still-pose test of the six asset ribbons, followed by
   // the more conservative envelope of the near mesh, wind and LOD.
   if(d<0)report.roots++;
   const extent=.82*Math.max(scale.x,scale.z)+.73*scale.y+1.40*Math.hypot(mat.elements[4],mat.elements[6]);
   if(extent<=d+.002)continue;
   report.swept++;
   if(process.argv.includes('--diagnose')&&report.swept<=12)console.error({tile,id:nearest.id,x,z,y,roadY:nearest.y,deck:nearest.elevated,extent,d,road:world.roadClearance(x,z),tall:world.roadClearance(x,z,4)});
   misses[nearest.id]=(misses[nearest.id]||0)+1;
   let intrusion=0;
   for(let j=0;j<verts.count;j++){
    tip.fromBufferAttribute(verts,j).applyMatrix4(mat);
    intrusion=Math.max(intrusion,-gap(nearest.poly,ox+tip.x,oz+tip.z));
   }
   if(intrusion>.002)report.still++;
   if(extent-d>report.worst){
    report.worst=extent-d;
    report.example={tile,id:nearest.id,x,z,gap:d,extent};
   }
   if(examples.length<5&&intrusion>.002)examples.push({road:nearest.id,x,z,intrusion});
  }
  world.recycleGrass(mesh);
 }
}
console.log(JSON.stringify({...report,roads:roads.size,misses,examples}));
assert(report.near>100);
if(!process.argv.includes('--diagnose')){
 assert.equal(report.roots,0);
 assert.equal(report.swept,0);
 if(accents){assert(report.accents>0);assert.equal(report.afterFit,0);}
}
