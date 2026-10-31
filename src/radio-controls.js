import {radioReadout} from './radio-readout.js';
export function bindRadioControls(radio){
 const power=document.getElementById('radio'),panel=document.getElementById('radio-controls'),previous=document.getElementById('radio-previous'),next=document.getElementById('radio-next'),name=document.getElementById('radio-station'),status=document.getElementById('radio-status'),source=document.getElementById('radio-source');
 previous.addEventListener('click',()=>radio.tune(-1));next.addEventListener('click',()=>radio.tune(1));
 return radio.subscribe(state=>{
  power.classList.toggle('active',state.enabled);power.setAttribute('aria-pressed',String(state.enabled));power.setAttribute('aria-label',state.enabled&&!['blocked','suspended','no-signal'].includes(state.status)?'Turn radio off':'Turn world radio on');
  panel.hidden=!state.enabled;name.textContent=state.station.name;source.hidden=true;
  const readout=radioReadout(state.station);
  status.textContent=readout.frequency+' · '+readout.genre;status.title='';name.title=state.station.name;
  panel.dataset.tuning=String(['scanning','buffering'].includes(state.status));panel.setAttribute('aria-busy',String(['scanning','buffering'].includes(state.status)));
  power.title=state.status==='blocked'||state.status==='no-signal'?'Reconnect radio · M':'Radio · M';
  previous.title='Previous station · [';next.title='Next station · ]';
 });
}
