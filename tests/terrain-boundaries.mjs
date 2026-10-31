import assert from 'node:assert/strict';import {createRoadsidePlanner} from '../src/roadside.js';
const mountain=()=>({weights:{mountain:1,village:0}}),flat=()=>({weights:{mountain:0,village:0}}),center=()=>0;
const slope=createRoadsidePlanner(7,{regionAt:mountain,roadCenter:center,roadHeight:()=>0,heightAt:(x)=>x>7.5?-(x-7.5)*.5:x< -7.5?(-x-7.5)*.5:0});
let walls=0;for(let z=-4000;z<4000;z+=2){assert.equal(slope.sample(1,z).kind,'guardrail');const kind=slope.sample(-1,z).kind;assert.notEqual(kind,'guardrail');if(kind==='stone')walls++;}assert(walls>1000);
const plains=createRoadsidePlanner(7,{regionAt:flat,roadCenter:center,roadHeight:()=>0,heightAt:()=>0});for(let z=-4000;z<4000;z+=2)for(const side of [-1,1])assert.notEqual(plains.sample(side,z).kind,'guardrail');
const access=createRoadsidePlanner(7,{regionAt:mountain,roadCenter:center,roadHeight:()=>0,heightAt:x=>x>7.5?-(x-7.5)*.5:0,accessAt:(_s,z)=>z>100&&z<120});assert.equal(access.sample(1,110).kind,'none');console.log('terrain-dependent barriers and driveway gaps passed');
