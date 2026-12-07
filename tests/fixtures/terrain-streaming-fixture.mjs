import {createHash} from 'node:crypto';
export function terrainFixture(World){
  let samples=0;
  const world=Object.assign(Object.create(World.prototype),{
    seed:173,size:64,
    county:{manifest:{},districts:{at:(x,z)=>({kind:'desert',weight:(Math.sin(x*.001+z*.002)+1)*.5})}},
    *buildTreePlacements(x,z){return [{wx:x*64+5,wz:z*64-3,scale:1.7}];},
    heightAt(x,z){samples++;return 70+Math.sin(x*.023)*13+Math.cos(z*.018)*9;},
    surfaceContext:()=>null,roadCenter:z=>Math.sin(z*.004)*20,roadHalfWidth:()=>8.1,
    regionAt:()=>({weights:{mountain:.37}}),ruralFieldAt:z=>({type:z<0?'barren':'farmland',weight:.73}),
    forestAt:(x,z)=>(Math.sin(x*.007-z*.005)+1)*.5,
  });
  return {world,get samples(){return samples;}};
}
export function geometryDigest(g){
  const digest=createHash('sha256');
  for(const [name,attribute] of [...Object.entries(g.attributes),['index',g.index]]){
    digest.update(name);digest.update(new Uint8Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength));
  }
  return digest.digest('hex');
}
export const terrainCases=[[0,192,64,16,false],[25344,-27136,2048,128,true]];
