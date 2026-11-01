import QRCode from 'qrcode';
import {createHostSession} from './remote-connection.js';
import './phone-host.css';

export function createPhoneHost({button, input, blocked, options, onClose=()=>{}}) {
  const dialog=document.createElement('dialog');dialog.className='phone-pairing';
  dialog.setAttribute('aria-labelledby','phone-pair-title');
  dialog.innerHTML=`<div class="phone-pair-heading"><div><small>EVERWILD</small><h2 id="phone-pair-title">Drive with your phone</h2></div><button type="button" data-close aria-label="Close phone pairing">×</button></div>
    <p data-message role="status" aria-live="polite">Opening a secure pairing…</p>
    <canvas data-qr aria-label="Scan this QR code with your phone camera" hidden></canvas>
    <input data-link type="text" readonly aria-label="Phone controller link" hidden>
    <div class="phone-pair-actions"><button data-copy hidden>Copy link</button><button data-retry hidden>New pairing code</button><button data-disconnect hidden>Disconnect phone</button><button data-play hidden>Return to game</button></div>
    <p class="phone-pair-note">Tilt to steer. Touch pedals to drive. Your keyboard can take over at any time.</p>`;
  document.body.append(dialog);
  const $=selector=>dialog.querySelector(selector);
  let session=null, generation=0, disposed=false;
  function close(){dialog.close();button.focus();}
  function start() {
    session?.dispose();const current=++generation;
    $('[data-qr]').hidden=true;$('[data-link]').hidden=true;$('[data-copy]').hidden=true;
    $('[data-retry]').hidden=true;$('[data-disconnect]').hidden=true;$('[data-play]').hidden=true;
    $('[data-message]').textContent='Opening a secure pairing…';button.classList.remove('active');
    try {
      session=createHostSession({input,options,blocked:()=>dialog.open||blocked(),onState:async state=>{
        if(disposed||current!==generation)return;
        $('[data-message]').textContent=state.message;
        button.classList.toggle('active',state.state==='connected');
        button.title=state.state==='connected'?'Phone connected':'Drive with your phone';
        $('[data-retry]').hidden=!['error','expired','disconnected'].includes(state.state);
        $('[data-disconnect]').hidden=!['waiting','connected','disconnected'].includes(state.state);
        $('[data-play]').hidden=state.state!=='connected';
        if(state.state==='expired'||state.state==='error'){$('[data-qr]').hidden=true;$('[data-link]').hidden=true;$('[data-copy]').hidden=true;}
        if(state.url){
          $('[data-link]').value=state.url;$('[data-link]').hidden=false;$('[data-copy]').hidden=false;
          try {await QRCode.toCanvas($('[data-qr]'),state.url,{width:244,margin:3,errorCorrectionLevel:'M'});if(current===generation)$('[data-qr]').hidden=false;}
          catch {$('[data-message]').textContent='Copy this link to your phone to connect.';}
        }
      }});
    } catch {$('[data-message]').textContent='Phone pairing is unavailable. Please retry.';$('[data-retry]').hidden=false;}
  }
  $('[data-close]').onclick=close;$('[data-play]').onclick=close;$('[data-retry]').onclick=start;
  $('[data-disconnect]').onclick=()=>{generation++;session?.dispose();session=null;button.classList.remove('active');button.title='Drive with your phone';$('[data-message]').textContent='Phone disconnected. Use your keyboard or create a new pairing code.';for(const selector of ['[data-qr]','[data-link]','[data-copy]','[data-play]','[data-disconnect]'])$(selector).hidden=true;$('[data-retry]').hidden=false;};
  $('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText($('[data-link]').value);$('[data-copy]').textContent='Copied';}catch{$('[data-link]').select();$('[data-message]').textContent='Copy the selected link and open it on your phone.';}};
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}});
  dialog.addEventListener('close',()=>{button.focus();onClose();});
  return {
    open(){if(!dialog.open){dialog.showModal();input.setBlocked(true);}if(!session)start();},
    get isOpen(){return dialog.open;},
    dispose(){disposed=true;generation++;session?.dispose();dialog.remove();},
  };
}
