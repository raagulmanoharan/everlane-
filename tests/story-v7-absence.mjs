import assert from 'node:assert/strict';
import {timeline,fresh,read} from '../src/narrative/v7/director.js';
import {anticipate} from '../src/narrative/v7/score.js';
import {createCrossing} from '../src/narrative/v7/ferry.js';
import {Scene} from 'three';
for(const district of ['station','west',null]){
  const scene=new Scene(),crossing=createCrossing({scene});
  const s=fresh(),entries=[];
  const clock=timeline(s,e=>entries.push(e));
  const sea={x:100,z:5,yaw:Math.PI/2};
  for(let i=1;i<=7200;i++){
    const t=i/10;
    clock.advance(.1,{district:t>65?district:null,sea:district==='west'&&t>=510?sea:null});
    if(t===294)assert(anticipate(s).id.startsWith('A2-'+(district||'garden')));
    crossing.update(s,{climate:{wind:.3}});
    assert.equal(scene.children.length,district==='west'&&t>=510&&t<540?1:0);
    if(t===525&&district==='west')assert.equal(scene.children[0].position.x,100);
    if(t%30===0)assert(read(JSON.stringify(s)));
  }
  assert.equal(s.local,district||'garden');
  assert.deepEqual([...new Set(entries.filter(e=>e.type==='line').map(e=>e.take))],['A0','A1','A2-'+(district||'garden'),'A4']);
  assert.equal(entries.filter(e=>e.cue==='A3').length,district==='west'?1:0);
  crossing.dispose();
}
console.log('Three 12-minute clocks passed. Six-second lookahead, ferry deadline and cleanup, all missed.');
