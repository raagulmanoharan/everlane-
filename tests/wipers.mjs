import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createWiperDrive,maxSweep} from '../src/wiper-drive.js';

function run(rain,seconds,speed=0,hz=60){
  const drive=createWiperDrive();
  for(let i=0;i<hz*seconds;i++)drive.advance(1/hz,rain,speed,1);
  return drive;
}

test('auto ranges from intermittent to continuous, dry roads stay parked',()=>{
  const rates=[0,.09,.46,.9].map(r=>run(r,20).cycles);
  assert.equal(rates[0],0);
  assert.ok(rates[1]>0&&rates[1]<rates[2]&&rates[2]<rates[3],rates);
  assert.ok(run(.09,20,95).cycles>rates[1]);
  for(const hz of [15,30,60,120]){
    const drive=run(.85,12,50,hz);
    assert.equal(drive.cycles,13);
    assert.ok(Math.abs(drive.angle-run(.85,12,50).angle)<1e-6);
  }
});
test('untouched glass stays wet, wiped bands collect fresh water, and stay clear when dry',()=>{
  const d=run(1,.2);
  assert.ok(d.track[15]<90&&d.track[220]===255);
  d.advance(.3,1,0,1);
  assert.ok(d.track[245]<120);
  const before=d.track[215];
  assert.equal(d.cycle(),'Off');
  d.advance(.45,0,0,1);
  assert.equal(d.angle,0);assert.ok(d.track[215]<=before);
  const parked=d.track.slice();
  d.advance(.5,0,0,.7);assert.deepEqual(d.track,parked);
  d.advance(2,1,0,1);assert.equal(d.cycles,1);
  assert.ok(d.track.every(v=>v===255));
});
test('stopping mid-sweep finishes the stroke and manually wiping runs just once',()=>{
  const d=run(.9,.2);
  let peak=d.angle;
  for(let i=0;i<90;i++){d.advance(1/60,0,0,.55);peak=Math.max(peak,d.angle)}
  assert.ok(peak>maxSweep-.001);assert.equal(d.cycles,1);assert.equal(d.angle,0);
  d.cycle();d.once();d.advance(.2,0,0,.3);
  assert.ok(d.active);d.advance(2,0,0,.2);
  assert.equal(d.cycles,2);assert.equal(d.angle,0);
  for(const name of ['Intermittent','Low','High','Auto'])assert.equal(d.cycle(),name);
});
