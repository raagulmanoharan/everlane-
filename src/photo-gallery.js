import {createPhotoLibrary} from './photo-library.js';

/** Local, modal print collection. Only thumbnails are resident until a print opens. */
export function createPhotoGallery({host,button,onStatus=()=>{}}){
  const library=createPhotoLibrary(),dialog=document.createElement('dialog');dialog.className='photo-gallery';
  dialog.setAttribute('aria-labelledby','photo-gallery-title');
  dialog.innerHTML=`<div class="album-head"><button class="album-back" aria-label="Return to camera">← <span>Camera</span></button><div><small>WAYFARER / FIELD NOTES</small><h1 id="photo-gallery-title">Your photographs</h1></div><span class="album-count"></span></div>
    <p class="album-message" role="status"></p><div class="album-grid"></div><div class="album-detail" hidden><img class="album-full" alt="Selected instant photograph"><div class="album-actions"><a class="album-download" download>Download print ↗</a><button class="album-delete">Delete</button></div></div>
    <footer class="album-foot"><span>Kept on this browser · clearing site data removes your collection</span><span class="album-pages"><button class="album-prev">←</button><span></span><button class="album-next">→</button></span><span>ESC · BACK</span></footer>`;
  host.append(dialog);
  const $=s=>dialog.querySelector(s),grid=$('.album-grid'),detail=$('.album-detail'),message=$('.album-message');
  let photos=[],unsaved=null,selected=null,url=null,page=0,revision=0,deleteArmed=false,error='',loading=false;
  const pageSize=24;
  const date=p=>new Date(p.createdAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
  function updateButton(){button.querySelector('span').textContent=photos.length?`Gallery · ${photos.length}`:'Gallery';}
  function clearURL(){if(url)URL.revokeObjectURL(url);url=null;$('.album-full').removeAttribute('src');$('.album-download').removeAttribute('href');}
  function list(){
    selected=null;deleteArmed=false;revision++;clearURL();detail.hidden=true;grid.hidden=false;
    $('.album-back span').textContent='Camera';$('.album-back').setAttribute('aria-label','Return to camera');
    $('.album-count').textContent=`${photos.length} ${photos.length===1?'photograph':'photographs'}`;
    message.textContent=error||(photos.length?'':'Your first photograph is waiting. Return to the camera and press Space.');
    grid.replaceChildren();page=Math.min(page,Math.max(0,Math.ceil(photos.length/pageSize)-1));
    photos.slice(page*pageSize,(page+1)*pageSize).forEach((p,i)=>{
      const card=document.createElement('button');card.className='album-print';card.style.setProperty('--tilt',`${((i*7)%5-2)*.65}deg`);card.setAttribute('aria-label',`Open photograph from ${date(p)}${p.unsaved?', not saved':''}`);
      const img=document.createElement('img');img.src=p.thumbnail;img.alt=`Instant photograph from ${date(p)}`;img.loading='lazy';img.width=420;img.height=Math.round(420*p.height/p.width);
      const caption=document.createElement('span');caption.textContent=p.unsaved?'Not saved · download to keep':date(p);card.append(img,caption);card.onclick=()=>void show(p);grid.append(card);
    });
    $('.album-pages').hidden=photos.length<=pageSize;$('.album-pages span').textContent=`${page+1} / ${Math.max(1,Math.ceil(photos.length/pageSize))}`;$('.album-prev').disabled=page===0;$('.album-next').disabled=(page+1)*pageSize>=photos.length;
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
    selected=photo;deleteArmed=false;const token=++revision;clearURL();grid.hidden=true;detail.hidden=false;$('.album-pages').hidden=true;
    $('.album-back span').textContent='All photographs';$('.album-back').setAttribute('aria-label','Back to all photographs');$('.album-delete').textContent=photo.unsaved?'Discard':'Delete';$('.album-delete').disabled=true;$('.album-download').hidden=true;message.textContent='Opening print…';
    try{
      const blob=photo.unsaved?unsaved?.blob:await library.get(photo.id);if(token!==revision||!dialog.open)return;if(!blob)throw Error('Print unavailable');
      url=URL.createObjectURL(blob);$('.album-full').src=url;$('.album-download').href=url;$('.album-download').download=photo.filename;$('.album-download').hidden=false;$('.album-delete').disabled=false;
      message.textContent=photo.unsaved?'Not saved on this browser · download to keep this print':`${date(photo)} · ${photo.width} × ${photo.height}`;
    }catch{if(token===revision)message.textContent='This print could not be opened. Return to your photographs and try again.';}
  }
  function back(){if(selected){list();$('.album-back').focus();}else close();}
  dialog.addEventListener('cancel',e=>{e.preventDefault();back();});$('.album-back').onclick=back;
  $('.album-prev').onclick=()=>{page--;list();};$('.album-next').onclick=()=>{page++;list();};
  $('.album-delete').onclick=async()=>{
    if(!selected)return;if(!deleteArmed){deleteArmed=true;$('.album-delete').textContent='Delete this print?';return;}
    const deleting=selected;$('.album-delete').disabled=true;
    try{if(deleting.unsaved)unsaved=null;else await library.remove(deleting.id);await refresh();if(dialog.open){list();$('.album-back').focus();}}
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
