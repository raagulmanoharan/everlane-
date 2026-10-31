import {createPhotoLibrary} from './photo-library.js';

/** Local, modal print collection. Only thumbnails are resident until a print opens. */
export function createPhotoGallery({host,button,onStatus=()=>{}}){
  const library=createPhotoLibrary(),dialog=document.createElement('dialog');dialog.className='photo-gallery';
  dialog.setAttribute('aria-labelledby','photo-gallery-title');
  dialog.innerHTML=`<div class="album-head"><h1 id="photo-gallery-title" tabindex="-1">Field Notes</h1></div>
    <p class="album-message" role="status"></p><div class="album-grid" role="region" aria-label="Photographs" tabindex="0"></div><div class="album-detail" hidden><img class="album-full" alt="Selected instant photograph"><div class="album-actions"><a class="album-download" download>Download print ↗</a><button class="album-delete">Delete</button></div></div>`;
  host.append(dialog);
  const $=s=>dialog.querySelector(s),grid=$('.album-grid'),detail=$('.album-detail'),message=$('.album-message');
  let photos=[],unsaved=null,selected=null,url=null,scrollLeft=0,revision=0,deleteArmed=false,error='',loading=false;
  const date=p=>new Date(p.createdAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
  function updateButton(){button.querySelector('span').textContent=photos.length?`Gallery · ${photos.length}`:'Gallery';}
  function clearURL(){if(url)URL.revokeObjectURL(url);url=null;$('.album-full').removeAttribute('src');$('.album-download').removeAttribute('href');}
  function list(){
    selected=null;deleteArmed=false;revision++;clearURL();detail.hidden=true;grid.hidden=false;
    message.textContent=error||(photos.length?'':'Your first photograph is waiting. Return to the camera and press Space.');
    grid.replaceChildren();
    photos.forEach(p=>{
      const card=document.createElement('button');card.className='album-print';card.dataset.photoId=p.id;card.setAttribute('aria-label',`Open photograph from ${date(p)}${p.unsaved?', not saved':''}`);
      const img=document.createElement('img');img.src=p.thumbnail;img.alt=`Instant photograph from ${date(p)}`;img.loading='lazy';img.width=420;img.height=Math.round(420*p.height/p.width);
      card.append(img);card.onclick=()=>void show(p);grid.append(card);
    });
    grid.scrollLeft=scrollLeft;
  }
  async function refresh(){
    loading=true;
    try{photos=await library.list();if(unsaved)photos.unshift(unsaved.photo);error=unsaved?'This print could not be saved locally. Download it before leaving.':'';}
    catch{error='Local photo storage is unavailable. New prints can still be downloaded during this session.';}
    finally{loading=false;updateButton();}
  }
  async function open(){if(dialog.open)return;dialog.showModal();list();message.textContent='Opening your photographs…';await refresh();if(dialog.open&&!selected)list();}
  function close(){revision++;clearURL();selected=null;dialog.close();button.focus({preventScroll:true});}
  async function show(photo){
    selected=photo;deleteArmed=false;const token=++revision;clearURL();scrollLeft=grid.scrollLeft;grid.hidden=true;detail.hidden=false;
    $('.album-delete').textContent=photo.unsaved?'Discard':'Delete';$('.album-delete').disabled=true;$('.album-download').hidden=true;message.textContent='Opening print…';
    try{
      const blob=photo.unsaved?unsaved?.blob:await library.get(photo.id);if(token!==revision||!dialog.open)return;if(!blob)throw Error('Print unavailable');
      url=URL.createObjectURL(blob);$('.album-full').src=url;$('.album-download').href=url;$('.album-download').download=photo.filename;$('.album-download').hidden=false;$('.album-delete').disabled=false;
      message.textContent=photo.unsaved?'Not saved on this browser · download to keep this print':'';
    }catch{if(token===revision)message.textContent='This print could not be opened. Return to your photographs and try again.';}
  }
  function focusPrint(id){(Array.from(grid.children).find(card=>card.dataset.photoId===id)||grid.firstElementChild||$('#photo-gallery-title')).focus({preventScroll:true});}
  function back(){if(selected){const id=selected.id;list();focusPrint(id);}else close();}
  dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
  // Empty album space dismisses the view without adding navigation chrome.
  dialog.addEventListener('click',e=>{if(e.target===dialog||e.target===detail)back();});
  grid.addEventListener('scroll',()=>{if(!grid.hidden)scrollLeft=grid.scrollLeft;});
  grid.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||grid.scrollWidth<=grid.clientWidth)return;
    e.preventDefault();grid.scrollLeft+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?grid.clientWidth:1);
  },{passive:false});
  $('.album-delete').onclick=async()=>{
    if(!selected)return;if(!deleteArmed){deleteArmed=true;$('.album-delete').textContent='Delete this print?';return;}
    const deleting=selected;$('.album-delete').disabled=true;
    try{if(deleting.unsaved)unsaved=null;else await library.remove(deleting.id);await refresh();if(dialog.open){list();focusPrint(deleting.id);}}
    catch{message.textContent='Could not delete the print. Your photograph is still kept.';$('.album-delete').disabled=false;}
  };
  window.addEventListener('storage',e=>{if(e.key==='everwild.instant-photos.v1'&&!loading)void refresh().then(()=>{if(dialog.open&&!selected)list();});});
  button.onclick=()=>void open();void refresh();
  $('.album-download').addEventListener('click',()=>{if(selected?.unsaved&&unsaved)unsaved.downloaded=true;});
  return{
    async add(photo,blob){
      try{photos=await library.save(photo,blob);unsaved=null;error='';updateButton();return true;}
      catch{unsaved={photo:{...photo,unsaved:true},blob};photos=[unsaved.photo,...photos.filter(p=>!p.unsaved)];error='Local storage is full or unavailable. Open Gallery and download this print to keep it.';updateButton();onStatus(error);return false;}
    },
    open,close,back,get canCapture(){return !unsaved||unsaved.downloaded;},get openState(){return dialog.open;},get state(){return{open:dialog.open,count:photos.length,saved:photos.filter(p=>!p.unsaved).length,selected:selected?.id||null};},
  };
}
