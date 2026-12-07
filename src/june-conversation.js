// Typed dialogue only; no microphone, per-frame networking or saved chat log.
export function createJuneConversation(parent,{onOpen=()=>{},onClose=()=>{},onReply=()=>{},request=null,fetchImpl=fetch}={}){
 const panel=document.createElement('section');panel.hidden=true;panel.setAttribute('aria-label','Talk to June');panel.style.cssText='pointer-events:auto;width:min(440px,85vw);margin:auto;padding:16px;background:#11171bea;border:1px solid #45505a;border-radius:6px;text-align:left';
 const description=document.createElement('p');description.textContent='AI-generated dialogue and voice · messages are processed online.';description.style.cssText='font-size:11px;color:#b5bec4;margin:0 0 8px';
 const reply=document.createElement('p');reply.setAttribute('aria-live','polite');reply.style.cssText='white-space:pre-wrap;line-height:1.5;max-height:26vh;overflow:auto';
 const form=document.createElement('form'),input=document.createElement('input');input.type='text';input.maxLength=400;input.autocomplete='off';input.setAttribute('aria-label','Say something to June');input.placeholder='Say something…';input.style.cssText='box-sizing:border-box;width:100%;padding:10px;background:#20292f;border:1px solid #59616a;color:#eee;border-radius:3px';
 const send=document.createElement('button');send.type='submit';send.textContent='Say';const close=document.createElement('button');close.type='button';close.textContent='Close';
 for(const b of [send,close])b.style.cssText='margin:10px 8px 0 0;padding:7px 12px;background:#222c33;color:#eee;border:1px solid #59616a;border-radius:3px';
 form.append(input,send,close);panel.append(description,reply,form);parent.append(panel);
 let open=false,controller=null,generation=0,context='waiting',disposed=false;const history=[];
 const hide=()=>{generation++;controller?.abort();controller=null;open=false;panel.hidden=true;send.disabled=false;onClose();};
 close.addEventListener('click',hide);
 panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Escape'){e.preventDefault();hide();}});
 form.addEventListener('submit',async e=>{
  e.preventDefault();const message=input.value.trim();if(!message||controller||disposed)return;
  const turn=++generation;controller=new AbortController();const active=controller;send.disabled=true;reply.textContent='…';
  const timer=setTimeout(()=>active.abort(),26000);
  try{
   const response=request?null:await fetchImpl('/api/june-chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:active.signal,body:JSON.stringify({message,history:history.slice(-8),context})});
   const data=request?await request({message,context},active.signal):await response.json();if(turn!==generation||disposed)return;
   if(!data||(response&&!response.ok)||typeof data.reply!=='string'){reply.textContent=response?.status===429?'Give her a moment before speaking again.':'Conversation is unavailable. You can continue the encounter.';return;}
   const answer=data.reply.slice(0,600);reply.textContent='June: '+answer;input.value='';history.push({role:'user',content:message},{role:'assistant',content:answer});if(history.length>8)history.splice(0,history.length-8);
   onReply(data);
  }catch{if(turn===generation&&!disposed)reply.textContent='Conversation is unavailable. You can continue the encounter.';}
  finally{clearTimeout(timer);if(turn===generation){controller=null;send.disabled=false;}}
 });
 return {open(nextContext){if(disposed)return;context=nextContext==='riding'?'riding':'waiting';open=true;panel.hidden=false;if(!reply.textContent)reply.textContent='June looks toward you.';onOpen();input.focus();},close:hide,
 get isOpen(){return open;},get state(){return {open,pending:!!controller,turns:history.length/2};},dispose(){disposed=true;hide();history.length=0;panel.remove();}};
}
