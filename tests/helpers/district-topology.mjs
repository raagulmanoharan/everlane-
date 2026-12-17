import assert from 'node:assert/strict';

// Both historic baselines predate the split at Pump Street. Verify the
// exact replacement paths while protecting all other nodes and parcels.
const pump='mere-city:block:13:8';
export const pumpLinks=m=>m.crosstown?[0,1,2].map(i=>pump+'/through-'+i):[];

export function assertDistrictTopology(m,old){
  const added=pumpLinks(m);
  const nodeIds=m.crosstown?[pump+'-east',pump+'/link-west',pump+'-east/link-east']:[];
  assert.deepEqual(m.nodes.map(n=>n.id),[...old.nodes.map(n=>n.id),...nodeIds]);
  const outside=n=>!m.crosstown||!/^mere-city:block:1[0-3]:8(?:$|\/arm-[0-3]$)/.test(n.id)&&!nodeIds.includes(n.id);
  assert.deepEqual(m.nodes.filter(outside),old.nodes.filter(outside),'all other junctions preserved');
  const retained=new Set(m.districtLots.map(l=>l.id));
  const preserved=old.districtLots.filter(l=>retained.has(l.id));
  assert.equal(old.districtLots.length-preserved.length,m.peninsula?.vacant||0);
  assert.deepEqual(m.districtLots.map(l=>l.id),preserved.map(l=>l.id),'all remaining addresses are stable');
  for(const [i,lot] of m.districtLots.entries())if(!m.crosstown||!lot.crosstown)assert.deepEqual(lot,preserved[i]);
  const newFrom=new Map(m.crosstown?[
   ['mere-city:east:8/part-13-1',nodeIds[0]],['mere-city:north:13/part-8-1',nodeIds[0]],
   [pump+'/turn-0-3',nodeIds[2]],[pump+'/turn-1-2',nodeIds[1]],
  ]:[]);
  const topology=old.graph.map(({length,...edge})=>newFrom.has(edge.road)?{...edge,from:newFrom.get(edge.road)}:edge);
  const chain=[pump,nodeIds[1],nodeIds[2],nodeIds[0]];
  for(const [i,road] of added.entries())topology.push({id:road+':1',road,from:chain[i],to:chain[i+1]});
  for(const {id} of m.peninsula?.links||[]){
    const road=m.roads.find(r=>r.id===id);
    topology.push({id:id+':1',road:id,from:road.connections[0].node,to:road.connections.at(-1).node});
  }
  assert.deepEqual(m.graph.map(({length,...edge})=>edge),topology,'only the surveyed junctions change');
}
