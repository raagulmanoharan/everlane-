import {visitorStops,arrivalPaths} from './site-arrivals.js';
import {mapRoads} from './map-roads.js';
import {drivingStops} from './map-destinations.js';
import {frameCounty,createChartZoom} from './map-zoom.js';
import {createMapChart,createDrivingMap,destinations} from './map-chart.js';
import {project,unproject,mapElevation} from './map-projection.js';
import {createRoutePlanner} from './county-route-planner.js';
import {mapPin,distanceLabel,routeGuide,turnNudge} from './route-guidance.js';
import './county-map.css';
import './map-zoom.css';

const metres=n=>n>=1000?(n/1000)+' km':n+' m';

export function createCountyMap({world,menu,hud,showMap,position,discovered,heading,facing,knowledge}){
  const atlas=world.county;
  const root=menu.querySelector('[data-menu-panel="map"]');
  root.className='county-map';
  root.innerHTML=`<div class="chart-area">
    <canvas tabindex="0" aria-label="Mere County. Your car is marked “You”. Select a road or landmark for directions. Left and right browse places. Enter sets a route from your car."></canvas>
    <span class="chart-driver" hidden aria-label="Your car">You</span>
    <nav class="chart-browser" aria-label="Browse destinations" hidden>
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
  const touch=document.documentElement.dataset.device==='mobile';
  if(touch){
    canvas.setAttribute('aria-label','Mere County. Your car is marked “You”. '+
      (knowledge?'Tap a road you’ve driven or a place you’ve visited for directions.':'Tap a road or landmark for directions.'));
    // The memory chart reserves its own footer. The full county needs a
    // separate row on phones so the selector never covers a coastal turn.
    if(!knowledge)root.append(browser);
  }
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
  let paths,paint,catalogue,places=[],hits=[],planner,hover=null,revision,opacity;
  let route=null,destination=null,proposal=null,guide=null,job=null,nudge;
  let opened=false,dragged=false,frame=0,parked,surveyPending=true,release;
  const carPose=()=>({x:position.x,y:position.y,z:position.z,heading:heading()});
  let missed=0,lastQuery=-Infinity,focus=null,pending=null;
  const visit=$('[data-map="visit"]'),clear=$('[data-map="clear"]');
  const story=knowledge?.storyMap;
  const zoom=knowledge?null:createChartZoom({area,browser,view,canvas,position,
    changed(){hover=proposal=null;hits=[];schedule();},
    roads:()=>paths.concat(arrivalPaths(world)),target:()=>focus||destination});
  if(story)local.classList.add('story-map');
  const placesTab=story&&menu.querySelector('[data-menu-action="field-guide"]');
  const nextTab=placesTab?.nextElementSibling;
  if(story){
    // Keep the chart, including the local minimap, but don't propose the
    // next place or leave a keyboard/touch route planner behind the UI.
    browser.remove();
    // The pause bar cycles all attached tabs with arrow keys.
    placesTab?.remove();
    canvas.style.cursor='default';
    canvas.setAttribute('aria-label','Mere County. Roads you remember. Your car is marked “You”.');
  }

  function prepareRoads(){
    if(paths)return;
    const sites=world.authored().all();
    catalogue=knowledge?visitorStops(world,destinations(atlas,sites)):drivingStops(world,sites);
    // The archived field journal still indexes this landmark as the wharf.
    const lighthouse=!knowledge&&!discovered&&catalogue.find(p=>p.id==='keeper_pier');
    if(lighthouse)lighthouse.name='Mere Lantern Lighthouse';
    // Narrative views read just their known station ranges from the atlas.
    // Only the locally engineered approaches need a second set of points.
    paths=mapRoads(atlas,sites,!!knowledge);
  }
  function refreshPlaces(){
    if(!knowledge){places=catalogue;return;}
    revision=knowledge.revision;
    opacity=knowledge.sourceOpacity;
    if(story)return;
    places=catalogue.filter(p=>knowledge.visited(p.id));
    if(focus&&!places.includes(focus))focus=null;
    if(destination?.id&&!knowledge.visited(destination.id))install(null,null);
    proposal=hover=null;hits=[];
    canvas.style.cursor='';
  }
  function prepare(){
    if(paint)return;
    prepareRoads();
    paint=createMapChart(world,paths,schedule,knowledge,touch);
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
    zoom?.refresh();
    hits=paint(canvas,view,{position:parked,heading:parked.heading,route,proposal,places:catalogue,hover,focus:focus?.id});
    const [x,y]=project(view,parked.x,parked.z);
    const inFrame=x>=0&&x<=view.width&&y>=0&&y<=view.height;
    driver.hidden=false;
    driver.style.visibility=inFrame?'':'hidden';
    driver.style.left=x+'px';driver.style.top=y+'px';
    // Keep the marker anchored. When it is behind the place selector,
    // lift only that control, independent of the selected name's width.
    const low=y>view.height-94;
    driver.classList.toggle('below',y<view.height*.34||low&&y<view.height-45);
    driver.classList.toggle('left-edge',x<70);
    driver.classList.toggle('beside',y>=view.height-45);
    browser.style.bottom=inFrame&&low&&x<580?'calc(100% - '+y+'px + 19px)':'';
    area.classList.toggle('near-scale',inFrame&&low&&x>view.width-175);
    const span=110/view.scale,base=10**Math.floor(Math.log10(span));
    const length=(span>=5*base?5:span>=2*base?2:1)*base;
    ruler.style.width=(view.scale*length)+'px';ruler.textContent=metres(length);
  }
  // Recompute the scale on rotation without losing the selected bend.
  function resize(){
    if(!opened)return;
    const width=area.clientWidth,height=area.clientHeight;
    if(view.width===width&&view.height===height)return;
    const centre=zoom&&view.width?unproject(view,view.width/2,view.height/2):undefined;
    view.width=width;view.height=height;
    if(!view.width||!view.height)return;
    if(zoom)frameCounty(view,view.zoom,centre);
    schedule();
  }
  const observer=new ResizeObserver(resize);observer.observe(area);
  function describe(){
    if(story)return;
    const active=route&&!focus;
    browser.hidden=!places.length&&!route&&!pending;
    $('[data-map="prev"]').hidden=$('[data-map="next"]').hidden=places.length<2;
    const label=active?route.name:focus?.name||'Browse places';
    $('.place-name').textContent=pending?'Finding route…':label;
    $('.place-distance').textContent=active&&!knowledge?'Route '+distanceLabel(route.metres):'';
    visit.disabled=!!pending;
    visit.title=pending?'Finding route':active?'Refresh route from your car':focus?'Set route to '+label:'Browse places';
    visit.setAttribute('aria-label',visit.title);
    visit.classList.toggle('following',!!active||!!pending);
    clear.hidden=!route&&!pending;
    const action=pending&&!route?'Cancel route search':'Clear route';
    clear.setAttribute('aria-label',action);
    clear.title=action+' (Backspace)';
  }
  function closest(){
    const gap=p=>Math.hypot(p.x-parked.x,p.z-parked.z);
    return places.filter(p=>knowledge||p.site).reduce((a,b)=>!a||gap(a)>gap(b)?b:a,null);
  }
  function browse(delta){
    if(!places.length)return;
    pending=null;
    // Preserve the Places order while cycling. An existing route only
    // changes when the driver deliberately commits a new place.
    const id=focus?.id||destination?.id;
    const index=places.findIndex(p=>p.id===id);
    focus=index===-1?closest():places[(index+delta+places.length)%places.length];
    if(view.zoom>1)zoom.locate(focus);
    hover=proposal=null;status.textContent='';
    describe();schedule();
  }
  function choose(){
    if(pending)return;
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
    pending=null;
    destination=target;route=result;focus=hover=null;guide=result?routeGuide(result):null;
    job=proposal=null;missed=0;lastQuery=-Infinity;
    nudge=route?turnNudge():null;showCue(null);status.textContent='';
    if(opened){describe();schedule();}
  }
  async function pin(target){
    if(story||!opened||knowledge&&target.id&&!knowledge.visited(target.id))return;
    if(pending){pending=null;describe();}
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
    // A search can yield for several frames. The clear button must already
    // work on touch screens even if this is the first pin of the journey.
    let result;
    if(knowledge){
      const ticket={target};
      pending=ticket;
      const current=()=>opened&&pending===ticket;
      status.textContent='';
      describe();
      result=await planner.planAsync(carPose(),hit,90,current);
      if(!current())return;
      pending=null;
      if(!result)describe();
    }else result=planner(carPose(),hit,90);
    if(!result){
      if(target===destination)install(null,null);
      proposal=null;status.textContent='No continuous route from here. Choose another road.';schedule();return;
    }
    if(result.metres<(zoom&&hit.section.approach?5:10)){
      install(null,null);status.textContent='You are here.';return;
    }
    if(target.name&&(!knowledge||target.id))result.name=target.name;
    install({...hit,id:target.id,name:result.name},result);
  }
  function setPanel(panel){
    pending=null;
    // Keep the backing stores through quick tab changes. The smaller
    // survey grids and paths remain available after dropping the raster.
    if(panel==='map')clearTimeout(release);
    else if(opened)release=setTimeout(()=>{
      paint?.release();
      if(touch)canvas.width=canvas.height=1;
    },1000);
    opened=panel==='map';pointers.clear();proposal=hover=null;showCue(null);
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    driver.hidden=true;
    if(knowledge)directory.replaceChildren();
    if(opened)local.hidden=true;
    if(!opened){
      if(story)return;
      if(knowledge){
        hits=[];browser.hidden=true;focus=null;
        $('.place-name').textContent=status.textContent='';
        visit.title='Browse places';visit.setAttribute('aria-label',visit.title);
      }
      if(panel==='field-guide'){
        prepareRoads();refreshPlaces();
        directory.replaceChildren();
        if(knowledge||!discovered){
          directory.innerHTML='<h2>Places</h2>';
          if(knowledge&&!places.length)directory.insertAdjacentHTML('beforeend','<p>Places you visit will appear here.</p>');
        }
        const found=knowledge||!discovered?null:new Set(discovered());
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
  function update(hidden,speed=0,roadsideHint){
    // Refresh after a relocation even when the menu owns the frame.
    if(opened){
      const changed=knowledge&&revision!==knowledge.revision;
      const fading=knowledge&&opacity!==knowledge.sourceOpacity;
      const moved=position.x!==parked.x||position.y!==parked.y||position.z!==parked.z;
      if(changed){refreshPlaces();describe();}
      if(fading)opacity=knowledge.sourceOpacity;
      if(changed||fading||moved||heading()!==parked.heading){
        parked=carPose();
        const target=pending?.target||destination;
        if(target&&(changed||moved))pin(target);
        schedule();
      }
    }
    const hide=opened||hidden||hud.inert;
    if(local.hidden!==hide)local.hidden=hide;
    if(hide){showCue(null);return;}
    const now=performance.now();
    if(!driveMap){
      prepareRoads();
      driveMap=createDrivingMap(local,world,paths,knowledge);
    }
    driveMap(position,heading(),route,now,facing,story?null:roadsideHint);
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
    // On smaller phones a public viewpoint and a neighbouring landmark can
    // share a touch target. Pick the closest mark, preserving text priority.
    let best=Infinity,place;
    for(const hit of hits){
      const dx=hit.x-u,dy=hit.y-v;
      if(Math.abs(dx)>hit.a||Math.abs(dy)>hit.d)continue;
      if(knowledge||hit.caption)return hit.place;
      const distance=dx*dx+dy*dy;
      if(distance<best){best=distance;place=hit.place;}
    }
    return place;
  }
  function select(point){
    if(surveyPending||driver.hidden)return;
    const place=hitAt(point);
    pin(place||unproject(view,...point));
  }
  canvas.addEventListener('pointerleave',()=>{if(hover){hover=null;canvas.style.cursor='';schedule();}});
  // Keep archived memory charts fixed. A pan or pinch must never set a
  // waypoint when one finger or the mouse button is released.
  area.addEventListener('wheel',e=>{
    e.preventDefault();
    if(zoom&&opened&&!surveyPending){
      const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.height:1);
      zoom.move(Math.exp(Math.max(-.78,Math.min(.78,-d*.002))),coords(e));
    }
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(story){
      hover=hitAt(coords(e))?.id??null;
      schedule();
      return;
    }
    canvas.focus({preventScroll:true});
    pointers.set(e.pointerId,coords(e));dragged=pointers.size>1;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(story&&e.pointerType==='touch')return;
    if(!pointers.has(e.pointerId)){
      const id=hitAt(coords(e))?.id;
      if(id!==hover){hover=id;canvas.style.cursor=id?'pointer':story?'default':'';schedule();}
      return;
    }
    const start=pointers.get(e.pointerId),to=coords(e);
    if(Math.hypot(to[0]-start[0],to[1]-start[1])>=4)dragged=true;
    if(!zoom||!dragged||surveyPending)return;
    pointers.set(e.pointerId,to);
    if(pointers.size===1)zoom.move(1,start,to);
    else if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==to);
      const mid=p=>[(p[0]+other[0])/2,(p[1]+other[1])/2];
      const distance=p=>Math.max(8,Math.hypot(p[0]-other[0],p[1]-other[1]));
      zoom.move(distance(to)/distance(start),mid(start),mid(to));
    }
  });
  canvas.addEventListener('pointerup',e=>{
    if(pointers.delete(e.pointerId)&&!dragged)select(coords(e));
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('contextmenu',e=>{e.preventDefault();install(null,null);});
  function mapKey(e){
    if(!opened||e.ctrlKey||e.metaKey||e.altKey)return;
    const key={'+':'in','=':'in','-':'out','0':'county',f:'arrival',F:'arrival'}[e.key];
    if(key&&zoom&&!surveyPending){
      e.preventDefault();zoom.action(key);return;
    }
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      if(!e.repeat)browse(e.key==='ArrowLeft'?-1:1);
      return;
    }
    if(e.key==='Enter'&&e.target===canvas){if(!e.repeat)choose();}
    else if(e.key==='Delete'||e.key==='Backspace')install(null,null);
    else return;
    e.preventDefault();
  }
  if(!story)root.addEventListener('keydown',mapKey);
  function chooseAction(e){
    if(!opened)return;
    const action=e.target.closest('[data-map]')?.dataset.map;
    if(!action)return;
    if(action==='clear')install(null,null);
    if(action==='next'||action==='prev')browse(action==='next'?1:-1);
    if(action==='visit')choose();
    if(zoom&&!surveyPending)zoom.action(action);
    canvas.focus({preventScroll:true});
  }
  if(!story)root.addEventListener('click',chooseAction);
  function choosePlace(e){
    const id=e.target.closest('[data-map-place]')?.dataset.mapPlace;
    if(!id||knowledge&&!knowledge.visited(id))return;
    showMap();
    const place=places.find(p=>p.id===id);
    if(place){
      pin(place);
      if(view.zoom>1)zoom.locate(place);
    }
  }
  if(!story)menu.addEventListener('click',choosePlace);
  return {setPanel,update,
    get turn(){return turn;},
    get state(){const {rise,local,...camera}=view;
      // Expose the projection to in-page callers without copying the
      // relief raster into a serialised route or menu snapshot.
      if(local)Object.defineProperty(camera,'local',{value:local});
      return {opened,view:camera,surveyReady:!!rise,player:carPose(),
      route:route&&{id:destination.id,name:route.name,...(!knowledge&&{metres:route.metres}),
        x:route.x,z:route.z,origin:route.origin},
      mode:knowledge?'memory':'county',focus:focus?.id||null,cue:turn?.side||null,
      models:knowledge?0:new Set(hits.filter(h=>h.place.site).map(h=>h.place.id)).size};},
    dispose(){
      paint?.dispose();
      if(placesTab)nextTab?.before(placesTab);
      pending=null;opened=false;observer.disconnect();cancelAnimationFrame(frame);clearTimeout(release);
      root.removeEventListener('keydown',mapKey);
      root.removeEventListener('click',chooseAction);
      menu.removeEventListener('click',choosePlace);cue.remove();local.remove();directory.remove();root.replaceChildren();
    }
  };
}
