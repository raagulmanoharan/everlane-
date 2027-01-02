// Render a portable review from the gated summary. No scripts, network or
// absolute paths. Include only matching captures in the trial directory.
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {evaluate} from './report.mjs';

const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const number=(n,digits=0)=>Number.isFinite(n)?n.toFixed(digits):'—';

export function renderReport(data,dir){
  const {runs,comparisons,kind,errors,exitCode}=evaluate(data);
  const title=exitCode===1?'Incomplete evidence':exitCode===2?'Targets missed':kind==='timing'?'Selected trials passed':'Diagnostic complete';
  const rows=runs.map(r=>{
    const m=r.metrics;
    return '<tr>'+[r.id,r.deviceClass,number(r.playingMs/1000,1),number(m?.fps,2),number(m?.p95),number(m?.p99),
      number(m?.over100),number(m?.samples),number(m?.callbackP95),number(m?.callsP50),number(m?.trianglesP50),
      r.links.length,r.failures.join(', ')||'—'].map(v=>'<td>'+escape(v)+'</td>').join('')+'</tr>';
  });
  const shots=runs.map(r=>{
    const file=join(dir,r.id+'.jpg');
    const src=/^[a-z0-9-]+$/.test(r.id)&&existsSync(file)?
      '<img alt="Gameplay after the drive" src="data:image/jpeg;base64,'+readFileSync(file).toString('base64')+'">':'';
    const details=[r.id,r.build,r.browser,r.viewport?.join(' × '),r.adapter?.backend,r.adapter?.renderer||r.adapter?.adapter?.vendor,r.physicalDevice].filter(Boolean).map(escape);
    const checks=(r.compares||[]).map(c=>'<p>'+escape(c.changed)+' pixels changed · '+escape(c.referenceDrift)+' reference drift · '+escape(c.counts[1])+' → '+escape(c.counts[2])+' triangles</p>').join('');
    return '<figure>'+src+'<figcaption>'+details.join(' · ')+checks+'</figcaption></figure>';
  });
  const pairs=comparisons.map(c=>'<p>'+escape(c.scene)+' · '+(c.regressed?'regression detected':'within relative tolerances')+
    (c.insufficient?' · insufficient samples':'')+' · median FPS '+c.changes.fps.map(v=>number(v,2)).join(' → ')+'</p>');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Elsewhere · Driving performance</title>
<style>body{background:#131918;color:#ebeee6;font:16px/1.5 system-ui;margin:5vw}h1{font:normal clamp(36px,6vw,84px) Georgia;margin:.3em 0}header{letter-spacing:.14em;text-transform:uppercase;color:#ebbd73;font-size:13px}p{max-width:82ch}div{overflow:auto}table{border-collapse:collapse;font:14px/1.5 monospace}td,th{padding:10px 12px;text-align:right;border-bottom:1px solid #42514d;white-space:nowrap}th{color:#bbd6cd}td:first-child,th:first-child{text-align:left}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,440px),1fr));gap:28px;margin:32px 0}figure{margin:0}img{width:100%;display:block}figcaption{font-size:14px;margin:10px 0;color:#b4c5bc;overflow-wrap:anywhere}</style>
<header>Elsewhere &nbsp; / &nbsp; ${escape(kind)} &nbsp; / &nbsp; driving performance</header>
<h1>${title}</h1>
<p>FPS measures submitted frames. Start measures navigation to play including the menu. Only timing trials on identified physical hardware can qualify. Software and emulated layouts cannot establish device performance.</p>
${errors.map(e=>'<p>'+escape(e.id||e.scene)+' '+escape(e.message)+'</p>').join('')}
${pairs.join('')}
<div><table><thead><tr><th>Trial</th><th>Adapter</th><th>Start s</th><th>FPS</th><th>p95 ms</th><th>p99 ms</th><th>&gt;100 ms</th><th>Intervals</th><th>CPU callback p95 ms</th><th>Median draws</th><th>Median triangles</th><th>Links</th><th>Flags</th></tr></thead>
<tbody>${rows.join('')}</tbody></table></div>
<p>Actual gameplay after each sample. The on-screen counter uses a rolling window. Viewports are shown in CSS pixels followed by the device pixel ratio.</p>
<section>${shots.join('')}</section></html>`;
}

if(import.meta.main){
  const [input,output]=process.argv.slice(2);
  writeFileSync(output,renderReport(JSON.parse(readFileSync(input,'utf8')),dirname(input)),{flag:'wx'});
}
