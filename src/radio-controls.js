import {radioReadout} from './radio-readout.js';
export function bindRadioControls(radio){
 const power=document.getElementById('radio'),panel=document.getElementById('radio-controls'),previous=document.getElementById('radio-previous'),next=document.getElementById('radio-next'),name=document.getElementById('radio-station'),status=document.getElementById('radio-status'),source=document.getElementById('radio-source'),receiver=power.closest('.hud-radio');
 previous.addEventListener('click',()=>radio.tune(-1));next.addEventListener('click',()=>radio.tune(1));
 return radio.subscribe(state=>{
  power.classList.toggle('active',state.enabled);power.setAttribute('aria-pressed',String(state.enabled));power.setAttribute('aria-label',state.enabled?'Turn radio off':'Turn world radio on');
  receiver?.classList.toggle('is-on',state.enabled);power.setAttribute('aria-expanded',String(state.enabled));
  if(!state.enabled&&panel.contains(document.activeElement))power.focus({preventScroll:true});
  panel.hidden=!state.enabled;name.textContent=state.station.name;source.hidden=true;
  const readout=radioReadout(state.station);
  status.textContent=readout.frequency;status.title='';name.title=state.station.name;
  panel.dataset.tuning=String(['scanning','buffering'].includes(state.status));panel.setAttribute('aria-busy',String(['scanning','buffering'].includes(state.status)));
  power.title=state.enabled?'Turn radio off · M':'Turn radio on · M';
  previous.title='Previous station · [';next.title='Next station · ]';
 });
}
