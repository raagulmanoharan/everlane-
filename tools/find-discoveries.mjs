import fs from 'node:fs';import {World} from '../src/world.js';
const seedText='evergreen';let seed=2166136261;for(const c of seedText)seed=Math.imul(seed^c.charCodeAt(0),16777619);const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64});
const entries=[],seen=new Set();for(let z=-120000;z<=120000;z+=2400)for(const e of world.discoveryPlansNear(z+1200,1200)){if(!seen.has(e.id)){seen.add(e.id);entries.push(e);}}
entries.sort((a,b)=>Math.abs(a.z-180)-Math.abs(b.z-180));const targets=[];for(const kind of ['survey_rest','late_table','return_box']){const e=entries.find(v=>v.kind===kind);if(e)targets.push(e);}
const boards=[];for(let cell=-160;cell<160;cell++){const b=world.billboardAt(cell);if(b)boards.push(b);}boards.sort((a,b)=>Math.abs(a.z)-Math.abs(b.z));
fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/discovery-targets.json',JSON.stringify({seed:seedText,targets,board:boards[0],all:entries},null,2));console.log(JSON.stringify({encounters:entries.length,counts:entries.reduce((o,e)=>(o[e.kind]=(o[e.kind]||0)+1,o),{}),targets,board:boards[0]},null,2));
