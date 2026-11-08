import {finishBuild} from './cooperative.js';

/** Bounded plans are published only after their shared producer completes.
 * Callers may finish a pending plan synchronously without stranding consumers
 * already suspended at a yield. Values are owned by the caller, not this cache.
 */
export function createCooperativePlanCache(limit=256){
 if(!Number.isInteger(limit)||limit<1)throw new RangeError('Plan cache limit must be a positive integer');
 const complete=new Map(),pending=new Map();
 function advance(record){
  if(record.failed)throw record.error;
  if(record.done)return {done:true,value:record.value};
  try{
   const result=record.task.next();
   if(!result||typeof result!=='object'||typeof result.then==='function')throw new TypeError('Plan factory must produce a synchronous generator');
   if(result.done){
    record.done=true;record.value=result.value;record.task=null;
    pending.delete(record.key);
    if(complete.size>=limit)complete.delete(complete.keys().next().value);
    complete.set(record.key,record.value);
   }
   return result;
  }catch(error){
   record.failed=true;record.error=error;record.task=null;
   if(pending.get(record.key)===record)pending.delete(record.key);
   throw error;
  }
 }
 function acquire(key,factory){
  if(pending.has(key))return pending.get(key);
  // A pathological number of paused consumers must not grow private plans
  // without bound. Finish the oldest producer rather than waiting on a caller
  // that a synchronous preload may never resume. Normal streaming has few jobs.
  if(pending.size>=limit){
   const oldest=pending.values().next().value;
   while(!oldest.done)advance(oldest);
  }
  const task=factory();
  if(!task||typeof task.next!=='function')throw new TypeError('Plan factory must produce a generator');
  const record={key,task,waiters:0,done:false,failed:false,error:undefined,value:undefined};
  pending.set(key,record);return record;
 }
 function* build(key,factory){
  if(complete.has(key))return complete.get(key);
  const record=acquire(key,factory);record.waiters++;
  try{
   while(!record.done){
    const result=advance(record);
    if(!result.done)yield result.value;
   }
   return record.value;
  }finally{
   record.waiters--;
   if(!record.waiters&&!record.done&&!record.failed){
    if(pending.get(key)===record)pending.delete(key);
    const task=record.task;record.task=null;task.return?.();
   }
  }
 }
 return {build,get:(key,factory)=>complete.has(key)?complete.get(key):finishBuild(build(key,factory)),
  get size(){return complete.size;},get pending(){return pending.size;}};
}
