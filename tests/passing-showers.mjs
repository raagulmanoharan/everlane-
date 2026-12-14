import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';
import {createStorm} from '../src/storm.js';

// Ordinary climate evolution, including the previously rainless county pocket.
// Snow alone is held at zero; no forced rainfall or lightning event is injected.
const results=[];
for(const [x,z] of [[0,180],[-23927,-28895],[10000,10000]]){
 const e=new Environment(new THREE.Scene(),-379914100),p=new THREE.Vector3(x,100,z);
 e.world={county:{}};
 e.storm=createStorm('normal-weather',{sessionSeed:'repeatable'});
 e.setState({snowBlend:0});
 let rainSeconds=0,lastRain=0,maxStep=0,lastEvent=null;const strikes=[];
 try{
  for(let i=0;i<12000;i++){
   e.update(.1,p);const s=e.state;
   rainSeconds+=s.rainIntensity>.05?.1:0;
   maxStep=Math.max(maxStep,Math.abs(s.rainIntensity-lastRain));lastRain=s.rainIntensity;
   if(s.storm.event&&s.storm.event.id!==lastEvent){lastEvent=s.storm.event.id;strikes.push(s.storm.event.time);}
   assert(s.wetness>=.78&&s.cloudCover>=.90,'showers cannot clear the wet gloomy climate');
  }
  assert(rainSeconds>90,'every sampled district receives gradual rain in ordinary play');
  assert(maxStep<=.00501,'rain never appears in a single frame');
  assert(strikes.every((t,i)=>!i||t-strikes[i-1]>=28),'sparse lightning gap is preserved');
  if(x<0)assert(strikes.length>0,'ordinary sustained forest rain produces thunder events');
  results.push({x,z,rainSeconds,maxStep,strikes});
 }finally{e.dispose();}
}
mkdirSync('artifacts/atmosphere-pass',{recursive:true});
writeFileSync('artifacts/atmosphere-pass/passing-showers.json',JSON.stringify({passed:true,results},null,2));
console.log('PASS: ordinary passing rain, continuous onset, saturated ground and sparse natural storm events.');
