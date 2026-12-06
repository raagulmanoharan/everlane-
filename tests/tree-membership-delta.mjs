import assert from 'node:assert/strict';
import {Vegetation} from '../src/vegetation.js';
function vegetation(){
 const log=[];
 const v=Object.assign(Object.create(Vegetation.prototype),{
  seed:81,trees:[],treeCount:0,treeReferences:new Map(),records:new Map(),membershipVersion:0,
  schedule(record,pair){log.push(['add',record.plan.id,pair]);},
  release(record){log.push(['remove',record.plan.id]);},
 });
 return {v,log};
}
const tree=(i)=>({id:String(i),wx:i*2.8,wz:i%13*3.7,y:12,rotation:0,scale:1,forest:.6});
const old=vegetation(),next=vegetation();
const evergreen=Array.from({length:40},(_,i)=>tree(i)),initial=[...evergreen,tree(100),tree(200),tree(200)];
old.v.setTrees(initial);next.v.setTrees(initial);
const retainedRecord=next.v.records.get('200'),retainedFirst=next.v.records.get('0');
old.log.length=next.log.length=0;
const entering=[tree(200),tree(201),tree(202)],leaving=[tree(100),tree(200)];
const after=[...evergreen,tree(200),...entering];
old.v.setTrees(after,{pairDetails:true});
next.v.updateTreeMembership([entering],[leaving],{pairDetails:true});
assert.deepEqual(next.log,old.log);
assert.deepEqual([...next.v.records.values()].map(x=>x.plan),[...old.v.records.values()].map(x=>x.plan));
assert.equal(next.v.records.get('200'),retainedRecord);
assert.equal(next.v.records.get('0'),retainedFirst);
assert.equal(next.v.treeReferences.get('200'),2);
assert.equal(next.v.treeCount,after.length);
next.v.updateTreeMembership([],[[tree(200)]]);
assert.equal(next.v.records.get('200'),retainedRecord);
next.v.updateTreeMembership([],[[tree(200)]]);
assert(!next.v.records.has('200'));
assert.throws(()=>next.v.updateTreeMembership([],[[tree(200)]]),/Unbalanced/);
assert.equal(next.v.treeCount,after.length-2);
const anonymous={wx:1,wz:2,y:0,scale:1,rotation:0},anon=vegetation().v;
anon.setTrees([]);anon.updateTreeMembership([[anonymous]],[]);
assert.equal(anon.records.get('1,2').t.id,'1,2');
anon.updateTreeMembership([],[[anonymous]]);assert.equal(anon.records.size,0);
console.log('PASS: matching tree identities/order, schedules, genome plans, reference counts and unchanged retained records.');

// Deterministic work census, not a hardware or end-to-end timing benchmark.
const reserve=Array.from({length:3800},(_,i)=>tree(i)),out=Array.from({length:40},(_,i)=>tree(4000+i)),
 incoming=Array.from({length:40},(_,i)=>tree(4100+i));
const full=vegetation().v,delta=vegetation().v;
full.setTrees([...reserve,...out]);delta.setTrees([...reserve,...out]);
const fullInput=[...reserve,...incoming];
let wholeVisits=0,deltaVisits=0;
const fullId=full.treeId,deltaId=delta.treeId;
full.treeId=function(t){wholeVisits++;return fullId.call(this,t);};
delta.treeId=function(t){deltaVisits++;return deltaId.call(this,t);};
full.setTrees(fullInput);delta.updateTreeMembership([incoming],[out]);
assert.deepEqual([...full.records.values()].map(r=>r.plan),[...delta.records.values()].map(r=>r.plan));
console.log(JSON.stringify({scenario:'3840 resident roots, 40 retire and 40 enter',wholeIdentityLookups:wholeVisits,changedIdentityLookups:deltaVisits,unchangedOutput:true}));
