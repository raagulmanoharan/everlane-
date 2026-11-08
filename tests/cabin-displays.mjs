import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCabinDisplayPainter} from '../src/cabin-displays.js';

function screen(width,height){
 const commands=[];
 const ctx=new Proxy({}, {set(target,key,value){target[key]=value;commands.push([key,value]);return true;},get(target,key){return target[key]??((...args)=>commands.push([key,...args]));}});
 return {ctx,commands,texture:new THREE.CanvasTexture({width,height})};
}
const speed=screen(512,96),radio=screen(768,144),paint=createCabinDisplayPainter(speed,radio);
const version=()=>[speed.texture.version,radio.texture.version];
paint('D1',0,null);assert.deepEqual(version(),[2,2]);
assert(speed.commands.some(c=>c[0]==='fillText'&&c[1]==='00000.0'));
assert(radio.commands.some(c=>c[0]==='fillText'&&c[1]==='WORLD RADIO'));
const firstCommands=[speed.commands.length,radio.commands.length];
for(let i=0;i<120;i++)paint('D1',.04,null);
assert.deepEqual(version(),[2,2],'unchanged pixels must not mark CanvasTextures dirty');
assert.deepEqual([speed.commands.length,radio.commands.length],firstCommands,'unchanged screens perform no canvas drawing');
paint('R',.04,null);assert.deepEqual(version(),[3,2],'gear changes cannot force an unrelated radio upload');
paint('R',.051,null);assert.deepEqual(version(),[4,2],'the formatted odometer transition redraws immediately');
const state={enabled:true,station:{name:'Quiet Signal',dial:90.1,mood:'Night / jazz'},scan:{progress:0}};
paint('R',.051,state);assert.deepEqual(version(),[4,3]);
assert(radio.commands.some(c=>c[0]==='fillText'&&c[1]==='90.1 FM · NIGHT / JAZZ'));
paint('R',.051,{...state,status:'live',volume:.4});assert.deepEqual(version(),[4,3],'nonvisual radio state does not invalidate the display');
paint('R',.051,{...state,scan:{progress:.000001}});assert.deepEqual(version(),[4,4]);
assert(radio.commands.some(c=>c[0]==='fillRect'&&c[1]===126+.000001*512&&c[2]===120),'fractional scan progress is never rounded');
paint('R',.051,{...state,station:{...state.station,dial:93.2}});assert.deepEqual(version(),[4,5]);
paint('R',.051,{...state,station:{...state.station,name:'Another Station'}});assert.deepEqual(version(),[4,6]);
paint('R',.051,null);assert.deepEqual(version(),[4,7],'power off removes the tuning marker');
paint('R',.051,{...state,enabled:false,station:{name:'Hidden metadata changed'}});assert.deepEqual(version(),[4,7]);
paint('R',.051,state);assert.deepEqual(version(),[4,8],'power on draws even a previously shown station again');
const otherSpeed=screen(512,96),otherRadio=screen(768,144);createCabinDisplayPainter(otherSpeed,otherRadio)('D1',0,null);
assert.equal(otherSpeed.texture.version,2);assert.equal(otherRadio.texture.version,2,'each cockpit owns independent cache state');
for(const s of [speed,radio,otherSpeed,otherRadio])s.texture.dispose();
// Exercise the actual cockpit callback without constructing the car or renderer.
const cockpit=readFileSync(new URL('../src/cockpit.js',import.meta.url),'utf8');
const callbackStart=cockpit.indexOf('  function paintDisplays('),callbackEnd=cockpit.indexOf('\n  radio.subscribe(paintDisplays);',callbackStart);
assert(callbackStart>=0&&callbackEnd>callbackStart,'cockpit display subscription must remain discoverable');
let powered=true,snapshotReads=0,liveState=state;const draws=[];
const repaint=new Function('radio','paintDisplay','displayGear','odometer',cockpit.slice(callbackStart,callbackEnd)+'\nreturn paintDisplays;')({get enabled(){return powered;},get state(){snapshotReads++;return liveState;}},(...args)=>draws.push(args),'D1',.2);
repaint(state);assert.equal(snapshotReads,0,'radio notifications reuse their already-created snapshot');assert.equal(draws.at(-1)[2],state);
liveState={...state,scan:{progress:.123456}};repaint();assert.equal(snapshotReads,1);assert.equal(draws.at(-1)[2],liveState,'frame repaint must read current scan progress');
liveState={...state,scan:{progress:.123457}};repaint();assert.equal(snapshotReads,2);assert.equal(draws.at(-1)[2],liveState,'plain repaint cannot retain an earlier notification snapshot');
powered=false;repaint(state);repaint();assert.equal(snapshotReads,2,'disabled display cannot request hidden metadata');assert.equal(draws.at(-1)[2],null);
console.log('Cabin displays: exact rendered input invalidation, independent texture updates, untouched stationary screens, fractional tuning, power and per-instance ownership passed.');
