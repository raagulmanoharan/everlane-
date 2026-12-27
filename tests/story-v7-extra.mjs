import assert from 'node:assert/strict';
import {bindStoryWeather} from '../src/narrative/v6-weather.js';
import {fresh,read,timeline} from '../src/narrative/v7/director.js';
import {collect,cut} from '../src/narrative/v7-road.js';
import {priority} from '../src/narrative/v7/score.js';

function verify(){
  const paired=[];
  for(const key of priority){
    const s=fresh(),env={};
    let x=-1;
    const move=(to,info={},sign=1)=>{
      const speed=10;
      for(x+=sign;sign*(to-x)>=0;x+=sign){
        const f={position:{x,z:0},speed,active:true,grounded:true,daylight:.72};
        collect(s,{...info,metre:x,direction:sign},f,.1);
      }
      x-=sign;
    };
    const start=timeline(s);start.advance(40);
    if(key==='return'){
      move(350,{point:'road'});move(0,{point:'road'},-1);
    }else if(key==='tunnel'){
      move(45,{portal:'west'});move(240,{portal:'inside'});move(246,{portal:'east'});
    }else if(key==='stop'){
      move(160);
      for(let i=0;i<201;i++)collect(s,{quiet:true},{position:{x,z:0},speed:0},.1);
      move(181);
    }else if(key!=='rain')move(210,{west:key==='west',gate:key==='gate'});
    start.advance(2390);
    assert.equal(s.memory,key);
    const witness=start.lines.find(l=>l.cue==='D2');
    assert.equal(witness.key,'D2-'+key);
    const copy=read(JSON.stringify(s));
    cut(copy);
    copy.facts.stop={at:2500};
    const second=timeline(copy);
    second.advance(210);
    const reply=second.lines.find(l=>l.cue==='D4');
    assert.equal(reply.key,'D4-'+key);
    assert.equal(reply.medium,'inside');
    assert.ok(reply.end<=2660);
    assert.ok(second.lines.every(l=>l.at<2660||l.at>=2700));
    paired.push([key,witness.text,reply.text]);
    bindStoryWeather(env,copy);
    const weather=elapsed=>{copy.elapsed=elapsed;const f={};env.storyClimate(f);return f.weatherAmount;};
    assert.ok(weather(2550)>weather(2565)&&weather(2565)>weather(2580));
    assert.ok(weather(2680)<.03&&weather(2750)>.15);
  }
  return paired;
}
console.log(verify());
