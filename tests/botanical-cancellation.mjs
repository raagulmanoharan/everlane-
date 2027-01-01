import assert from 'node:assert/strict';
import {BotanicalGenerator} from '../src/botanical-runtime.js';
import {Vegetation} from '../src/vegetation.js';

const OriginalWorker=globalThis.Worker,workers=[];
globalThis.Worker=class{
 constructor(){this.messages=[];workers.push(this);}
 postMessage(task){this.messages.push(task);}
 terminate(){}
 reply(result={tree:true}){this.onmessage({data:{id:this.messages.at(-1).id,result}});}
};
try{
 const generator=new BotanicalGenerator(),requests=[];
 // Retire many streamed cells while the two workers are still busy.
 for(let i=0;i<1200;i++)requests.push(generator.generate({},'full',i));
 assert.equal(generator.queue.length,1198);
 for(const request of requests)request.cancel();
 assert.deepEqual(await Promise.all(requests),Array(1200).fill(null));
 assert.equal(generator.jobs.size,0);assert.equal(generator.queue.length,0);
 assert(generator.workers.every(s=>s.busy),'retiring an in-flight job must not double-book its worker');
 const live=generator.generate({},'full',0);
 assert.equal(generator.queue.length,1);
 workers[0].reply();assert.equal(workers[0].messages.length,2,'current scenery gets the next free worker');
 workers[1].reply();workers[0].reply({tree:'current'});
 assert.deepEqual(await live,{tree:'current'});assert.equal(generator.jobs.size,0);

 const eye={x:0,z:0};
 generator.setPaused(true);
 const passed=generator.generate({},'mobile',4,{wx:4,wz:0},eye);
 const approaching=generator.generate({},'mobile',90,{wx:90,wz:0},eye);
 eye.x=88;
 const next=generator.queue[1].id;
 generator.setPaused(false);
 assert.equal(workers[0].messages.at(-1).id,next);
 assert(!('eye' in workers[0].messages.at(-1)));
 workers[0].reply();workers[1].reply();
 await Promise.all([passed,approaching]);

 // Retirement through the actual vegetation owner cancels its requests and
 // settles photo readiness; this is not just a queue helper unit test.
 const v=Object.assign(Object.create(Vegetation.prototype),{generator,disposed:false,records:new Map(),pending:new Set(),uploads:[],settling:0,anchor:{x:0,z:0},batches:{remove(){}},fadeEnd:210,
  uploadStats:{completed:0,discarded:0,maxSliceMs:0,peakQueued:0}});
 const record={t:{wx:0,wz:0},plan:{id:'retired',options:{}},waiting:new Set()};v.records.set('retired',record);
 v.request(record,'full');v.request(record,'far');assert.equal(v.pending.size,2);
 v.release(record);v.records.delete('retired');await v.settled();
 assert.equal(v.pending.size,0);assert.equal(v.uploads.length,0);assert.equal(v.error,undefined);
 assert.equal(record.waiting.size,0);assert.equal(record.requests.size,0);
 workers.forEach(w=>w.reply());generator.dispose();
 console.log('PASS: 1,200 retired tree jobs cancelled, two worker slots retained, photo readiness released without fake errors.');
}finally{globalThis.Worker=OriginalWorker;}
