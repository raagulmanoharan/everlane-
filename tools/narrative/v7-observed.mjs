// Summarise the game's own durable checkpoints and independent DOM observations.
// This does not certify that the audio reached a listener, or infer a true FPS
// from the lower-rate screencast.
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {score} from '../../src/narrative/v7/score.js';
import {read} from '../../src/narrative/v7/director.js';

const folder=process.argv[2];
const get=k=>readFileSync(join(folder,k),'utf8').trimEnd();
const rows=get('trace.jsonl').split('\n').filter(Boolean).map(s=>JSON.parse(s));
const captions=existsSync(join(folder,'captions.json'))?JSON.parse(get('captions.json')):null;
const checkpoints=rows.filter(r=>r.story);
let prev=0;
for(const r of checkpoints){
  assert.ok(read(JSON.stringify(r.story)),'invalid checkpoint at '+r.wall);
  assert.ok(r.story.elapsed>=prev,'backward clock at '+r.wall);
  prev=r.story.elapsed;
}
const last=checkpoints.at(-1);
const script=score(last.story).filter(l=>l.at<=prev);
const missing=script.filter(l=>!(l.id in last.story.heard)).map(l=>l.id);
const names=k=>[...new Set(checkpoints.map(r=>r.story[k]))];
const windows=[0,40,300,720,1500,2280,3120,3450,3540,3562,3569,3600];
const marks=[];
for(const t of windows){
  const row=checkpoints.find(q=>q.story.elapsed>=t);
  if(row)marks.push({mark:t,save:row.story.elapsed,wall:row.wall,frame:row.n,heap:row.heap,heard:Object.keys(row.story.heard).length});
}
const heaps=checkpoints.map(r=>r.heap);
const result={
  savedSeconds:prev,wall:last.wall,atEnd:prev===3600,finishedRecording:!!captions,
  checkpointCount:checkpoints.length,phases:names('phase'),cameras:names('camera'),
  contextStates:[...new Set(checkpoints.map(r=>r.continuous))],
  expectedStarts:script.length,persistedStarts:Object.keys(last.story.heard).length,
  missingAtSave:missing,captionChanges:last.heard,
  memory:last.story.memory,facts:last.story.facts,departed:!!last.story.departed,
  lifts:last.story.lifts,screen:last.story.cinema,heardFinal:last.story.heard['E5-03'],
  firstHeap:heaps[0],maxHeap:Math.max(...heaps),lastHeap:heaps.at(-1),
  screencastFrames:last.n,marks
};
if(captions){
  const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'');
  result.captionTextUnmatched=script.filter(l=>!captions.some(c=>norm(c.text).endsWith(norm(l.text)))).map(l=>l.id);
}
console.log(JSON.stringify(result,null,2));
