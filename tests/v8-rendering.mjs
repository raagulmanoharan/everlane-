import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {PlaneGeometry,Vector2} from 'three';
import {compileScreen} from '../src/render/compile-screen.js';
import {terrainCoverage} from '../src/render/terrain-coverage.js';
import {terrainSectors} from '../src/terrain-sectors.js';

const dir='public/assets/v8/';
const receipt=JSON.parse(fs.readFileSync(dir+'manifest.json'));
assert.equal(receipt.takes.length,8);
for(const take of receipt.takes){
  for(const ext of ['mp3','ogg']){
    const file='chevy-'+take.rpm+'.'+ext;
    const hash=createHash('sha256').update(fs.readFileSync(dir+file)).digest('hex');
    assert.equal(hash,take.outputs[file]);
  }
}
const grade={vertexNode:null},quad={material:'prior',camera:{}};
for(const fail of [false,true]){
  let current=null;
  const renderer={
    setRenderTarget(value){current=value;},getRenderTarget:()=>current,
    async compileAsync(object,camera){
      assert(grade.vertexNode.isNode);
      assert.equal(object.material,grade);
      assert.equal(camera,quad.camera);
      assert.equal(current,'target');
      if(fail)throw Error('device lost');
    }
  };
  const work=compileScreen(renderer,'target',quad,grade);
  if(fail)await assert.rejects(work,/device lost/);else await work;
  assert.equal(grade.vertexNode,null);
  assert.equal(quad.material,'prior');
  assert.equal(current,null);
}
const finish=job=>{let r;do{r=job.next();}while(!r.done);return r.value;};
for(const ordered of [false,true]){
  const grid=new PlaneGeometry(2048,2048,128,128).rotateX(-Math.PI/2);
  if(ordered)finish(terrainSectors(grid,null).updateBounds());
  const ox=-8192,oz=-21504,src=grid.index.array.slice();
  const apply=finish(terrainCoverage(grid,ox,oz));
  const state={gridSize:9,nearCoverageOrigin:new Vector2(ox/64-4,oz/64-4),nearCoverageData:new Uint8Array(9*9*4)};
  for(const shift of [0,1,-2]){
    state.nearCoverageOrigin.x+=shift;
    const p=grid.attributes.position;
    for(let i=0;i<81;i++)state.nearCoverageData[4*i]=(i+shift)%3?0:255;
    apply(state);
    const version=grid.index.version;
    apply(state);
    assert.equal(grid.index.version,version);
    assert.equal(grid.index.updateRanges.length,1);
    for(let i=0;i<src.length;i+=3){
      const a=src[i],b=src[i+1],c=src[i+2];
      const x=Math.floor((ox+32+Math.min(p.getX(a),p.getX(b),p.getX(c)))/64)-state.nearCoverageOrigin.x;
      const z=Math.floor((oz+32+Math.min(p.getZ(a),p.getZ(b),p.getZ(c)))/64)-state.nearCoverageOrigin.y;
      const hidden=x>=0&&x<9&&z>=0&&z<9&&state.nearCoverageData[4*(9*z+x)]>127;
      for(let j=i;j<i+3;j++)assert.equal(grid.index.array[j],hidden?0:src[j]);
    }
  }
  state.nearCoverageData.fill(0);
  apply(state);
  assert.deepEqual(grid.index.array,src);
  grid.dispose();
}
console.log('Verified 16 V8 files, full-screen compile recovery and reversible 64 m terrain handoff.');

// No adaptive triangle that intersects the frustum may disappear. Repeat
// after a pooled grid is retessellated, and after swapping the camera.
const T=await import('three');
const grid=new T.PlaneGeometry(8192,8192,128,128).rotateX(-Math.PI/2);
const cutout=new T.Vector4(-1008,-1008,1008,1008);
const {group,updateBounds}=terrainSectors(grid,new T.MeshBasicMaterial(),{error:1,seam:8},cutout,true);
const camera=new T.PerspectiveCamera(63,16/9,.1,24000);
const point=new T.Vector3(),box=new T.Box3(),clip=new T.Matrix4(),frustum=new T.Frustum();
let discarded=0;
for(let round=0;round<2;round++){
  const p=grid.attributes.position;
  if(round)for(let i=0;i<p.count;i++)p.setY(i,180*Math.sin(i*.12));
  finish(updateBounds());
  for(let i=0;i<10;i++){
    camera.position.set(-300+i*48,100,30);
    camera.rotation.set(-.12,i*.68,0,'YXZ');
    camera.coordinateSystem=i%2?T.WebGLCoordinateSystem:T.WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
    for(const m of group.children){
      const view=m.geometry,{start,count}=view.drawRange;
      m.onBeforeRender(null,null,camera);
      const packed=view.drawRange.count;
      assert.equal(view.drawRange.start,0);
      let cursor=0;
      for(let j=start;j<start+count;j+=3){
        if(cursor<packed&&grid.index.getX(j)===view.index.getX(cursor)&&grid.index.getX(j+1)===view.index.getX(cursor+1)&&grid.index.getX(j+2)===view.index.getX(cursor+2)){
          cursor+=3;continue;
        }
        discarded++;
        box.makeEmpty();
        for(let k=0;k<3;k++)box.expandByPoint(point.fromBufferAttribute(p,grid.index.getX(j+k)));
        assert(!frustum.intersectsBox(box)||(box.min.x>cutout.x&&box.min.z>cutout.y&&box.max.x<cutout.z&&box.max.z<cutout.w));
      }
      assert.equal(cursor,packed);
      m.onAfterRender();
      const version=view.index.version;
      m.onBeforeRender(null,null,camera);
      assert.equal(view.index.version,version);
      m.onAfterRender();
    }
  }
}
grid.dispose();
assert(discarded>0);
console.log('Conservatively rejected',discarded,'faces across 20 camera and mesh combinations.');

const {selectBackend}=await import('../src/render/select-backend.js');
const candidate={getContext:type=>type==='webgl2'?{getExtension:k=>k==='EXT_color_buffer_half_float'}:null};
const choose=(adapter,options={})=>selectBackend({
  gpu:{requestAdapter:async()=>adapter},createCanvas:()=>candidate,...options
});
for(const info of [{isFallbackAdapter:false},{}])assert.equal((await choose({info})).gl,false);
const fallback={info:{isFallbackAdapter:true}};
for(const adapter of [fallback,{isFallbackAdapter:true},null]){
  assert.deepEqual(await choose(adapter),{canvas:candidate,gl:true});
}
assert.equal((await choose(fallback,{choice:'webgpu'})).gl,false);
assert.equal((await choose(fallback,{createCanvas:()=>({getContext:()=>null})})).gl,false);
assert.equal((await choose(fallback,{createCanvas:()=>({getContext:()=>({getExtension:()=>null})})})).gl,false);
assert.equal((await choose(null,{gpu:{requestAdapter:async()=>{throw Error('unavailable');}}})).gl,false);
assert.deepEqual(await choose(null,{canvas:candidate}),{gl:true,canvas:candidate});
assert.equal((await choose(null,{gpu:null})).gl,true);
console.log('Adapter selection, explicit overrides and HDR fallback passed.');
