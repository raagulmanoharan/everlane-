import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {markingCoordinates,ribbonMarkingCoordinates,ensureMarkingAttributes,markingBounds,MAX_MARKING_RASTER_PAD} from '../src/road-marking-geometry.js';
const geometry=points=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points.flat(),3));
// A banked diagonal road at a large county address, clipped at half-width.
const ox=45056,oz=-61056,frame=[[ox,120,oz],[ox+.078,120.01,oz+.104],[ox-8,122,oz+6],[ox-7.922,122.01,oz+6.104]];
const clipped=[frame[0],frame[0].map((v,k)=>(v+frame[1][k])*.5),frame[2],frame[2].map((v,k)=>(v+frame[3][k])*.5)];
const g=geometry(clipped.map(([x,y,z])=>[x-ox,y,z-oz])),before=Array.from(g.attributes.position.array);
markingCoordinates(g,frame,ox,oz);
assert.deepEqual(Array.from(g.attributes.position.array),before,'raster support must never move physical road vertices');
const span=g.attributes.stripeSpan,cross=g.attributes.stripeAcross,width=Math.hypot(.078,.01,.104);
for(let i=0;i<4;i++){
 assert(Math.abs(span.getY(i)-width)<1e-6);
 assert(Math.abs(span.getX(i)-(i%2?width*.5:0))<2e-6,'clipped faces retain physical paint coordinates');
 assert(Math.abs(Math.hypot(cross.getX(i),cross.getY(i),cross.getZ(i))-1)<1e-6);
 assert(cross.getY(i)>0,'expansion follows banked pavement, not a horizontal overlay');
}
const ribbon=geometry([[0,0,0],[.1,.01,0],[1,.1,2],[1.1,.11,2]]);ribbonMarkingCoordinates(ribbon);
assert(Math.abs(ribbon.attributes.stripeSpan.getY(0)-Math.hypot(.1,.01))<1e-7);
for(const i of [0,2])assert.equal(ribbon.attributes.stripeSpan.getX(i),0);
const post=geometry([[0,0,0],[1,0,0],[0,1,0]]);ensureMarkingAttributes(post);
assert(Array.from(post.attributes.stripeSpan.array).every(v=>v===0),'non-line paint disables shader widening');
const batch=mergeGeometries([g,post]);assert(batch,'clipped stripes and non-line paint remain batch compatible');
assert.equal(batch.attributes.stripeSpan.count,7);
batch.computeBoundingSphere();const radius=batch.boundingSphere.radius;markingBounds(batch);assert.equal(batch.boundingSphere.radius,radius+MAX_MARKING_RASTER_PAD,'frustum bounds enclose shader support');
for(const q of [g,ribbon,post,batch])q.dispose();
console.log('Road markings: banked/clipped coordinates, immutable physical geometry, ribbon continuity and mixed-batch attributes passed.');
