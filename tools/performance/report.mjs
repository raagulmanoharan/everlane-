// Reapply gates to recorded measurements without redriving the game.
import {readFileSync,writeFileSync} from 'node:fs';
import {compare,failures} from './gates.mjs';

export function evaluate(report){
  const rows=new Map(),comparisons=[],errors=[];
  for(const run of report.runs){
    run.failures=failures(run);
    const key=run.route+'-'+run.profile;
    if(!rows.has(key))rows.set(key,{reference:[],candidate:[]});
    const side=run.id.endsWith('-candidate')?'candidate':'reference';
    rows.get(key)[side].push(run);
  }
  const paired=report.paired??report.runs.some(r=>r.id.endsWith('-reference'));
  for(const [scene,pair] of rows){
    if(pair.candidate.length!==report.repeat||paired&&pair.reference.length!==report.repeat){
      errors.push({scene,message:'Missing trials'});
      continue;
    }
    if(paired){
      try{comparisons.push({scene,...compare(pair.reference,pair.candidate)});}
      catch(e){errors.push({scene,message:e.message});}
    }
  }
  if(!report.complete||!rows.size||report.expected&&report.expected!==report.runs.length)
    errors.push({message:'Incomplete benchmark'});
  // Trial errors persist. Older harness versions also stored comparison errors
  // with no trial id. The original file remains intact for audit.
  errors.push(...report.errors.filter(e=>e.id));
  const missed=report.runs.some(r=>r.id.endsWith('-candidate')&&r.failures.length)||comparisons.some(c=>c.regressed||c.insufficient);
  return {...report,comparisons,errors,exitCode:errors.length?1:missed?2:0};
}

if(import.meta.main){
  const [input,output]=process.argv.slice(2);
  const report=evaluate(JSON.parse(readFileSync(input,'utf8')));
  for(const r of report.runs)console.log(r.id,r.deviceClass,
    r.metrics?.fps?.toFixed(2)??'parity',r.metrics?.p95?.toFixed(1)??'',r.failures.join(', '));
  for(const c of report.comparisons)console.log(c.scene,c.regressed?'REGRESSION':c.insufficient?'insufficient samples':'within tolerance',c.changes);
  for(const e of report.errors)console.error(e);
  if(output)writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  process.exitCode=report.exitCode;
}
