import fs from 'node:fs';
import {readAtlas} from './read-atlas.mjs';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {countyRoadSurfaceAt} from '../../src/county-road-profile.js';
import {polygonArea} from '../../src/road-paving.js';
import {receivingCell} from '../../src/authored-road-surfaces.js';
import {roadSurfaceCandidates} from '../../src/destination-road-network.js';
import {siteReceivingRoad} from '../../src/site-receiving-road.js';

const county=readAtlas(), p=county.points, manifest=county.manifest;
const world=Object.assign(Object.create(World.prototype),{county,size:64,seed:manifest.seedNumber,route:createCountyRoute(county)});
world.authored().all();
const report={atlas:manifest.sha256,roads:manifest.roads.length,junctions:manifest.junctions.length,
  narrowedJunctions:county.splitJunctions.size,woodlandKm:county.roadWoods.metres/1000,
  segments:0,deckRuns:0,deckSegments:0,km:{},worstGrade:0,overTerrain:0,splitSamples:0,
  uncovered:0,coarseSamples:0,coarseObstructed:0,invalid:0,trackPanels:0,accessOpenings:0,unprotected:0,examples:[]};
function connectsToSite(cell,side){
  const a=cell.points[side],b=cell.points[side+2];
  for(const plan of world.authored().near(cell.center.z,80)){
    if(plan.receivingRoad?.id!==cell.edge)continue;
    const road=siteReceivingRoad(world,plan);
    for(const t of [0,.25,.5,.75,1]){
      const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
      if(plan.journey.junctions.some(j=>(x-road.roadCenter(z))*j.side>0&&Math.abs(road.receivingSample(j.z).s-road.receivingSample(z).s)<30))return true;
      if(roadSurfaceCandidates(plan,x,z,{worldSpace:true}).some(q=>q.distance<q.width/2+1.5))return true;
    }
  }
  return false;
}
function fail(kind,id,segment,details){
  report[kind]++;
  if(report.examples.length<24)report.examples.push({kind,id,segment,details});
}
// Check ownership in the union of emitted faces. A clipped cell can be empty
// because a neighbouring through road already supplies that bit of pavement.
function triangle(x,z,a,b,c){
  const side=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0]);
  const l=side(a,b),m=side(b,c),n=side(c,a);
  return Math.min(l,m,n)>=-1e-5||Math.max(l,m,n)<=1e-5;
}
let lastKey='',faces=[];
function present(x,z,y){
  const u=Math.round(x/64),v=Math.round(z/64),key=u+','+v;
  if(key!==lastKey){
    lastKey=key;faces=[];
    for(const c of county.cellsNear(u*64,v*64,58,false,{profiled:false})){
      for(const f of c.pavement||[c.points]){
        if(Math.abs(polygonArea(f.length===4?[f[0],f[1],f[3],f[2]]:f))<1e-7)continue;
        faces.push(f);
      }
    }
  }
  for(const f of faces)if(Math.abs(f[0][1]-y)<1.6&&
    (triangle(x,z,f[0],f[1],f[2])||f.length===4&&triangle(x,z,f[1],f[2],f[3])))return true;
  return world.highwayActive(z)&&Math.abs(x-world.roadCenter(z))<=world.roadHalfWidth(z)&&Math.abs(y-world.roadHeight(z))<1;
}
// Interpolate the actual two triangles of each 16 m distant terrain quad.
// Only non-elevated, non-junction rural alignments use this coverage check.
const heights=new Map();
function vertex(x,z){
  const key=x*200000+z;
  if(!heights.has(key))heights.set(key,world.heightAt(x,z,false,true)-.04);
  return heights.get(key);
}
function coarseHeight(x,z){
  const x0=Math.floor(x/16)*16,z0=Math.floor(z/16)*16,u=(x-x0)/16,v=(z-z0)/16;
  const b=vertex(x0+16,z0),c=vertex(x0,z0+16);
  return u+v<1 ? vertex(x0,z0)*(1-u-v)+b*u+c*v
    : vertex(x0+16,z0+16)*(u+v-1)+b*(1-v)+c*(1-u);
}
for(const r of manifest.roads){
  report.km[r.surface]=(report.km[r.surface]||0)+r.length/1000;
  const track=!r.urban&&!r.junction&&['track','detour'].includes(r.kind)&&r.surface!=='asphalt';
  let previousDeck=false;
  for(let k=0;k<r.count-1;k++){
    const a=(r.start+k)*8,b=a+8,flags=p[a+6],x=(p[a]+p[b])*.5,y=(p[a+1]+p[b+1])*.5+.055,z=(p[a+2]+p[b+2])*.5;
    const ds=p[b+3]-p[a+3],grade=Math.abs(p[b+1]-p[a+1])/ds;
    if(!Number.isFinite(x+y+z+grade)||ds<=0||!county.inside(x,z))fail('invalid',r.id,k,ds);
    report.worstGrade=Math.max(report.worstGrade,grade);
    // Same grade envelope as tests/county-atlas.mjs, including the measured pass.
    if(grade>=(r.id===manifest.riverOfHills?.roadId ? .102 : .086))fail('invalid',r.id,k,grade);
    report.segments++;
    if(flags&4){report.deckSegments++;if(!previousDeck)report.deckRuns++;}
    previousDeck=!!(flags&4);
    if(!r.urban&&!r.junction&&!previousDeck){
      report.coarseSamples++;
      const excess=coarseHeight(x,z)-y;
      if(excess>0)fail('coarseObstructed',r.id,k,excess);
    }
    const terrain=world.groundHeightAt(x,z);
    if(terrain>y){
      const c=county.roadCell(r.id,k),excess=terrain-countyRoadSurfaceAt(c,x,z);
      if(excess>.001)fail('overTerrain',r.id,k,excess);
    }
    if(track&&!previousDeck){
      const c=receivingCell(world,county.roadCell(r.id,k));
      for(const side of [0,1]){
        if(c.rails[side])report.trackPanels++;
        else if(c.edgePaint[side]){
          if(connectsToSite(c,side))report.accessOpenings++;
          else fail('unprotected',r.id,k,side);
        }
      }
    }
    if((flags&32)&&county.splitJunctions.has(r.junction)||r.connections.some(({node})=>county.splitJunctions.has(node))){
      for(const t of [.2,.5,.8]){
        for(const u of [-.32,0,.32]){
          const coord=(k,n)=>(1-t)*(p[a+k]+p[a+n]*r.width*u)+t*(p[b+k]+p[b+n]*r.width*u);
          const px=coord(0,5),pz=(1-t)*(p[a+2]-p[a+4]*r.width*u)+t*(p[b+2]-p[b+4]*r.width*u);
          report.splitSamples++;
          if(!present(px,pz,y))fail('uncovered',r.id,k,[px,pz]);
        }
      }
    }
  }
}
fs.mkdirSync('artifacts/regression',{recursive:true});
fs.writeFileSync('artifacts/regression/road-continuity.json',JSON.stringify(report,null,2));
console.log({...report,examples:report.examples.slice(0,3)});
if(report.invalid||report.coarseObstructed||report.overTerrain||report.uncovered||report.unprotected)process.exitCode=1;
