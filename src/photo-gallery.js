import {createPhotoLibrary} from './photo-library.js';

/** Local print collection. Full-resolution images are loaded only when opened. */
export function createPhotoGallery({host,button,onStatus=()=>{}}){
  const library=createPhotoLibrary(),dialog=document.createElement('dialog');dialog.className='photo-gallery';
  dialog.setAttribute('aria-labelledby','photo-gallery-title');
  const backIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m10 5-7 7 7 7M3 12h18"/></svg>';
  dialog.innerHTML=`<div class="album-head"><div class="album-title"><h1 id="photo-gallery-title" tabindex="-1">Photos</h1></div><div class="album-navigation"><button class="album-back" type="button" hidden>${backIcon}<span>Back</span></button><button class="album-close" type="button"><span>Back</span></button></div></div>
    <span class="album-total sr-only" aria-live="polite">0</span>
    <p class="album-message" role="status" aria-live="polite"></p>
    <div class="album-grid" role="region" aria-label="Photographs" tabindex="0"></div>
    <div class="album-detail" hidden><figure><img class="album-full" alt="Selected instant photograph"></figure><div class="album-actions"><div class="album-pagination"><button class="album-previous" type="button" aria-label="Previous photograph">${backIcon}</button><span class="album-position"></span><button class="album-next" type="button" aria-label="Next photograph">${backIcon}</button></div><div class="album-print-actions"><a class="album-download" download>Download <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a><button class="album-delete" type="button">Delete</button></div></div></div>`;
  host.append(dialog);
  const $=s=>dialog.querySelector(s),grid=$('.album-grid'),detail=$('.album-detail'),message=$('.album-message');
  let photos=[],unsaved=null,selected=null,url=null,scrollLeft=0,revision=0,deleteArmed=false,error='',loading=false;
  const date=p=>new Date(p.createdAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
  const number=n=>String(n).padStart(2,'0');
  function updateButton(){
    button.querySelector('span').textContent='Photos';
    button.setAttribute('aria-label',`Open Photos, ${photos.length} ${photos.length===1?'photograph':'photographs'}`);
    $('.album-total').textContent=number(photos.length);
  }
  function clearURL(){if(url)URL.revokeObjectURL(url);url=null;$('.album-full').removeAttribute('src');$('.album-download').removeAttribute('href');}
  function list(){
    selected=null;deleteArmed=false;revision++;clearURL();detail.hidden=true;grid.hidden=false;$('.album-back').hidden=true;$('.album-close').hidden=false;dialog.dataset.view='album';
    message.textContent=error;grid.replaceChildren();
    grid.setAttribute('aria-busy',String(loading));
    if(!photos.length&&!loading){
      const empty=document.createElement('div');empty.className='album-empty';
      empty.innerHTML='<h2>No photos</h2>';
      grid.append(empty);
    }
    photos.forEach((p,index)=>{
      const card=document.createElement('button');card.type='button';card.className='album-print';card.dataset.photoId=p.id;card.setAttribute('aria-label',`Open photograph ${index+1} from ${date(p)}${p.unsaved?', not saved':''}`);
      const img=document.createElement('img');img.src=p.thumbnail;img.alt=`Instant photograph from ${date(p)}`;img.loading='lazy';img.width=420;img.height=Math.round(420*p.height/p.width);
      card.append(img);card.onclick=()=>void show(p);grid.append(card);
    });
    grid.scrollLeft=scrollLeft;updateButton();
  }
  async function refresh(){
    loading=true;
    try{photos=await library.list();if(unsaved)photos.unshift(unsaved.photo);error=unsaved?'This print could not be saved locally. Download it before leaving.':'';}
    catch{error='Storage unavailable.';}
    finally{loading=false;updateButton();}
  }
  async function open(){
    if(dialog.open)return;loading=true;dialog.showModal();list();message.textContent='Loading…';$('#photo-gallery-title').focus({preventScroll:true});
    await refresh();if(dialog.open&&!selected)list();
  }
  function close(){revision++;clearURL();selected=null;dialog.close();button.focus({preventScroll:true});}
  async function show(photo){
    selected=photo;deleteArmed=false;const token=++revision;clearURL();scrollLeft=grid.scrollLeft;grid.hidden=true;detail.hidden=false;$('.album-back').hidden=false;$('.album-close').hidden=true;dialog.dataset.view='print';
    const index=photos.findIndex(p=>p.id===photo.id);$('.album-position').textContent=`${number(index+1)} / ${number(photos.length)}`;
    $('.album-previous').disabled=index<=0;$('.album-next').disabled=index<0||index>=photos.length-1;
    $('.album-delete').textContent=photo.unsaved?'Discard':'Delete';$('.album-delete').disabled=true;$('.album-download').hidden=true;message.textContent='Loading…';
    $('.album-back').focus({preventScroll:true});
    try{
      const blob=photo.unsaved?unsaved?.blob:await library.get(photo.id);if(token!==revision||!dialog.open)return;if(!blob)throw Error('Print unavailable');
      url=URL.createObjectURL(blob);$('.album-full').src=url;$('.album-full').alt=`Instant photograph ${index+1} from ${date(photo)}`;$('.album-download').href=url;$('.album-download').download=photo.filename;$('.album-download').hidden=false;$('.album-delete').disabled=false;
      message.textContent=photo.unsaved?'Unsaved photo.':'';
    }catch{if(token===revision)message.textContent='Photo unavailable.';}
  }
  function focusPrint(id){(Array.from(grid.children).find(card=>card.dataset.photoId===id)||grid.firstElementChild?.querySelector('button')||$('#photo-gallery-title')).focus({preventScroll:true});}
  function back(){if(selected){const id=selected.id;list();focusPrint(id);}else close();}
  function adjacent(offset){const index=photos.findIndex(p=>p.id===selected?.id),photo=photos[index+offset];if(selected&&photo)void show(photo);}
  dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
  dialog.addEventListener('keydown',e=>{if(selected&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){e.preventDefault();adjacent(e.code==='ArrowLeft'?-1:1);}});
  $('.album-back').onclick=back;$('.album-close').onclick=close;$('.album-previous').onclick=()=>adjacent(-1);$('.album-next').onclick=()=>adjacent(1);
  grid.addEventListener('scroll',()=>{if(!grid.hidden)scrollLeft=grid.scrollLeft;});
  grid.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||grid.scrollWidth<=grid.clientWidth)return;
    e.preventDefault();grid.scrollLeft+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?grid.clientWidth:1);
  },{passive:false});
  $('.album-delete').onclick=async()=>{
    if(!selected)return;if(!deleteArmed){deleteArmed=true;$('.album-delete').textContent='Delete?' ;return;}
    const deleting=selected;$('.album-delete').disabled=true;
    try{if(deleting.unsaved)unsaved=null;else await library.remove(deleting.id);await refresh();if(dialog.open){list();focusPrint(deleting.id);}}
    catch{message.textContent='Delete failed.';$('.album-delete').disabled=false;}
  };
  window.addEventListener('storage',e=>{if(e.key==='everwild.instant-photos.v1'&&!loading)void refresh().then(()=>{if(dialog.open&&!selected)list();});});
  button.onclick=()=>void open();void refresh();
  $('.album-download').addEventListener('click',()=>{if(selected?.unsaved&&unsaved)unsaved.downloaded=true;});
  return{
    async add(photo,blob){
      try{photos=await library.save(photo,blob);unsaved=null;error='';updateButton();return true;}
      catch{unsaved={photo:{...photo,unsaved:true},blob};photos=[unsaved.photo,...photos.filter(p=>!p.unsaved)];error='Storage unavailable. Download this photo.';updateButton();onStatus(error);return false;}
    },
    open,close,back,get canCapture(){return !unsaved||unsaved.downloaded;},get openState(){return dialog.open;},get state(){return{open:dialog.open,count:photos.length,saved:photos.filter(p=>!p.unsaved).length,selected:selected?.id||null};},
  };
}
