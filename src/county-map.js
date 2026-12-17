import {COUNTY} from './county-config.js';
import {mapRoads} from './map-roads.js';
import {createMapChart,destinations} from './map-chart.js';
import {offset,ground,unproject,mapElevation,northing} from './map-projection.js';
import {createRoutePlanner,traceRoute} from './county-route-planner.js';
import {mapPin,distanceLabel,routeGuide,turnNudge} from './route-guidance.js';
import './county-map.css';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const metres=n=>n>=1000?(n/1000)+' km':n+' m';

export function createCountyMap({world,menu,hud,showMap,position,discovered,heading}){
  const atlas=world.county,b=COUNTY.bounds;
  const root=menu.querySelector('[data-menu-panel="map"]');
  root.className='county-map';
  root.innerHTML=`<div class="chart-area">
    <canvas tabindex="0" aria-label="Mere County. Select a road or a model for directions. Drag or use WASD to pan, scroll to zoom. Left and right browse places. Enter routes to the highlighted place. E marks the crosshair."></canvas>
    <div class="chart-cross" hidden></div>
    <nav class="chart-browser" aria-label="Browse destinations">
      <button type="button" data-map="prev" aria-label="Previous place" title="Previous place (←)"><svg viewBox="0 0 20 20"><path d="m12 4-6 6 6 6"/></svg></button>
      <button type="button" data-map="visit">
        <span class="place-name" aria-live="polite"></span>
        <span class="place-distance"></span>
        <svg viewBox="0 0 24 24"><path d="M5 20v-8q0-5 5-5h10m-5-5 5 5-5 5"/></svg>
      </button>
      <button type="button" data-map="clear" hidden aria-label="Clear route" title="Clear route (Backspace)"><svg viewBox="0 0 20 20"><path d="m5 5 10 10M5 15 15 5"/></svg></button>
      <button type="button" data-map="next" aria-label="Next place" title="Next place (→)"><svg viewBox="0 0 20 20"><path d="m8 4 6 6-6 6"/></svg></button>
    </nav>
    <p class="route-status" role="status"></p>
    <div class="county-map-controls">
      <button type="button" data-map="in" aria-label="Zoom in" title="Zoom in (+)">+</button>
      <button type="button" data-map="out" aria-label="Zoom out" title="Zoom out (−)">−</button>
      <button type="button" data-map="car" aria-label="Return to car" title="Return to car (R)"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg></button>
      <button type="button" data-map="home" aria-label="Whole county" title="Whole county (Home)"><svg viewBox="0 0 24 24"><path d="M8 3H3v5M16 3h5v5M3 16v5h5m8 0h5v-5"/></svg></button>
      <button type="button" data-map="fit" aria-label="Show full route" title="Show full route" hidden><svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M9 18h9a3 3 0 0 0 0-6H6a3 3 0 0 1 0-6h9"/></svg></button>
    </div>
    <div class="chart-north" aria-hidden="true"><b>N</b><i></i></div>
    <div class="chart-ruler"></div>
  </div>`;
  const $=selector=>root.querySelector(selector);
  const canvas=$('canvas'),area=$('.chart-area'),ruler=$('.chart-ruler'),status=$('.route-status');
  const cross=$('.chart-cross'),pointers=new Map();
  const directory=document.createElement('div');
  directory.className='map-places';
  menu.querySelector('.field-guide-host').after(directory);
  const cue=document.createElement('output');
  cue.className='county-turn';
  cue.innerHTML='<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M9 32V20Q9 12 17 12H33M24 3L33 12 24 21"/></svg><span></span>';
  hud.append(cue);
  const distance=cue.querySelector('span');
  const view={width:0,height:0,x:0,z:0,scale:1,angle:0,tilt:1,regional:true};
  let paths,paint,places=[],hits=[],planner,hover=null;
  let route=null,destination=null,proposal=null,guide=null,job=null,nudge;
  let opened=false,mode='county',dragged=false,frame=0,minimum=.006;
  let missed=0,lastQuery=-Infinity,focus=null;
  const visit=$('[data-map="visit"]');

  function prepare(){
    if(paths)return;
    const sites=world.authored().all();
    places=destinations(atlas,sites);
    paths=mapRoads(atlas,sites);
    paint=createMapChart(world,paths,schedule);
    fetch('/assets/relief/projection.bin').then(r=>r.arrayBuffer()).then(data=>{
      view.rise=mapElevation(new Uint8Array(data));schedule();
    }).catch(()=>{status.textContent='Terrain data unavailable. Reopen the game to reload.';});
  }
  function schedule(){
    if(opened&&!frame)frame=requestAnimationFrame(draw);
  }
  function draw(){
    frame=0;
    if(!opened||!view.width||!view.height)return;
    view.x=clamp(view.x,b.minX,b.maxX);view.z=clamp(view.z,b.minZ,b.maxZ);
    hits=paint(canvas,view,{position,heading:heading(),route,proposal,places,hover,focus:focus?.id});
    cross.hidden=mode!=='pan';
    $('.chart-north i').style.transform='rotate('+Math.atan2(Math.sin(view.angle),view.tilt*Math.cos(view.angle))+'rad)';
    const span=110/view.scale,base=10**Math.floor(Math.log10(span));
    const length=(span>=5*base?5:span>=2*base?2:1)*base;
    ruler.style.width=(view.scale*length)+'px';ruler.textContent=metres(length);
    $('[data-map="in"]').disabled=view.scale>=2;
    $('[data-map="out"]').disabled=view.scale<=minimum;
  }
  function localAngle(){
    for(const p of places)if(Math.hypot(p.x-position.x,p.z-position.z)<1450){
      if(p.id==='north_observatory')return -122*Math.PI/180;
      if(p.id==='keeper_pier')return 108*Math.PI/180;
    }
    return 0;
  }
  function car(){
    mode='car';view.regional=false;view.x=position.x;view.z=position.z;view.angle=localAngle();view.tilt=.8;
    view.scale=clamp(Math.min(view.height/1250,view.width/2220),.16,.95);schedule();
  }
  function resize(){
    if(!opened)return;
    view.width=area.clientWidth;view.height=area.clientHeight;
    if(!view.width||!view.height)return;
    minimum=Math.min(view.width/(b.maxX-b.minX),view.height/((b.maxZ-b.minZ)*.34));
    if(mode==='county')county();
    else if(mode==='car')car();
    else if(mode==='route')fit();
    else{view.scale=Math.max(view.scale,minimum);schedule();}
  }
  const observer=new ResizeObserver(resize);observer.observe(area);
  function county(){
    mode='county';view.regional=true;view.x=(b.maxX+b.minX)/2;view.z=(b.maxZ+b.minZ)/2;
    view.angle=0;view.tilt=Math.min(1,view.height/((b.maxZ-b.minZ)*minimum));
    view.scale=minimum;schedule();
  }
  function fit(){
    if(!route)return;
    // Include the road's outer bends even when both ends are on one hill.
    if(route.metres>9500){county();return;}
    mode='route';view.regional=false;
    view.angle=route.metres<4500?localAngle():0;
    view.tilt=route.metres<4500?.80:.65;
    let left=0,right=0,top=0,bottom=0;
    const include=(x,y)=>{
      const [u,v]=offset(view,x-position.x,-y-position.z);
      left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);
    };
    traceRoute({moveTo:include,lineTo:include},route);
    const approach=destination.id==='north_observatory'&&route.metres>1500&&view.angle!==0;
    const ceiling=approach?Math.min(.86,view.width/2120):.86;
    view.scale=clamp(Math.min(view.width*.49/Math.max(1,right-left),view.height*.5/Math.max(1,bottom-top)),minimum,ceiling);
    const d=ground(view,(left+right)/2-view.width*.04/view.scale,(top+bottom)/2);
    view.x=position.x+d.x;view.z=position.z+d.z;schedule();
  }
  function describe(){
    const active=route&&!focus;
    const label=(active?destination:focus)?.id==='keeper_pier'?'Mere Lantern Lighthouse':
      active?route.name:focus?.name||'Browse places';
    $('.place-name').textContent=label;
    $('.place-distance').textContent=active?distanceLabel(route.metres):'';
    visit.title=active?'Show route':focus?'Set route to '+label:'Browse places';
    visit.setAttribute('aria-label',visit.title);
    visit.classList.toggle('following',!!active);
    $('[data-map="clear"]').hidden=$('[data-map="fit"]').hidden=!route;
  }
  function closest(){
    const gap=p=>Math.hypot(p.x-position.x,p.z-position.z);
    return places.filter(p=>p.site).reduce((a,b)=>gap(a)<gap(b)?a:b);
  }
  function browse(delta){
    // Preserve the Places order while cycling. An existing route only
    // changes when the driver deliberately commits a new place.
    const id=focus?.id||destination?.id;
    const index=places.findIndex(p=>p.id===id);
    focus=index===-1?closest():places[(index+delta+places.length)%places.length];
    hover=proposal=null;status.textContent='';
    county();describe();
  }
  function choose(){
    if(focus)pin(focus,true);
    else if(route)fit();
    else browse(0);
  }
  function showCue(hint){
    if(!hint){if(cue.dataset.side){delete cue.dataset.side;cue.removeAttribute('aria-label');}return;}
    cue.dataset.side=hint.side;
    cue.setAttribute('aria-label','Turn '+hint.side+' '+hint.distance);
    if(distance.textContent!==hint.distance)distance.textContent=hint.distance;
  }
  function install(target,result){
    destination=target;route=result;focus=hover=null;guide=result?routeGuide(result):null;
    job=proposal=null;missed=0;lastQuery=-Infinity;
    nudge=route?turnNudge():null;showCue(null);status.textContent='';
    if(!route&&mode==='route')mode='fixed';
    if(opened){describe();schedule();}
  }
  function pin(target,frameRoute=false){
    planner??=createRoutePlanner(atlas,paths);
    let hit=target;
    if(!target.section){
      const candidate=mapPin(planner,atlas,target,view.scale);
      if(candidate.error){proposal=null;status.textContent=candidate.error;schedule();return;}
      hit=candidate.hit;
      if(candidate.confirm&&!(proposal?.section===hit.section&&Math.abs(proposal.s-hit.s)<12)){
        proposal=hit;
        status.textContent=hit.section.name+' · '+Math.round(hit.offset)+' m away. Select again to confirm.';
        schedule();return;
      }
    }
    const result=planner(position,hit);
    if(!result){
      proposal=null;status.textContent='No continuous route from here. Choose another road.';schedule();return;
    }
    if(result.metres<10){
      install(null,null);status.textContent='You are here.';return;
    }
    if(target.name)result.name=target.name;
    install({...hit,id:target.id,name:result.name},result);
    if(frameRoute)fit();
  }
  function setPanel(panel){
    opened=panel==='map';pointers.clear();proposal=hover=null;showCue(null);
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    if(!opened){
      if(panel==='field-guide'){
        prepare();
        directory.innerHTML='<h3>Scenic destinations</h3>';
        const found=new Set(discovered());
        for(const p of places.filter(p=>!found.has(p.id))){
          const button=document.createElement('button');
          button.type='button';button.dataset.mapPlace=p.id;
          const title=document.createElement('span');title.textContent=p.name;
          button.append(title,'Set route →');directory.append(button);
        }
      }
      return;
    }
    prepare();mode='county';resize();
    focus=destination?null:closest();
    status.textContent='';
    if(destination)pin(destination);
    describe();schedule();canvas.focus({preventScroll:true});
  }
  function update(hidden,speed=0){
    if(!guide)return;
    if(hidden||hud.inert){showCue(null);return;}
    const now=performance.now();
    if(job){
      const end=now+1;
      do{
        const step=job.next();
        if(step.done){
          if(step.value)install(destination,{...step.value,name:destination.name});
          else{job=null;missed=-15;}
          break;
        }
      }while(performance.now()<end);
      return;
    }
    if(now-lastQuery<165)return;
    lastQuery=now;
    const next=guide(position);
    if(next.arrived){install(null,null);return;}
    if(next.lost){
      showCue(null);
      if(++missed>=5)job=planner.search({...position},destination,90);
    }else{
      missed=0;
      showCue(nudge(next,speed,now));
    }
  }

  function zoom(next,from=[view.width/2,view.height/2],to=from){
    const at=unproject(view,...from);
    if(hover){hover=null;canvas.style.cursor='';}
    if(next<=minimum&&next<view.scale){county();return;}
    view.scale=clamp(next,minimum,2);
    view.regional=view.scale<.10;
    if(view.regional)view.angle=0;
    view.tilt=view.regional?Math.min(.82,view.height/((b.maxZ-b.minZ)*minimum)+.09*Math.log2(view.scale/minimum)):.8;
    const delta=ground(view,(to[0]-view.width/2)/view.scale,(to[1]-view.height/2)/view.scale);
    view.x=at.x-delta.x;view.z=northing(view,at.x,at.z)-delta.z;
    mode='pan';schedule();
  }
  function coords(e){
    const r=canvas.getBoundingClientRect();
    // The game's landscape surface is rotated by CSS on a portrait display.
    const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
    return matchMedia('(orientation: portrait)').matches?[v*view.width,(1-u)*view.height]:[u*view.width,v*view.height];
  }
  function hitAt([u,v]){
    return hits.find(h=>Math.abs(h.x-u)<=h.a&&Math.abs(h.y-v)<=h.d)?.place;
  }
  function select(point){
    const place=hitAt(point);
    pin(place||unproject(view,...point),!!place);
  }
  canvas.addEventListener('pointerleave',()=>{if(hover){hover=null;canvas.style.cursor='';schedule();}});
  function gesture(){
    const [a,b]=pointers.values();
    if(!b)return {center:a,size:1};
    return {center:[(a[0]+b[0])/2,(a[1]+b[1])/2],size:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))};
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.height:1);
    zoom(view.scale*Math.exp(-delta*(e.ctrlKey?.012:.0018)),coords(e));
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.focus({preventScroll:true});
    pointers.set(e.pointerId,coords(e));dragged=pointers.size>1;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)){
      const id=hitAt(coords(e))?.id;
      if(id!==hover){hover=id;canvas.style.cursor=id?'pointer':'';schedule();}
      return;
    }
    const to=coords(e),before=gesture();
    if(!dragged&&Math.hypot(to[0]-before.center[0],to[1]-before.center[1])<4)return;
    dragged=true;
    pointers.set(e.pointerId,to);
    const after=gesture();zoom(view.scale*after.size/before.size,before.center,after.center);
  });
  canvas.addEventListener('pointerup',e=>{
    if(pointers.delete(e.pointerId)&&!dragged)select(coords(e));
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('contextmenu',e=>{e.preventDefault();install(null,null);});
  canvas.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      if(!e.repeat)browse(e.key==='ArrowLeft'?-1:1);
      return;
    }
    const key=({KeyW:'ArrowUp',KeyA:'ArrowLeft',KeyS:'ArrowDown',KeyD:'ArrowRight'})[e.code]||e.key;
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(directions[key]){
      const [u,v]=directions[key],d=ground(view,u*72/view.scale,v*72/view.scale);
      view.x+=d.x;view.z+=d.z;mode='pan';schedule();
    }else if(e.key==='Enter'&&mode!=='pan'){
      if(!e.repeat)choose();
    }else if(e.key==='Enter'||e.code==='KeyE'){if(!e.repeat)select([view.width/2,view.height/2]);}
    else if(e.key==='+'||e.key==='=')zoom(view.scale*1.4);
    else if(e.key==='-')zoom(view.scale/1.4);
    else if(e.code==='KeyR')car();
    else if(e.key==='Home')county();
    else if(e.key==='Delete'||e.key==='Backspace')install(null,null);
    else return;
    e.preventDefault();
  });
  root.addEventListener('click',e=>{
    const action=e.target.closest('[data-map]')?.dataset.map;
    if(!action)return;
    if(action==='clear')install(null,null);
    if(action==='next'||action==='prev')browse(action==='next'?1:-1);
    if(action==='visit')choose();
    if(action==='fit')fit();
    if(action==='in'||action==='out')zoom(view.scale*(action==='in'?1.6:1/1.6));
    if(action==='home')county();
    if(action==='car')car();
    canvas.focus({preventScroll:true});
  });
  function choosePlace(e){
    const id=e.target.closest('[data-map-place]')?.dataset.mapPlace;
    if(!id)return;
    showMap();
    const place=places.find(p=>p.id===id);
    if(place)pin(place,true);
  }
  menu.addEventListener('click',choosePlace);
  return {setPanel,update,
    get state(){const {rise,...camera}=view;return {opened,view:camera,surveyReady:!!rise,player:{x:position.x,z:position.z,heading:heading()},
      route:route&&{name:route.name,metres:route.metres,x:route.x,z:route.z},mode,focus:focus?.id||null,cue:cue.dataset.side||null,models:new Set(hits.filter(h=>h.place.site).map(h=>h.place.id)).size};},
    dispose(){
      observer.disconnect();cancelAnimationFrame(frame);
      menu.removeEventListener('click',choosePlace);cue.remove();directory.remove();root.replaceChildren();
    }
  };
}
