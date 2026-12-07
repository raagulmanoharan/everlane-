const assert=require('node:assert/strict');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
const page=await browser.newPage();await page.goto((process.env.GAME_URL||'http://127.0.0.1:5402')+'/credits.html');
const result=await page.evaluate(async()=>{
 const {createJuneConversation}=await import('/src/june-conversation.js');const parent=document.createElement('aside');document.body.append(parent);let resolve,signal,opens=0,keys=0;
 const c=createJuneConversation(parent,{onOpen:()=>opens++,fetchImpl:(_,args)=>{signal=args.signal;return new Promise(r=>resolve=r);}});
 window.addEventListener('keydown',()=>keys++);c.open('waiting');const input=parent.querySelector('input'),form=parent.querySelector('form');input.value='Where are you going?';form.requestSubmit();const pending=c.state.pending;
 input.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));input.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));const cancelled=signal.aborted&&!c.isOpen;
 resolve({ok:true,json:async()=>({reply:'STALE REPLY'})});await new Promise(r=>setTimeout(r,0));c.open('riding');const staleHidden=!parent.textContent.includes('STALE REPLY');input.value='Hello';form.requestSubmit();resolve({ok:true,json:async()=>({reply:'<img src=x onerror=alert(1)> Take the long way.'})});await new Promise(r=>setTimeout(r,0));const safe=parent.querySelectorAll('img').length===0&&parent.textContent.includes('<img'),turns=c.state.turns;c.dispose();parent.remove();return{pending,cancelled,staleHidden,safe,turns,opens,keys};
});assert.deepEqual(result,{pending:true,cancelled:true,staleHidden:true,safe:true,turns:1,opens:2,keys:0});console.log('PASS: typed dialogue controls, abort, stale response rejection and text-only rendering; mock provider only');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
