import assert from 'node:assert/strict';
import {fresh,timeline} from '../src/narrative/v7/director.js';

for(const screen of [true,false]){
  const s=fresh(),d=timeline(s);
  d.advance(1800,{field:true});d.advance(125,{screen,field:true});
  assert.equal(s.cinema.take,screen?'field':'radio','tie goes to a qualifying view');
  assert.equal(d.lines.filter(l=>l.cue==='C3').length,screen?1:4);
  const at=s.cinema.at;
  d.advance(10,{road:'away',cinemaDistrict:false});
  d.advance(5,{screen:true,field:true});
  assert.equal(s.cinema.at,at,'leaving cannot restart the film');
  d.advance(910,{screen:true,field:true});
  assert.equal(!!s.effects.second,!screen);
  d.advance(3,{screen:true,field:true});
  if(!screen){
    assert.equal(s.effects.second,2850);
    d.advance(.5,{screen:false});
    d.advance(1,{screen:true,field:true});
    assert.equal(s.effects.secondLeft,true,'stop on leaving and never restart');
  }
}
const s=fresh(),d=timeline(s);
d.advance(1925,{field:true});d.advance(930,{field:true,screen:true});
assert.equal(s.effects.second,undefined,'holding a parking place cannot be a second visit');
console.log('C3 screen and fallback, leaving, return timing and duplicate suppression passed.');
