/** One request and eight recent messages per encounter. Nothing is persisted. */
export function createJuneDialogue({fetchImpl=fetch,now=Date.now}={}){
 let controller=null,generation=0,offlineUntil=0,disposed=false,status='idle';const history=[];
 function cancel(){generation++;controller?.abort();controller=null;}
 return {
  cancel,
  async request(turn){
   cancel();if(disposed||now()<offlineUntil)return null;
   const token=generation,abort=new AbortController();controller=abort;status='pending';
   const timer=setTimeout(()=>abort.abort(),25000);
   try{
    const response=await fetchImpl('/api/june-chat',{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...turn,history:history.slice(-8)})});
    const data=await response.json();if(disposed||token!==generation)return null;
    if(!response.ok||typeof data.reply!=='string'||!data.reply.trim()){
     status=response.status===429?'busy':'unavailable';offlineUntil=now()+(response.status===429?5000:60000);return null;
    }
    const reply=data.reply.slice(0,600);status='ready';
    history.push({role:'user',content:turn.message||'We reached the '+turn.beat+' moment.'},{role:'assistant',content:reply});if(history.length>8)history.splice(0,history.length-8);
    return {...data,reply};
   }catch{if(token===generation){status='unavailable';offlineUntil=now()+60000;}return null;}
   finally{clearTimeout(timer);if(token===generation)controller=null;}
  },
  get state(){return {status,pending:!!controller,turns:history.length/2};},
  dispose(){disposed=true;cancel();history.length=0;}
 };
}

/** Audio-derived jaw envelope, not phoneme synthesis. Small and computed once,
 * outside the frame loop; pauses/silence remain still. */
export function speechEnvelope(buffer){
 const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(buffer.sampleRate/60)),values=new Float32Array(Math.ceil(data.length/step));
 for(let n=0;n<values.length;n++){let sum=0,count=0;for(let i=n*step;i<Math.min(data.length,(n+1)*step);i+=4){sum+=data[i]*data[i];count++;}values[n]=Math.min(.65,Math.max(0,(Math.sqrt(sum/Math.max(1,count))-.008)*5));}
 return {values,hz:buffer.sampleRate/step};
}
