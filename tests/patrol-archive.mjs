import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPatrolArchive} from '../src/patrol-archive.js';
import {openingCue} from '../src/patrol-opening.js';

const pictures=[],frames=new Map(),draws=[],amber=[];
let bytes=0,removed=false;
globalThis.Image=class {
  async decode(){
    const b=readFileSync(new URL('../public'+this.src,import.meta.url));
    assert.equal(b.toString('ascii',8,16),'WEBPVP8 ');
    this.naturalWidth=b.readUInt16LE(26)&16383;
    this.naturalHeight=b.readUInt16LE(28)&16383;
    this.shot=Number(this.src.match(/frame-(\d+)/)[1]);
    pictures.push(this);
    bytes+=b.length;
  }
  removeAttribute(a){delete this[a];}
};
const nop=()=>{};
const ctx={
  drawImage(...args){draws.push(args);},
  fillRect(x,y,w,h){if(this.fillStyle==='#d1a16b')amber.push({x,y});},
  createRadialGradient(){return {addColorStop:nop};},
  createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
  putImageData:nop,createPattern:nop,save:nop,restore:nop,scale:nop,translate:nop,beginPath:nop,
  stroke:nop,fill:nop,ellipse:nop,rect:nop,moveTo:nop,lineTo:nop,quadraticCurveTo:nop,
};
Object.assign(globalThis,{
  document:{createElement:()=>({style:{},getContext:()=>ctx,remove(){removed=true;}})},
  innerWidth:960,innerHeight:540,matchMedia:()=>({matches:false})
});
let canvas;
const archive=createPatrolArchive({append(c){canvas=c;}});
await archive.ready;
assert.equal(pictures.length,8);
assert.ok(bytes<1.75*1024*1024,'Keep one-time film art below budget');
for(let i=0;i<720;i++){
  const {shot,u,plate}=openingCue(i/24);
  draws.length=amber.length=0;
  archive.show(shot,u);
  assert.equal(canvas.hidden,!plate);
  if(!plate){assert.equal(draws.length,0);continue;}
  assert.equal(draws.length,1);
  const [pic,...coords]=draws[0];
  assert.equal(pic.shot,shot);
  if(shot===11&&u<.70)assert.ok(amber.length>0);
  if(shot!==11||u>.85)assert.equal(amber.length,0);
  assert.ok(amber.every(p=>p.y>405),'No amber light on the real wall');
  if(!frames.has(shot))frames.set(shot,new Set());
  if(shot===1||shot===3){
    const [x,y,w,h]=coords;
    assert.ok(x>=0&&x+w<=pic.naturalWidth&&y>=0&&y+h<=pic.naturalHeight);
    assert.equal(w*9,h*16);
    frames.get(shot).add([x,y].join(','));
  }else{
    assert.equal(pic.naturalWidth*9,pic.naturalHeight*16);
    frames.get(shot).add(coords.join(','));
  }
}
assert.equal(frames.get(1).size,20);
assert.equal(frames.get(3).size,12);
for(const [before,after] of [[4,5],[2,6]]){
  assert.equal(frames.get(before).size,1,'No gate weave on a match cut');
  assert.deepEqual(frames.get(before),frames.get(after));
}
archive.dispose();
assert.ok(removed);
assert.equal(canvas.width,0);
assert.equal(pictures.some(p=>p.src),false);
console.log('County film plates and match cuts OK, '+bytes+' bytes');
