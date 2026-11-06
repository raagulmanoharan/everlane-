import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const address=p=>Object.fromEntries(['x','y','z','angle'].map(k=>[k,p[k]]));
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const layoutKeys=new Set(['x','y','z','angle','c','s','side','roadX','roadY','routeZ','entryZ','approachRun','approachLength','journey','receivingRoad']);
const model=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!layoutKeys.has(k)));

export function validateDiscoveryMigration(baseline,sites,migration,receipt){
 assert.equal(migration.version,1);
 assert.equal(migration.baselineSitesHash,hash(baseline),'migration must name the exact previous sites');
 assert.deepEqual(sites.map(p=>p.id),baseline.map(p=>p.id),'save IDs and registry order must remain intact');
 assert.deepEqual(migration.sites,receipt.sites,'atlas must match explicit migration input');
 assert.equal(receipt.baselineSitesHash,migration.baselineSitesHash);
 assert.equal(new Set(migration.sites.map(p=>p.id)).size,baseline.length);
 for(const old of baseline){
  const p=sites.find(p=>p.id===old.id),change=migration.sites.find(p=>p.id===old.id);
  assert(change,'missing migration entry '+old.id);
  assert.deepEqual(change.before,address(old));assert.deepEqual(change.after,address(p));
  assert.deepEqual(model(p),model(old),'existing models, foundations and arrival definitions must be preserved: '+p.id);
  if(change.retained){assert.deepEqual(p,old);continue;}
  const r=p.receivingRoad;
  assert(r&&r.id===change.receivingRoad&&r.points.length>=2);
  for(let i=0;i<r.points.length;i++){
   const q=r.points[i];assert([q.x,q.y,q.z,q.s].every(Number.isFinite));
   if(i)assert(q.z>r.points[i-1].z,'receiving section must be unambiguous');
  }
  assert(p.journey.maxGrade<=.084);
  for(const j of p.journey.junctions)assert(j.z>r.points[0].z+140&&j.z<r.points.at(-1).z-140,'junction needs receiving-road runout');
 }
}
