import assert from 'node:assert/strict';
import {createCooperativePlanCache} from '../src/cooperative-plan-cache.js';

const value=id=>({id,points:[1,2,3]});
let made=0,cancelled=0;
function* producer(id){try{made++;yield id+':one';yield id+':two';return value(id);}finally{cancelled++;}}
const cache=createCooperativePlanCache();
const a=cache.build('a',()=>producer('a'));
assert.equal(cache.pending,0,'a generator does not start before its first advance');
assert.deepEqual(a.next(),{done:false,value:'a:one'});assert.equal(cache.pending,1);assert.equal(cache.size,0,'no partial plan is public');
const b=cache.build('a',()=>{throw Error('same key must share its producer');});
assert.deepEqual(b.next(),{done:false,value:'a:two'});assert.equal(made,1);
const completed=cache.get('a',()=>{throw Error('synchronous finish must reuse pending work');});
assert.equal(cache.pending,0);assert.equal(cache.size,1);
assert.strictEqual(a.next().value,completed);assert.strictEqual(b.next().value,completed);
assert.strictEqual(cache.get('a',()=>{throw Error('cached factory must not run');}),completed);
assert.equal(cancelled,1,'the producer completes once');

const survivor=cache.build('cancel-some',()=>producer('cancel-some'));
const retiring=cache.build('cancel-some',()=>producer('wrong'));
survivor.next();retiring.next();const before=cancelled;retiring.return();
assert.equal(cancelled,before,'one consumer cannot close another consumer\'s producer');
assert.equal(cache.pending,1);const shared=survivor.next();assert(shared.done);
assert.equal(shared.value.id,'cancel-some');assert.equal(cache.pending,0);
const abandoned=cache.build('cancel-all',()=>producer('cancel-all'));abandoned.next();
const beforeAll=cancelled;abandoned.return();assert.equal(cancelled,beforeAll+1);assert.equal(cache.pending,0);
assert.equal(cache.get('cancel-all',()=>producer('cancel-all')).id,'cancel-all','a cancelled private plan can be recreated');

const failure=new Error('original producer error');
function* broken(){yield 'private';throw failure;}
const suspended=cache.build('error',broken);suspended.next();
assert.throws(()=>cache.get('error',broken),error=>error===failure);
assert.equal(cache.pending,0);const retry=cache.get('error',()=>producer('retry'));
assert.equal(retry.id,'retry');
assert.throws(()=>suspended.next(),error=>error===failure,'a retry cannot revive an old failed producer');
assert.strictEqual(cache.get('error',broken),retry);
const undefinedError=cache.build('undefined-error',function*(){yield;throw undefined;});undefinedError.next();
let threw=false;try{cache.get('undefined-error',broken);}catch(error){threw=true;assert.equal(error,undefined);}assert(threw);
threw=false;try{undefinedError.next();}catch(error){threw=true;assert.equal(error,undefined);}assert(threw,'failure state is independent of error truthiness');
assert.equal(cache.get('undefined-value',function*(){yield;return undefined;}),undefined,'undefined may be a legitimate completed value');
assert.equal(cache.get('undefined-value',()=>{throw Error('a completed undefined value is cached');}),undefined);
const cleanupError=new Error('cancel cleanup');
const cleanup=cache.build('cleanup-error',function*(){try{yield;}finally{throw cleanupError;}});cleanup.next();
assert.throws(()=>cleanup.return(),error=>error===cleanupError);assert.equal(cache.pending,0);
assert.equal(cache.get('cleanup-error',()=>producer('clean-retry')).id,'clean-retry','failed cancellation cannot leave a private entry behind');

const bounded=createCooperativePlanCache();let oldest;
for(let i=0;i<256;i++){const plan=bounded.get(i,function*(){return value(i);});if(!i)oldest=plan;}
assert.equal(bounded.size,256);assert.strictEqual(bounded.get(0,broken),oldest,'cache hits retain identity');
bounded.get(256,function*(){return value(256);});assert.equal(bounded.size,256);
let rebuilt=false;const replacement=bounded.get(0,function*(){rebuilt=true;return value(0);});
assert(rebuilt,'hits do not promote the original FIFO entry');assert.notStrictEqual(replacement,oldest);

const atomic=createCooperativePlanCache(1),ready=atomic.get('ready',function*(){return value('ready');});
const future=atomic.build('future',()=>producer('future'));future.next();
assert.equal(atomic.size,1);assert.strictEqual(atomic.get('ready',broken),ready,'starting private work does not evict a complete plan');
const futureValue=atomic.get('future',broken);atomic.get('later',function*(){return value('later');});
assert.strictEqual(future.next().value,futureValue,'a suspended consumer survives eviction of its completed cache entry');

const pressure=createCooperativePlanCache(2),p=pressure.build('p',()=>producer('p')),q=pressure.build('q',()=>producer('q'));
p.next();q.next();assert.equal(pressure.pending,2);assert.equal(pressure.size,0);
const r=pressure.build('r',()=>producer('r'));r.next();
assert.equal(pressure.pending,2,'private producer count is bounded');assert.equal(pressure.size,1,'overflow finishes the oldest producer atomically');
const pressureValue=pressure.get('p',broken);assert.strictEqual(p.next().value,pressureValue,'paused consumers retain their completed record');
q.return();r.return();assert.equal(pressure.pending,0);

const overloaded=createCooperativePlanCache(1),oldError=overloaded.build('old',broken);oldError.next();
assert.throws(()=>overloaded.get('new',()=>producer('new')),error=>error===failure,'overflow propagates a failed oldest producer');
assert.equal(overloaded.pending,0);assert.equal(overloaded.size,0);
assert.throws(()=>oldError.next(),error=>error===failure);
assert.equal(overloaded.get('new',()=>producer('new')).id,'new','admission may retry after overflow failure');
for(const bad of [0,-1,NaN,Infinity,1.5])assert.throws(()=>createCooperativePlanCache(bad),RangeError);
assert.throws(()=>{cache.size=0;},TypeError);assert.throws(()=>{cache.pending=0;},TypeError);
console.log('Cooperative plan cache: shared/synchronous completion, atomic FIFO publication, bounded pending work, cancellation, failure identity and retry passed.');
