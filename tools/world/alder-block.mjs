// Export a bounded view of the same survey the full county uses.
import {readAtlas} from './read-atlas.mjs';
import {avenuePose} from '../../src/crosstown.js';
import {crosstownStreet} from '../../src/crosstown-street.js';
import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const county=readAtlas(),start=avenuePose(county),plan=crosstownStreet(county);
const near=(p,margin=0)=>p.x>start.x-225-margin&&p.x<start.x+910+margin&&Math.abs(p.z-start.z)<134+margin;
const rows=[];
for(let x=-134;x<=-114;x++)for(let z=-337;z<=-331;z++){
 for(const p of plan.at(x*64,z*64))if(near(p)){
  const row={...p};
  if(p.road){const {width,length,junction,junctionFlat,connections,kind,surface}=p.road;
    row.road={width,length,junction,junctionFlat,connections:connections?.map(({s})=>({s})),kind,surface};}
  rows.push(row);
 }
}
const lots=county.districts.within(start.x+340,start.z,660).filter(l=>near(l,25)).map(l=>{
 const {x,y,z,width,height,depth,index,floors,angle,crosstown,id,side}=l;
 return {x,y,z,width,height,depth,index,floors,angle,crosstown,id,side};
});
const cells=county.cellsNear(start.x+340,start.z,660).filter(c=>near(c.center,20)&&c.structure==='ground').map(c=>{
 const {pavement,points,width,centers,crosstown,centerMarking}=c;
 return {p:pavement||[points],w:width,c:centers,m:centerMarking,t:crosstown};
});
console.log(start,cells.length,JSON.stringify(cells[0]).slice(-300),lots.length,rows.length);
const json=JSON.stringify({start,seed:county.manifest.seedNumber,rows,lots,cells,solids:plan.solids.filter(p=>near(p))},(_,v)=>typeof v==='number'?Math.round(v*10000)/10000:v);
writeFileSync(new URL('../../assets/alder-block.gz',import.meta.url),gzipSync(json,{level:9}));
