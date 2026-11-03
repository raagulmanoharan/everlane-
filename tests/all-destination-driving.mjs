import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createWriteStream,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';

mkdirSync('artifacts/destination-driving',{recursive:true});
const seeds=process.env.DESTINATION_SEEDS?.split(',').map(Number)||[42],results=[];
for(const seed of seeds){
 assert(Number.isFinite(seed));let index=0;
 async function worker(){
  while(index<AUTHORED_DISCOVERIES.length){
   const {id}=AUTHORED_DISCOVERIES[index++],log=`artifacts/destination-driving/${id}-${seed}.log`,output=createWriteStream(log);
   const code=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['tests/connected-campus-driving.mjs'],{env:{...process.env,DESTINATION_SITE:id,DESTINATION_SEED:String(seed)},stdio:['ignore','pipe','pipe']});
    child.stdout.pipe(output,{end:false});child.stderr.pipe(output,{end:false});child.on('error',reject);child.on('close',resolve);
   });output.end();
   const file=id==='north_observatory'?'artifacts/connected-campus-driving.json':`artifacts/connected-campus-driving-${id}-${seed}.json`;
   let report;try{report=JSON.parse(readFileSync(file));}catch{report={passed:false,failure:'No drive report'};}
   for(const r of report.results||[])delete r.trace;
   results.push({id,seed,code,log,...report});console.log(`${id} / ${seed}: ${code===0&&report.passed?'PASS':'FAIL'}${report.failure?' — '+report.failure:''}`);
  }
 }
 await Promise.all([worker(),worker()]);
}
const passed=results.every(r=>r.code===0&&r.passed);
writeFileSync('artifacts/all-destination-driving.json',JSON.stringify({passed,results},null,2));
assert(passed,'Some complete destination drives failed; see artifacts/all-destination-driving.json');
