// Runs only in the benchmark page. There is no runtime import or telemetry.
export async function loadMapWorld(firstBend){
  // Vite serves hundreds of modules before the first map resource.
  performance.setResourceTimingBufferSize(4096);
  const [{loadCountyAtlas},{World},{createCountyRoute},{scenicDriveStart,driveStartPose}]=
    await Promise.all(['county-atlas','world','county-route','drive-starts']
      .map(k=>import('/src/'+k+'.js')));
  const county=await loadCountyAtlas(),world=Object.assign(Object.create(World.prototype),{
    county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
  world.authored().all();
  const position=firstBend?driveStartPose(county,{id:'elsewhere',road:'coast-feeder-88',index:776},-1):
    scenicDriveStart(world,'meridian');
  if(!position)throw Error('Missing map study start');
  window.mapWorld={world,county,position};
  return {roads:county.roads.size,stations:county.points.length/8,seed:county.manifest.seedNumber,position};
}

// Generate two saves in a disposable context. Walk the application's own
// planned polylines, including the engineered approaches, with simulated poses.
// Nothing here writes a road, a place level or a record directly.
export async function recordJourneys(){
  const {world,county,position}=window.mapWorld;
  const [{createKnowledge,knowledgeKeys},{mapRoads},{destinations},{createRoutePlanner,traceRoute}]=
    await Promise.all(['narrative/knowledge','map-roads','map-destinations','county-route-planner']
      .map(k=>import('/src/'+k+'.js')));
  const sites=world.authored().all(),places=destinations(county,sites);
  const plan=createRoutePlanner(county,mapRoads(county,sites));
  const memory=createKnowledge({world,storage:localStorage});
  const pose={position:{},heading:0,dt:.2,speed:0,visibility:1,active:true,grounded:true};
  const stops=[],journeys={};
  let from=position,metres=0,updates=0,junctionLegs=0;
  function drive(id){
    const target=id==='meridian'?position:places.find(p=>p.id===id);
    const route=plan(from,target,90);
    if(!route)throw Error('No route to '+id);
    from=target;metres+=route.metres;stops.push(id);
    junctionLegs+=route.legs.filter(l=>county.roads.get(l.arc.section.id)?.junction).length;
    memory.interrupt();
    let prev;
    const moveTo=(x,negZ,y)=>{prev={x,y,z:-negZ};};
    traceRoute({moveTo,lineTo(x,negZ,y){
      const dx=x-prev.x,dy=y-prev.y,dz=-negZ-prev.z;
      const d=Math.hypot(dx,dz),steps=Math.ceil(d/4);
      if(d>.001){
        pose.heading=Math.atan2(-dx,-dz);
        pose.speed=d/(steps*pose.dt);
        for(let j=1;j<=steps;j++){
          pose.position={x:prev.x+dx*j/steps,y:prev.y+dy*j/steps+.055,z:prev.z+dz*j/steps};
          memory.update(pose);updates++;
        }
      }
      moveTo(x,negZ,y);
    }},route);
    pose.speed=0;
    for(let i=0;i<12;i++){memory.update(pose);updates++;}
  }
  function save(mode){
    const t=performance.now();memory.save();
    const saveMs=performance.now()-t;
    const entries=knowledgeKeys().map(name=>({name,value:localStorage.getItem(name)})).filter(e=>e.value!=null);
    if(!entries.length||memory.persistenceError)throw Error('Failed journey save '+mode);
    const bytes=entries.reduce((n,e)=>n+new TextEncoder().encode(e.value).length,0);
    journeys[mode]={entries,bytes,saveMs,metres,updates,junctionLegs,stops:[...stops]};
  }
  for(const id of ['north_observatory','high-pass','meridian'])drive(id);
  save('partial');
  for(const id of ['crosstown','blue_hour_lido','hollow_grove','crescent','sad_hill',
    'departure_court','last_mile_overlook','meridian'])drive(id);
  // Story associations with places the simulated driver never visited.
  for(const id of ['keeper_pier','orchard_screen','reservoir_steps'])memory.recall(id);
  save('extensive');
  memory.dispose?.();
  return journeys;
}

export async function prepareMapPage({mode}){
  const {world,position}=window.mapWorld;
  const [{createCountyMap},{createGameUI}]=
    await Promise.all(['county-map','game-ui'].map(k=>import('/src/'+k+'.js')));
  const hasMemory=mode!=='baseline'&&mode!=='free';
  const module=hasMemory?await import('/src/narrative/knowledge.js'):null;
  const now=()=>performance.now(),frame=()=>new Promise(r=>requestAnimationFrame(r));
  document.getElementById('app').hidden=false;
  const ui=createGameUI();
  const hud=document.getElementById('game-hud');
  ui.ready({autoStart:true});
  await document.fonts.ready;
  // Avoid comparing map work against the unrelated boot fade.
  while(document.getElementById('loading'))await frame();
  const NativePath=window.Path2D,images=[],ImageConstructor=window.Image;
  const context=CanvasRenderingContext2D.prototype,transform=context.setTransform;
  const counts={paths:0,mini:0,chart:0};
  window.Path2D=class extends NativePath{constructor(...args){super(...args);counts.paths++;}};
  window.Image=new Proxy(ImageConstructor,{construct(target,args){
    const img=Reflect.construct(target,args);images.push(new WeakRef(img));return img;
  }});
  context.setTransform=function(...args){
    if(this.canvas===mini)counts.mini++;
    if(this.canvas===chart)counts.chart++;
    return transform.apply(this,args);
  };
  const resources=()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/relief/'))
    .map(r=>({name:new URL(r.name).pathname,bytes:r.encodedBodySize}));
  const liveImages=()=>images.map(x=>x.deref()).filter(i=>i?.src.includes('/assets/relief/'));
  const imageBytes=()=>liveImages().reduce((s,i)=>s+i.naturalWidth*i.naturalHeight*4,0);
  let map,knowledge,mini,chart,heading=null;
  const desired=mode==='deteriorating'?{phase:'deterioration',decline:.45,reversed:false}:
    mode==='reconstructed'?{phase:'reversal',decline:0,reversed:true}:
    {phase:'solitude',decline:0,reversed:false};
  function history(){
    if(!knowledge)return null;
    let roads=0,ranges=0,driven=0,preview=0;
    for(const [,spans] of knowledge.roads()){
      roads++;
      for(const [a,b,weight] of spans){ranges++;if(weight===1)driven+=b-a;else preview+=b-a;}
    }
    return {roads,ranges,driven,preview,hints:knowledge.hints().length,opacity:knowledge.sourceOpacity,
      persistenceError:knowledge.persistenceError};
  }
  async function open(){
    const t=now(),before={...counts};
    ui.open('pause');
    const sync=now()-t;
    const ready=()=>map.state.opened&&map.state.surveyReady&&map.state.view.width>0&&
      liveImages().every(i=>i.complete&&i.naturalWidth)&&counts.chart>before.chart&&
      !ui.menu.querySelector('.chart-driver').hidden;
    while(!ready()){
      if(now()-t>12000)throw Error('Map did not draw with a complete survey: '+JSON.stringify(map.state));
      await frame();
    }
    const drawn=now()-t;
    // The second rAF is a post-paint approximation, not GPU timing.
    await frame();await frame();
    return {sync,drawn,settled:now()-t,paints:counts.chart-before.chart,paths:counts.paths-before.paths,
      models:map.state.models,mode:map.state.mode};
  }
  function resume(){
    ui.resume();map.update(false,0);
  }
  function setup(){
    let t=now();
    knowledge=hasMemory?module.createKnowledge({world,storage:localStorage,story:desired}):null;
    knowledge?.setStory(desired);
    knowledge?.update({position,heading:position.yaw,speed:0,dt:.2,visibility:1,active:true,grounded:true});
    const knowledgeMs=now()-t;
    t=now();
    map=createCountyMap({world,position,menu:ui.menu,hud,showMap:ui.showMap,knowledge,
      heading:()=>heading,facing:()=>Math.atan2(-Math.sin(position.yaw),-Math.cos(position.yaw)),discovered:()=>[]});
    const mapMs=now()-t;
    mini=hud.querySelector('.driving-map');
    chart=ui.menu.querySelector('.county-map canvas');
    ui.connect({onPanel:p=>map.setPanel(p)});
    t=now();map.update(false,0);
    return {knowledgeMs,mapMs,firstMiniMs:now()-t,preOpenAssets:resources(),counts:{...counts}};
  }
  async function repeat(n){
    const observations=[];
    for(let i=0;i<n;i++){
      resume();
      observations.push(await open());
    }
    const before={...counts},view=JSON.stringify(map.state.view);
    for(let i=0;i<32;i++)chart.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:i%2?-218:218}));
    await frame();await frame();
    const wheel={sameView:view===JSON.stringify(map.state.view),repaints:counts.chart-before.chart};
    const idle=counts.chart;
    for(let i=0;i<12;i++)await frame();
    return {observations,wheel,idlePaints:counts.chart-idle,assets:resources(),imageRgbaBytes:imageBytes(),
      connectedCanvasRgbaBytes:[...document.querySelectorAll('canvas')].reduce((n,c)=>n+c.width*c.height*4,0)};
  }
  async function idle(){
    resume();await frame();
    const count=6000,t=now(),before={...counts};
    const pose={position,heading:position.yaw,speed:0,visibility:1,dt:1/60,active:true,grounded:true};
    for(let i=0;i<count;i++){knowledge?.update(pose);map.update(false,0);}
    return {count,ms:now()-t,paints:counts.mini-before.mini,paths:counts.paths-before.paths};
  }
  // Real rAF and an unmodified monotonic clock, driving along the survey
  // centreline. This isolates CPU submission for movement from Jolt and GPU.
  async function drive(id,speed,frames){
    const {county}=window.mapWorld;
    const road=county.roads.get(id),p=county.points,first=road.start*8;
    knowledge?.interrupt();
    let k=first,s=0,prev=await frame();
    const pose={position,heading:0,speed,visibility:1,active:true,grounded:true,discontinuous:true};
    const before={...counts},samples=[],revision=knowledge?.revision;
    for(let i=0;i<frames;i++){
      const at=await frame(),gap=at-prev;prev=at;
      const dt=Math.min(.1,gap/1000);s+=speed*dt;
      while(k<first+(road.count-2)*8&&p[k+11]<s)k+=8;
      const w=(s-p[k+3])/(p[k+11]-p[k+3]||1);
      if(w>1)throw Error('Drive exceeded sampled road');
      const dx=p[k+8]-p[k],dz=p[k+10]-p[k+2];
      position.x=p[k]+w*dx;position.y=p[k+1]+w*(p[k+9]-p[k+1])+.055;position.z=p[k+2]+w*dz;
      heading=Math.atan2(dx,dz);
      pose.dt=dt;pose.heading=Math.atan2(-dx,-dz);
      const paints=counts.mini,t=now();
      knowledge?.update(pose);
      const memory=now()-t;
      map.update(false,speed);
      samples.push({gap,ms:now()-t,memory,painted:counts.mini>paints});
      pose.discontinuous=false;
    }
    heading=null;
    const revisions=knowledge?knowledge.revision-revision:0;
    return {id,speed,metres:s,revisions,paths:counts.paths-before.paths,paints:counts.mini-before.mini,samples};
  }
  async function dispose(){
    ui.resume();ui.connect({});
    map.dispose();knowledge?.dispose?.();
    map=knowledge=chart=mini=null;
    await frame();await frame();
    const result={mapNodes:document.querySelectorAll('.county-map canvas,.driving-map,.county-turn,.map-places').length,
      resources:resources(),counts};
    window.Path2D=NativePath;window.Image=ImageConstructor;context.setTransform=transform;
    return result;
  }
  const snapshot=()=>({state:map.state,history:history(),counts:{...counts},assets:resources()});
  window.mapBench={setup,open,repeat,idle,drive,dispose,snapshot};
}
