import assert from 'node:assert/strict';
import {World} from '../src/world.js';

function fixture({county=true,authored=null,influence=false,level=null,height=1,roads=[],lake=null}={}){
 const calls=[],w=Object.assign(Object.create(World.prototype),{
  county:county?{candidates(){calls.push('roads');return roads;}}:null,
  authored:()=>({waterAt(){calls.push('authored');return authored;},influence(){calls.push('influence');return influence;}}),
  boundary:()=>({waterLevelAt(){calls.push('hydrology');return level;}}),
  heightAt(x,z,natural){calls.push(natural?'legacy-height':'height');return height;},roadCenter:()=>0,
  landscape:()=>({lakeAt(){calls.push('legacy-lake');return lake;}}),
 });return {w,calls};
}
let f=fixture();assert.equal(f.w.waterLevelAt(0,0),null);assert.deepEqual(f.calls,['authored','hydrology'],'dry county roots need no road descriptors or terrain height');
f=fixture({authored:{level:0}});assert.equal(f.w.waterLevelAt(0,0),0);assert.deepEqual(f.calls,['authored'],'authored water, including sea-level zero, keeps first priority');
f=fixture({level:3,roads:[{structure:'ground'}]});assert.equal(f.w.waterLevelAt(0,0),null);assert.deepEqual(f.calls,['authored','hydrology','influence','roads'],'ground pavement still suppresses underlying water');
f=fixture({level:3,roads:[{structure:'deck'}]});assert.equal(f.w.waterLevelAt(0,0),3);assert.deepEqual(f.calls,['authored','hydrology','influence','roads','height'],'a bridge does not suppress the water below');
f=fixture({level:0,height:-1});assert.equal(f.w.waterLevelAt(0,0),0,'zero water level must not be classified as absent');
f=fixture({level:3,height:4});assert.equal(f.w.waterLevelAt(0,0),null,'terrain above water remains dry');
f=fixture({level:3,influence:true});assert.equal(f.w.waterLevelAt(0,0),null);assert(!f.calls.includes('roads'),'authored dry development still precedes road queries');

f=fixture({county:false,level:3});assert.equal(f.w.waterLevelAt(0,0),3);assert.deepEqual(f.calls,['authored','influence','hydrology','height'],'legacy query order is unchanged');
f=fixture({county:false,influence:true,level:3});assert.equal(f.w.waterLevelAt(0,0),null);assert.deepEqual(f.calls,['authored','influence'],'legacy authored influence suppresses water before hydrology');
f=fixture({county:false,lake:{distance:.5,lake:{level:2}}});assert.equal(f.w.waterLevelAt(0,0),2);assert.deepEqual(f.calls,['authored','influence','hydrology','legacy-lake','legacy-height'],'legacy contained lakes retain their original fallback');
f=fixture({county:false,lake:{distance:.5,lake:{level:2}}});assert.equal(f.w.waterLevelAt(1000,0),null);assert.deepEqual(f.calls,['authored','influence','hydrology'],'legacy distant lake rejection remains unchanged');
f=fixture({authored:{level:0}});f.w.authoredExcludes=()=>{throw Error('must not run');};assert.equal(f.w.waterAt(0,0),true,'waterAt retains its initial authored-basin override');
f=fixture();f.w.authoredExcludes=()=>{throw Error('dry boolean query must skip apron scans');};assert.equal(f.w.waterAt(0,0),false);assert.deepEqual(f.calls,['authored','hydrology']);
for(const level of [null,0,3])for(const height of [-1,1,4])for(const excluded of [false,true])for(const structure of ['ground','deck']){
 const f=fixture({level,height,roads:[{structure}]});f.w.authoredExcludes=()=>excluded;
 const original=()=>f.w.authored().waterAt(0,0)?true:f.w.authoredExcludes(0,0,2)?false:f.w.waterLevelAt(0,0)!==null;
 assert.equal(f.w.waterAt(0,0),original(),'boolean gate preserves ground/deck, exclusion, zero sea level and immersed/dry terrain');
}
f=fixture();f.w.authoredExcludes=()=>false;f.w.waterLevelAt=()=>4;assert.equal(f.w.waterAt(0,0),true,'custom water providers retain their behaviour');
f=fixture({county:false});f.w.authoredExcludes=()=>false;f.w.landscape=()=>({lakeAt:()=>({lake:{level:4}}),height:()=>2});assert.equal(f.w.waterAt(0,0),true,'legacy lakes retain the boolean fallback');
console.log('County water: dry query gate, authored basin priority, ground/deck water suppression, exact zero levels and legacy order passed.');
