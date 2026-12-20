import {COUNTY} from './county-config.js';
import {mapRoads} from './map-roads.js';
import {createMapChart,createDrivingMap,destinations} from './map-chart.js';
import {project,unproject,mapElevation} from './map-projection.js';
import {createRoutePlanner} from './county-route-planner.js';
import {mapPin,distanceLabel,routeGuide,turnNudge} from './route-guidance.js';
import './county-map.css';

const metres=n=>n>=1000?(n/1000)+' km':n+' m';

export function createCountyMap({world,menu,hud,showMap,position,discovered,heading,facing,knowledge}){
  const atlas=world.county,b=COUNTY.bounds;
  const root=menu.querySelector('[data-menu-panel="map"]');
  root.className='county-map';
  root.innerHTML=`<div class="chart-area">
    <canvas tabindex="0" aria-label="Mere County. Your car is marked “You”. Select a road or landmark for directions. Left and right browse places. Enter sets a route from your car."></canvas>
    <span class="chart-driver" hidden aria-label="Your car">You</span>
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
    <div class="chart-north" aria-hidden="true"><b>N</b><i></i></div>
    <div class="chart-ruler"></div>
  </div>`;
  const $=selector=>root.querySelector(selector);
  const canvas=$('canvas'),area=$('.chart-area'),ruler=$('.chart-ruler'),status=$('.route-status');
  if(knowledge)canvas.setAttribute('aria-label','Mere County. Your car is marked “You”. Select a road you’ve driven or a place you’ve visited for directions. Left and right browse places. Enter sets a route.');
  const driver=$('.chart-driver'),browser=$('.chart-browser'),pointers=new Map();
  const directory=document.createElement('div');
  directory.className='map-places';
  menu.querySelector('.field-guide-host').after(directory);
  const cue=document.createElement('output');
  cue.className='county-turn';
  const local=document.createElement('canvas');
  local.className='driving-map';local.hidden=true;
  local.setAttribute('aria-label','Nearby roads, with your direction of travel up');
  hud.append(cue,local);
  let driveMap;
  let turn=null;
  const view={width:0,height:0,x:0,z:0,scale:1,angle:0,tilt:1,regional:true};
  let paths,paint,catalogue,places=[],labels=[],hits=[],planner,hover=null,revision,opacity;
  let route=null,destination=null,proposal=null,guide=null,job=null,nudge;
  let opened=false,dragged=false,frame=0,parked,surveyPending=true;
  const carPose=()=>({x:position.x,y:position.y,z:position.z,heading:heading()});
  let missed=0,lastQuery=-Infinity,focus=null,request=0;
  const visit=$('[data-map="visit"]');

  function prepareRoads(){
    if(paths)return;
    const sites=world.authored().all();
    catalogue=destinations(atlas,sites);
    // Narrative views read just their known station ranges from the atlas.
    // Only the locally engineered approaches need a second set of points.
    paths=mapRoads(atlas,sites,!!knowledge);
  }
  function refreshPlaces(){
    if(!knowledge){labels=places=catalogue;return;}
    revision=knowledge.revision;
    opacity=knowledge.sourceOpacity;
    labels=catalogue.filter(p=>knowledge.level(p.id)>=2);
    places=labels.filter(p=>knowledge.visited(p.id));
    if(focus&&!places.includes(focus))focus=null;
    if(destination?.id&&!knowledge.visited(destination.id))install(null,null);
    proposal=hover=null;hits=[];
    canvas.style.cursor='';
  }
  function prepare(){
    if(paint)return;
    prepareRoads();
    paint=createMapChart(world,paths,schedule,knowledge);
    canvas.setAttribute('aria-busy','true');
    fetch('/assets/relief/projection.bin').then(r=>r.arrayBuffer()).then(data=>{
      view.rise=mapElevation(new Uint8Array(data));
    }).catch(()=>{status.textContent='Terrain data unavailable. Reopen the game to reload.';})
      .finally(()=>{surveyPending=false;canvas.removeAttribute('aria-busy');schedule();});
  }
  function schedule(){
    if(opened&&!frame)frame=requestAnimationFrame(draw);
  }
  function draw(){
    frame=0;
    // Don't show a temporary flat-map position before the relief is ready.
    if(!opened||surveyPending||paint.pending()||!view.width||!view.height)return;
    parked=carPose();
    hits=paint(canvas,view,{position:parked,heading:parked.heading,route,proposal,places:labels,hover,focus:focus?.id});
    const [x,y]=project(view,parked.x,parked.z);
    driver.hidden=false;
    driver.style.left=x+'px';driver.style.top=y+'px';
    // Keep the marker anchored. When it is behind the place selector,
    // lift only that control, independent of the selected name's width.
    const low=y>view.height-94;
    driver.classList.toggle('below',y<view.height*.34||low&&y<view.height-45);
    driver.classList.toggle('left-edge',x<70);
    driver.classList.toggle('beside',y>=view.height-45);
    browser.style.bottom=low&&x<480?'calc(100% - '+y+'px + 19px)':'';
    area.classList.toggle('near-scale',low&&x>view.width-175);
    const span=110/view.scale,base=10**Math.floor(Math.log10(span));
    const length=(span>=5*base?5:span>=2*base?2:1)*base;
    ruler.style.width=(view.scale*length)+'px';ruler.textContent=metres(length);
  }
  // North remains fixed. The narrative projection fits the known extent on
  // opening the map. Browsing, gestures and routing never move the camera.
  function resize(){
    if(!opened)return;
    view.width=area.clientWidth;view.height=area.clientHeight;
    if(!view.width||!view.height)return;
    if(!knowledge){
      view.x=(b.minX+b.maxX)/2;view.z=(b.minZ+b.maxZ)/2;
      view.scale=Math.min(view.width/(b.maxX-b.minX),view.height/((b.maxZ-b.minZ)*.34));
      view.tilt=Math.min(1,view.height/((b.maxZ-b.minZ)*view.scale));
    }
    schedule();
  }
  const observer=new ResizeObserver(resize);observer.observe(area);
  function describe(){
    const active=route&&!focus;
    browser.hidden=!places.length&&!route;
    $('[data-map="prev"]').hidden=$('[data-map="next"]').hidden=places.length<2;
    const label=!knowledge&&(active?destination:focus)?.id==='keeper_pier'?'Mere Lantern Lighthouse':
      active?route.name:focus?.name||'Browse places';
    $('.place-name').textContent=label;
    $('.place-distance').textContent=active&&!knowledge?distanceLabel(route.metres):'';
    visit.title=active?'Refresh route from your car':focus?'Set route to '+label:'Browse places';
    visit.setAttribute('aria-label',visit.title);
    visit.classList.toggle('following',!!active);
    $('[data-map="clear"]').hidden=!route;
  }
  function closest(){
    const gap=p=>Math.hypot(p.x-parked.x,p.z-parked.z);
    return places.filter(p=>knowledge||p.site).reduce((a,b)=>!a||gap(a)>gap(b)?b:a,null);
  }
  function browse(delta){
    if(!places.length)return;
    request++;
    // Preserve the Places order while cycling. An existing route only
    // changes when the driver deliberately commits a new place.
    const id=focus?.id||destination?.id;
    const index=places.findIndex(p=>p.id===id);
    focus=index===-1?closest():places[(index+delta+places.length)%places.length];
    hover=proposal=null;status.textContent='';
    describe();schedule();
  }
  function choose(){
    if(focus)pin(focus);
    else if(route)pin(destination);
    else browse(0);
  }
  function showCue(hint){
    if(turn?.at===hint?.at&&turn?.side===hint?.side)return;
    turn=hint;
    // The scene carries the entire visual. Announce the direction just once.
    cue.textContent=turn?'Turn '+turn.side:'';
  }
  function install(target,result){
    request++;
    destination=target;route=result;focus=hover=null;guide=result?routeGuide(result):null;
    job=proposal=null;missed=0;lastQuery=-Infinity;
    nudge=route?turnNudge():null;showCue(null);status.textContent='';
    if(opened){describe();schedule();}
  }
  async function pin(target){
    if(knowledge&&target.id&&!knowledge.visited(target.id))return;
    const ticket=++request,current=()=>request===ticket;
    planner??=createRoutePlanner(atlas,paths,knowledge);
    let hit=target;
    if(!target.section){
      const candidate=mapPin(planner,atlas,target,view.scale);
      if(candidate.error){proposal=null;status.textContent=candidate.error;schedule();return;}
      hit=candidate.hit;
      if(candidate.confirm&&!(proposal?.section===hit.section&&Math.abs(proposal.s-hit.s)<12)){
        proposal=hit;
        status.textContent=(knowledge?candidate.label:hit.section.name+' · '+Math.round(hit.offset)+' m away')+'. Select again to confirm.';
        schedule();return;
      }
    }
    // A long cross-county request may yield to menu input. Discard it if
    // the driver cleared the route, browsed away or chose a different pin.
    const result=knowledge?await planner.planAsync(carPose(),hit,90,current):planner(carPose(),hit,90);
    if(!current())return;
    if(!result){
      if(target===destination)install(null,null);
      proposal=null;status.textContent='No continuous route from here. Choose another road.';schedule();return;
    }
    if(result.metres<10){
      install(null,null);status.textContent='You are here.';return;
    }
    if(target.name&&(!knowledge||target.id))result.name=target.name;
    install({...hit,id:target.id,name:result.name},result);
  }
  function setPanel(panel){
    opened=panel==='map';pointers.clear();proposal=hover=null;showCue(null);
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    driver.hidden=true;
    if(opened)local.hidden=true;
    if(!opened){
      if(panel==='field-guide'){
        prepareRoads();refreshPlaces();
        directory.replaceChildren();
        if(knowledge){
          directory.innerHTML='<h2>Places</h2>';
          if(!places.length)directory.insertAdjacentHTML('beforeend','<p>Places you visit will appear here.</p>');
        }
        const found=knowledge?null:new Set(discovered());
        for(const p of places){
          if(found?.has(p.id))continue;
          if(!directory.children.length)directory.innerHTML='<h3>Scenic destinations</h3>';
          const button=document.createElement('button');
          button.type='button';button.dataset.mapPlace=p.id;
          const title=document.createElement('span');title.textContent=p.name;
          button.append(title,'Set route →');directory.append(button);
        }
      }
      return;
    }
    // Marker, switcher, field guide and road pins all share one paused car.
    parked=carPose();
    prepare();refreshPlaces();resize();
    focus=destination?null:closest();
    status.textContent='';
    // Discard any pending search from a previous drive before recomputing.
    job=null;
    if(destination)pin(destination);
    describe();schedule();canvas.focus({preventScroll:true});
  }
  function update(hidden,speed=0){
    // Refresh after a relocation even when the menu owns the frame.
    const changed=opened&&knowledge&&(revision!==knowledge.revision||opacity!==knowledge.sourceOpacity);
    if(changed){refreshPlaces();describe();}
    if(opened&&(changed||position.x!==parked.x||position.z!==parked.z||heading()!==parked.heading)){
      parked=carPose();
      if(destination)pin(destination);
      schedule();
    }
    const hide=opened||hidden||hud.inert;
    if(local.hidden!==hide)local.hidden=hide;
    if(hide){showCue(null);return;}
    const now=performance.now();
    if(!driveMap){
      prepareRoads();
      driveMap=createDrivingMap(local,world,paths,knowledge);
    }
    driveMap(position,heading(),route,now,facing);
    if(!guide)return;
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
    if(surveyPending||driver.hidden)return;
    const place=hitAt(point);
    pin(place||unproject(view,...point));
  }
  canvas.addEventListener('pointerleave',()=>{if(hover){hover=null;canvas.style.cursor='';schedule();}});
  // A drag or a multi-touch gesture cancels the tap. Neither can reframe
  // the county or set a waypoint on release.
  area.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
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
    const start=pointers.get(e.pointerId),to=coords(e);
    if(Math.hypot(to[0]-start[0],to[1]-start[1])>=4)dragged=true;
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
    if(e.key==='Enter'){if(!e.repeat)choose();}
    else if(e.key==='Delete'||e.key==='Backspace')install(null,null);
    else return;
    e.preventDefault();
  });
  function chooseAction(e){
    const action=e.target.closest('[data-map]')?.dataset.map;
    if(!action)return;
    if(action==='clear')install(null,null);
    if(action==='next'||action==='prev')browse(action==='next'?1:-1);
    if(action==='visit')choose();
    canvas.focus({preventScroll:true});
  }
  root.addEventListener('click',chooseAction);
  function choosePlace(e){
    const id=e.target.closest('[data-map-place]')?.dataset.mapPlace;
    if(!id)return;
    showMap();
    const place=places.find(p=>p.id===id);
    if(place)pin(place);
  }
  menu.addEventListener('click',choosePlace);
  return {setPanel,update,
    get turn(){return turn;},
    get state(){const {rise,...camera}=view;return {opened,view:camera,surveyReady:!!rise,player:carPose(),
      route:route&&{id:destination.id,name:route.name,...(!knowledge&&{metres:route.metres}),
        x:route.x,z:route.z,origin:route.origin},
      mode:knowledge?'memory':'county',focus:focus?.id||null,cue:turn?.side||null,
      models:knowledge?0:new Set(hits.filter(h=>h.place.site).map(h=>h.place.id)).size};},
    dispose(){
      request++;opened=false;observer.disconnect();cancelAnimationFrame(frame);
      root.removeEventListener('click',chooseAction);
      menu.removeEventListener('click',choosePlace);cue.remove();local.remove();directory.remove();root.replaceChildren();
    }
  };
}
