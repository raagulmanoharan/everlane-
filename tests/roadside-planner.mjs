import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MeshStandardNodeMaterial} from '../src/render/materials.js';
import { createRoadsidePlanner, getBarrierCells, createBarriers } from '../src/roadside.js';

const regionAt=z=>({weights:z<-2400?{countryside:0,village:0,mountain:1}:z<-900?{countryside:0,village:1,mountain:0}:{countryside:1,village:0,mountain:0}});
const roadCenter=z=>Math.sin(z/280)*6;
const heightAt=(x,z)=>z<-2400?20-Math.max(0,x-roadCenter(z)-8)*.45:20;
const accessAt=(side,z)=>side===-1&&Math.abs(z+1260)<6;
const options={regionAt,roadCenter,heightAt,roadHeight:()=>20,accessAt};
const planner=createRoadsidePlanner('evergreen',options);
const restricted=createRoadsidePlanner('evergreen',{...options,contained:true});
for(let z=96;z<224;z+=2)for(const side of [-1,1]){
  assert.equal(restricted.sample(side,z).kind,'stone','fill open highway verges');
}
for(let z=-1266;z<-1254;z+=.5){
  assert.equal(restricted.sample(-1,z).kind,'none','keep the driveway open');
  assert.notEqual(restricted.sample(1,z).kind,'none','protect the opposite edge');
}
assert.equal(restricted.sample(1,-4096).kind,'guardrail','retain the steel drop barrier');
const world={...options,surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0}},barrierAt:(side,z)=>planner.sample(side,z)};
const counts={none:0,stone:0,guardrail:0}, patterns=new Set();
let changes=0,previous='';
for(let z=-50000;z<50000;z+=2){
  const l=planner.sample(-1,z+1),r=planner.sample(1,z+1);
  for(const d of [l,r]){
    counts[d.kind]++;
    assert(d.height>=0&&d.height<1.2);
    assert.deepEqual(d,planner.sample(d.side,z+.1),'same global2m cell must have identical descriptor');
  }
  const pattern=l.kind+'/'+r.kind;patterns.add(pattern);if(pattern!==previous)changes++;previous=pattern;
}
assert(counts.none>20000&&counts.stone>1000&&counts.guardrail>1000,'long terrain must contain all three boundary treatments');
assert(patterns.has('none/stone')||patterns.has('stone/none'));
assert(patterns.has('none/guardrail')||patterns.has('guardrail/none'));
assert(changes<4000,'boundaries must form long coherent runs, not2m random clutter');
assert(planner.cacheSize<=128);
const sample=planner.sample(1,-3821);planner.sample(-1,10000000);assert.deepEqual(sample,planner.sample(1,-3821));
for(let z=-1266;z<-1254;z+=.5)assert.equal(planner.sample(-1,z).kind,'none','driveway must clear all overlapping cells');
for(let z=96;z<224;z+=2)assert.equal(planner.sample(1,z).kind,'none','first landscape should have open verges');

const material=()=>new MeshStandardNodeMaterial({side:THREE.DoubleSide});
Object.assign(world,{wallMaterial:material(),capMaterial:material(),roadsideRoof:material(),roadsideMetal:material(),roadsideReflector:material()});
let verifiedCells=0;
for(const oz of [-4096,-3008,-1280,-512,128]){
  const group=new THREE.Group();createBarriers(world,0,oz,group);
  assert.deepEqual(group.userData.barriers,getBarrierCells(world,oz-32,oz+32));
  for(const child of group.children){
    const p=child.geometry?.attributes.position;
    if(p)for(let i=0;i<p.count;i++)assert(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
  }
  verifiedCells+=group.userData.barriers.length;
  for(const g of group.userData.ownedGeometries)g.dispose();
  group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
}
assert(verifiedCells>0);
for(const value of Object.values(world))if(value?.isMaterial)value.dispose();
console.log(JSON.stringify({passed:true,checks:['100km deterministic boundary cells','open/one-sided/stone/guardrail variety','long coherent runs','driveway gaps','bounded cache','shared render/collision cells with finite geometry'],counts,patterns:[...patterns],changes,verifiedCells},null,2));
