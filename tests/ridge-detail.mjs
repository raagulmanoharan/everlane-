import assert from 'node:assert/strict';
import {PlaneGeometry} from 'three';
import {refineRidges} from '../src/ridge-detail.js';
import {finishBuild} from '../src/cooperative.js';

let calls=0;
const world={county:{passHabitat:()=>1},heightAt:(x,z)=>{calls++;return .2*x+.4*z;}};
function tile(heights,cache){
  const g=new PlaneGeometry(16,16,1,1).rotateX(-Math.PI/2);
  heights.forEach((y,i)=>g.attributes.position.setY(i,y));
  const sample=finishBuild(refineRidges(world,g,0,0,cache));
  g.computeVertexNormals();
  const p=g.attributes.position,index=g.index.array;
  assert(p.count<=9);
  assert.equal(g.attributes.uv.count,p.count);
  assert(g.attributes.normal.array.every(Number.isFinite));
  const edges=new Map();
  let area=0;
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const winding=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));
    assert(winding>0);
    area+=winding/2;
    for(const [j,k] of [[a,b],[b,c],[c,a]]){
      const edge=Math.min(j,k)*16+Math.max(j,k);
      edges.set(edge,(edges.get(edge)||0)+1);
    }
  }
  assert.equal(area,256);
  for(const [edge,count] of edges){
    const a=Math.floor(edge/16),b=edge%16;
    const border=Math.abs(p.getX(a)+p.getX(b))===16||Math.abs(p.getZ(a)+p.getZ(b))===16;
    assert.equal(count,border?1:2,'every interior edge must meet exactly one neighbour');
  }
  g.dispose();
  return sample;
}
for(const a of [0,20,40])for(const b of [0,20,40])for(const c of [0,20,40])for(const d of [0,20,40]){
  const row=[a,b,c,d];
  const first=tile(row);
  calls=0;
  const next=tile(row,first);
  assert.deepEqual(first,next);
  assert.equal(calls,0,'reuse existing height queries on overlapping edges');
}
console.log('Ridge detail winding, area, interior continuity and reuse passed for 81 configurations.');
