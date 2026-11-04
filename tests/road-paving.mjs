import assert from 'node:assert/strict';
import {prepareRoadPaving,roadIntersection,polygonArea,roadPolygon,roadHeightOn} from '../src/road-paving.js';
import {createRoadsidePlanner} from '../src/roadside.js';
import {packPavement,decodePavement} from '../src/county-pavement.js';

const cell=(edge,x,z,y=0,structure='ground')=>({edge,role:edge,index:0,structure,points:[[x,y,z],[x+4,y,z],[x,y,z+4],[x+4,y,z+4]]});
const a=cell('main',0,0),b=cell('exit',2,-1);prepareRoadPaving([a,b]);
const faces=c=>c.pavement||[[c.points[0],c.points[1],c.points[3]],[c.points[0],c.points[3],c.points[2]]];
const area=c=>faces(c).reduce((sum,p)=>sum+Math.abs(polygonArea(p)),0);
assert(Math.abs(area(a)+area(b)-26)<1e-8,'two 16 m² roads with a 6 m² junction have exactly 26 m² of pavement');
for(const p of faces(a))for(const q of faces(b))assert.equal(roadIntersection(p,q).length,0,'intersection has one surface owner');
assert(b.pavement.length<=6,'a simple junction must not create unbounded fragments');
const ground=cell('main',0,0),deck=cell('exit',2,-1,9,'deck');prepareRoadPaving([ground,deck]);assert.equal(area(ground)+area(deck),32,'independent bridge levels must survive');assert(!deck.pavementCuts);
const road=cell('main',0,0),side=cell('exit',2,-1,.08);road.points[2][1]=road.points[3][1]=.08;prepareRoadPaving([road,side]);
const seam=faces(side).flat().filter(p=>Math.abs(p[0]-4)<1e-6&&p[2]>=0&&p[2]<=4);
assert(seam.length>0);for(const q of seam)assert(Math.abs(q[1]-roadHeightOn(road,q))<1e-8,'junction cut vertices weld to the adjoining surface height');
const unsafe=cell('exit',2,-1,2);prepareRoadPaving([cell('main',0,0),unsafe]);assert(!unsafe.pavementCuts,'incompatible crossings must be diagnosed, not hidden by mesh subtraction');
const fan={edge:'main',role:'main',index:0,structure:'ground',points:[[0,0,0],[4,0,0],[0,0,0],[4,0,4]]},filled=cell('exit',0,0);
assert.equal(roadPolygon(fan).length,3,'collapsed junction-fan side must not become a zero-length clipping edge');
prepareRoadPaving([fan,filled]);
assert(Math.abs(area(fan)+area(filled)-16)<1e-8,'triangular junction fill has exactly one surface owner');
assert(filled.pavement.length<=2,'triangle subtraction must not duplicate fragments');
const repeated=Object.fromEntries(Array.from({length:100},(_,i)=>[i,{faces:faces(filled),cutters:[fan]}]));
const packed=packPavement(repeated);
for(const offset of Object.values(packed.offsets))assert.deepEqual(decodePavement(packed.data,offset),{faces:faces(filled),cutters:[{points:fan.points}]},'shared cutters round-trip without changing triangles');
assert(packed.data.length<100*30,'repeated junction cutters are stored once, not in every cell');
const boundary=createRoadsidePlanner('safe-bend',{regionAt:()=>({weights:{countryside:1}}),heightAt:()=>0,roadCenter:()=>0,roadHeight:()=>0,roadHalfWidth:()=>8,curvatureAt:()=>1/180,accessAt:(_,z)=>Math.abs(z)<5});
for(const side of [-1,1]){assert.equal(boundary.sample(side,40).kind,'guardrail','flat land still requires bend protection');assert.equal(boundary.sample(side,0).kind,'none','a real connecting road remains open');}
console.log('Pavement ownership: exact union area, no double surfaces, welded grades, separate bridge levels, bounded fragments and bend/access protection passed.');
