import {captureLimits} from './render/runtime.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import * as THREE from 'three';
import { createInstantCamera,createPhotoFinder } from './photo-camera.js';
import {configureLocalView} from './render/local-view.js';
import { photoFov,finderFov,captureSize } from './photo-optics.js';
import {usageEvent} from './usage-analytics.js';
import { developInstantFilm } from './instant-film.js';
import { createPhotoGallery } from './photo-gallery.js';
import './ui-photography.css';

/** A seat prop, seated optical view, and bounded native-resolution still capture. */
export function createPhotography({renderer,scene,camera,cockpit,post,seed,onEnter,onExit,ready=async()=>{},canEnter=()=>true}){
  const {root,materials}=createInstantCamera();
  // Fit the prop to the uploaded seat rather than relying on a guessed cushion height.
  cockpit.cabin.updateMatrixWorld(true);
  const seatRay=new THREE.Raycaster(new THREE.Vector3(root.position.x,.84,root.position.z),new THREE.Vector3(0,-1,0),0,.65);
  const seat=seatRay.intersectObjects(cockpit.cabin.children,true).find(h=>h.object.name==='Vehicle_Body');
  if(seat)root.position.y=seat.point.y-.003;
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const ctx=shadowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,5,32,32,31);gradient.addColorStop(0,'rgba(0,0,0,.55)');gradient.addColorStop(.55,'rgba(0,0,0,.30)');gradient.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(.34,.28),new MeshBasicNodeMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));contact.rotation.x=-Math.PI/2;contact.position.set(0,.005,.025);contact.userData.photoIgnoreFocus=true;root.add(contact);cockpit.cabin.add(root);configureLocalView(root);
  const finder=createPhotoFinder(materials,scene.environment),ray=new THREE.Raycaster();
  let active=false,capturing=false,focusDistance=35,focalLength=35,fStop=5.6,lastCapture=null,shots=0,hover=false;
  const ui=document.createElement('section');ui.id='photography';ui.hidden=true;ui.setAttribute('aria-label','Instant camera');
  ui.innerHTML=`<button class="photo-gallery-button" type="button" aria-label="Open photos"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3h15v17H5zM2 6v17h15M8 6h9v9H8z"/></svg><span>Photos</span></button>
    <div class="photo-frame" aria-hidden="true"></div><button class="photo-put-down" type="button" aria-label="Put down instant camera"><span>Back</span></button><button class="photo-shutter" type="button" aria-label="Take photograph" title="Take photo · Space"></button><p class="photo-help" role="status" aria-live="polite"></p>
    <div class="photo-eject" hidden aria-hidden="true"><img alt=""></div><div class="photo-flash"></div>`;
  const app=document.getElementById('app');app.append(ui);
  const $=s=>ui.querySelector(s),prompt=document.createElement('button');prompt.id='camera-prompt';prompt.hidden=true;prompt.textContent='Camera';app.append(prompt);
  const frame=$('.photo-frame'),status=$('.photo-help'),preview=$('.photo-eject');
  let uiTimer,printTimer;ui.tabIndex=-1;
  function inform(text,duration=5000,visible=false){clearTimeout(uiTimer);status.textContent=text;status.classList.toggle('visible',visible);if(duration)uiTimer=setTimeout(()=>status.classList.remove('visible'),duration);}
  const gallery=createPhotoGallery({host:ui,button:$('.photo-gallery-button'),onStatus:text=>inform(text,0,true)});
  function sync(behindSeat=false){
    // From the distant rear chase camera this 10k-triangle prop sits
    // below the seat back. Bring it back for every closer view or cut.
    root.visible=!active&&!behindSeat;
    if(active){camera.fov=finderFov(focalLength);camera.updateProjectionMatrix();post.setPhoto({focusDistance,focalLength,fStop,finder:1,frame:finder.aperture});}
  }
  function resize(w,h){finder.resize(w,h);const r=finder.aperture;Object.assign(frame.style,{left:`${r.x*100}%`,top:`${r.y*100}%`,width:`${r.width*100}%`,height:`${r.height*100}%`});if(active)sync();}
  function enter(){if(active||capturing||!canEnter())return;onEnter();active=true;root.visible=false;ui.hidden=false;prompt.hidden=true;document.getElementById('app').classList.add('photo-active');const surface=renderer.domElement;resize(surface.clientWidth,surface.clientHeight);sync();ui.focus({preventScroll:true});}
  function exit(){if(!active||capturing)return;if(gallery.openState)gallery.close();active=false;root.visible=true;ui.hidden=true;clearTimeout(uiTimer);clearTimeout(printTimer);preview.hidden=true;post.setPhoto(null);document.getElementById('app').classList.remove('photo-active');onExit();renderer.domElement.focus({preventScroll:true});}
  function pick(ndc){if(!root.visible||active||capturing)return false;cockpit.cabin.updateMatrixWorld(true);camera.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);return ray.intersectObject(root,true).length>0;}
  function point(ndc){hover=pick(ndc);prompt.hidden=!hover;renderer.domElement.style.cursor=hover?'pointer':active?'crosshair':'';return hover;}
  function focusAt(ndc=new THREE.Vector2()){
    if(!active||capturing||gallery.openState)return false;
    const r=finder.aperture,u=(ndc.x+1)/2,v=(ndc.y+1)/2;if(u<r.x||u>r.x+r.width||v<r.y||v>r.y+r.height)return false;
    camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);ray.near=.35;ray.far=900;
    const meshes=[];scene.traverseVisible(o=>{if(!o.isMesh||o.userData.photoIgnoreFocus)return;const m=o.material;if(Array.isArray(m)||m.transparent||m.depthWrite===false||m.depthTest===false)return;meshes.push(o);});
    const hit=ray.intersectObjects(meshes,false)[0];
    const direction=camera.getWorldDirection(new THREE.Vector3());focusDistance=hit?THREE.MathUtils.clamp(hit.point.clone().sub(camera.position).dot(direction),.5,900):900;
    sync();finder.focus((u-r.x)/r.width,(v-r.y)/r.height);
    return true;
  }
  function zoom(delta){if(!active||capturing||gallery.openState)return;focalLength=THREE.MathUtils.clamp(focalLength+(delta>0?2:-2),28,85);sync();}
  let sound;
  function shutterSound(){try{sound??=new(window.AudioContext||window.webkitAudioContext)();void sound.resume();const time=sound.currentTime,buffer=sound.createBuffer(1,Math.floor(sound.sampleRate*.3),sound.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/sound.sampleRate;data[i]=(Math.random()*2-1)*Math.exp(-t*65)*.25+Math.sin(t*1250)*Math.exp(-t*14)*.018;}const source=sound.createBufferSource();source.buffer=buffer;source.connect(sound.destination);source.start(time);}catch{}}
  async function capture(){
    if(!active||capturing||gallery.openState)return null;
    if(!gallery.canCapture){inform("Save or delete the unsaved photo first.",0,true);return null;}
    capturing=true;ui.classList.add('photo-busy');$('.photo-gallery-button').disabled=true;$('.photo-put-down').disabled=true;$('.photo-shutter').disabled=true;ui.setAttribute('aria-busy','true');inform('Capturing…',0,true);shutterSound();
    const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio(),fov=camera.fov,aspect=camera.aspect;
    let pending;
    try{
      try{
        const limits=captureLimits(renderer),dimensions=captureSize(limits.texture,limits.renderbuffer);
        // Let the busy state paint before the one expensive still render.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        await ready();
        // Render genuine sensor pixels; CSS layout, quality adaptation and world state stay intact.
        renderer.setPixelRatio(1);renderer.setSize(dimensions.width,dimensions.height,false);post.resize(dimensions.width,dimensions.height,{nativePixels:true});
        camera.aspect=4/3;camera.fov=photoFov(focalLength);camera.updateProjectionMatrix();
        post.setPhoto({focusDistance,focalLength,fStop,finder:0,frame:{x:0,y:0,width:1,height:1}});post.render(0);
        if(renderer.backend.device)await renderer.backend.device.queue.onSubmittedWorkDone();
        pending=await new Promise((resolve,reject)=>renderer.domElement.toBlob(blob=>blob?resolve(blob):reject(Error('Unable to encode photograph')),'image/jpeg',.97));
      }finally{
        camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);post.resize(size.x,size.y);sync();
        // The normal animation loop redraws the finder. Rendering here again
        // could throw during restoration and strand the game in capture mode.
      }
      if(!pending)return null;
      inform('Saving…',0,true);

      const createdAt=Date.now(),developed=await developInstantFilm(pending,{createdAt,seed:createdAt});shots++;
      usageEvent('photo_taken');
      const filename=`everwild-instant-${String(seed).replace(/[^a-zA-Z0-9-]/g,'').slice(0,16)}-${createdAt}.jpg`;
      const {blob,thumbnail,...printSize}=developed;
      lastCapture={...printSize,bytes:blob.size,filename,focusDistance,focalLength,fStop,position:camera.position.toArray(),rotation:camera.quaternion.toArray(),seed};
      const saved=await gallery.add({id:crypto.randomUUID(),createdAt,filename,thumbnail,...printSize,focalLength,fStop,focusDistance,seed:String(seed)},blob);
      lastCapture.saved=saved;
      preview.querySelector('img').src=thumbnail;preview.hidden=false;clearTimeout(printTimer);
      ui.classList.remove('photo-fired');void ui.offsetWidth;ui.classList.add('photo-fired');printTimer=setTimeout(()=>{preview.hidden=true;},6200);
      if(saved)inform('Saved',2000);
      return lastCapture;
    }catch(error){inform('Photo failed. Try again.',0,true);console.error(error);return null;}
    finally{capturing=false;ui.classList.remove('photo-busy');$('.photo-gallery-button').disabled=false;$('.photo-put-down').disabled=false;$('.photo-shutter').disabled=false;ui.removeAttribute('aria-busy');if(Math.max(innerWidth,innerHeight)!==size.x||Math.min(innerWidth,innerHeight)!==size.y)window.dispatchEvent(new Event('resize'));}
  }
  prompt.addEventListener('click',enter);$('.photo-put-down').addEventListener('click',exit);$('.photo-shutter').addEventListener('click',()=>void capture());
  function key(e){
    if(!active){if(e.code==='KeyP'&&!e.repeat){e.preventDefault();enter();return true;}return false;}
    if(gallery.openState){if(e.code==='Escape'){e.preventDefault();if(!e.repeat)gallery.back();}return true;}
    if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)exit();return true;}
    if(e.target.closest?.('button,a,input,select'))return true;
    if(e.code==='Space'||e.code==='KeyF'){e.preventDefault();if(!e.repeat){if(e.code==='Space')void capture();else focusAt();}}
    return true;
  }
  function clearFrontSeat(behindDriver=false){
    // Rest on the level portion of the rear bench, lens forward. Leave
    // the strap clear of the seatback. P and picking still use this prop.
    root.position.set(behindDriver?.26:-.26,.488,.788);
    root.rotation.y=Math.PI-.06;
    if(hover){hover=false;prompt.hidden=true;renderer.domElement.style.cursor='';}
  }
  return {enter,exit,capture,focusAt,zoom,key,pick,point,resize,updateView:sync,clearFrontSeat,
    click(ndc){if(active)return focusAt(ndc);if(pick(ndc)){enter();return true;}return false;},
    render(){if(active&&!capturing)finder.render(renderer);},
    get active(){return active;},get capturing(){return capturing;},get galleryOpen(){return gallery.openState;},
    target(){const p=root.localToWorld(new THREE.Vector3(0,.11,.04)).project(camera);return p.toArray();},
    get state(){return{active,capturing,focusDistance,focalLength,fStop,shots,lastCapture,gallery:gallery.state,propPosition:root.position.toArray(),aperture:finder.aperture,finder:finder.state};},
  };
}
