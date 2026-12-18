// Run from the project root. Real HTTP 503, Chromium GLB/image decoding,
// cabin assembly and localStorage across document reloads, including the
// final glass movement, overlapping title and remaining cards. No GPU required.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'vite';
const {chromium}=createRequire(import.meta.url)('playwright');

async function exercise([firstVisit,finale]) {
  const {Group,PerspectiveCamera,Scene,BufferAttribute,Vector3}=await import('/node_modules/three/build/three.module.js');
  const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js');
  const {createDirector,STORY_KEY}=await import('/src/narrative/director.js');
  const {createPassenger}=await import('/src/narrative/passenger.js');
  const {scene:cabin}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/uploaded-car.glb');
  const body=cabin.getObjectByName('Vehicle_Body').geometry;
  const glass=cabin.getObjectByName('Weather_Glass').geometry;
  const original=[body.index,glass.index];
  const scene=new Scene(),car=new Group(),camera=new PerspectiveCamera();
  scene.add(car);car.add(cabin);
  if(finale){
    // Drive the real host across pagehide/reload boundaries. Fit the sedan's
    // mesh in vehicle space as in the in-game cockpit, using the actual rig.
    const {createNarrative}=await import('/src/narrative/index.js');
    cabin.updateMatrixWorld(true);
    const raw=glass.attributes.position,matrix=cabin.getObjectByName('Weather_Glass').matrixWorld;
    const positions=new BufferAttribute(new Float32Array(raw.count*3),3);
    for(let i=0;i<raw.count;i++){
      const p=new Vector3().fromBufferAttribute(raw,i).applyMatrix4(matrix);
      positions.setXYZ(i,p.x,p.y,p.z);
    }
    glass.setAttribute('position',positions);
    glass.setAttribute('glassPosition',positions.clone());
    const top=glass.index.array.slice(210,222).find(i=>positions.getY(i)>1.31);
    const startY=positions.getY(top);
    if(firstVisit){
      localStorage.removeItem(STORY_KEY);
      const seed=createDirector({storage:localStorage});
      Object.assign(seed.state,{reversed:true,phase:'reversal',elapsed:8300,reversedAt:7750});
      seed.save();
    }
    let mix;
    const sounds=[],cards=[];
    const coast={road:'water',direction:1,seaApproach:'crest'};
    const host=await createNarrative({car,app:document.body,storage:localStorage,
      flags:{narrative:true,ending:true,memory:true,passenger:false,variants:false,radio:false},
      places:{update:()=>coast},environment:{},physics:{vehicle:{hasGroundContact:()=>true},drivetrain:{}},
      cockpit:{cabin,caretaker:{setDecline(){}}},
      sound:{mix:v=>mix=v,foley:id=>sounds.push(id),cancel(){},update(){},dispose(){},setSignal(){}}});
    for(let i=0;i<finale;i++){
      host.update(.1,car.position,12,{rainIntensity:.7},'cockpit',new Set(['gas']),true,false,true,false,true);
      if(host.locked)throw Error('Credits locked driving');
      const card=document.querySelector('.afterimage-credit');
      if(card.textContent&&Number(card.style.opacity)>.05&&cards.at(-1)!==card.textContent)
        cards.push(card.textContent);
    }
    return {cards,sounds,sea:mix.sea,lip:cabin.getObjectByName('Polished glass edge').visible,
      phase:host.phase,canReplay:host.canReplay,dropMm:Math.round((startY-positions.getY(top))*1000)};
  }
  if(firstVisit){
    const site={id:'greywater',x:-3,y:0,z:0,heading:0,roles:['photographer']};
    const seed=createDirector({storage:localStorage});
    Object.assign(seed.state,{elapsed:470,ride:{id:'photographer',site},
      sequence:{key:'photographer',index:1,wait:24.5}});
    seed.save();
  }
  const loads=[],voices=[],effects=[];
  const sound={fx:id=>effects.push(id),say:line=>voices.push(line.id),cancel(){}};
  const passenger=createPassenger({scene,world:{},camera,cockpit:{cabin},sound,
    physics:{vehicle:{setPassengerLoad:kg=>loads.push(kg)}}});
  const director=createDirector({storage:localStorage,passenger,sound});
  const tick=(steps,collision=false)=>{
    for(let i=0;i<steps;i++)director.update({dt:.1,speed:12,input:true,active:true,mode:'cockpit',
      grounded:true,collision,position:cabin.position,heading:0,places:{road:'coast',direction:1}});
  };
  await passenger.ready(director.resumeOffer);
  const check=(status)=>{if(passenger.status.phase!==status)throw Error(JSON.stringify(passenger.status));};
  if(firstVisit){
    check('retry');
    tick(30,true);
    check('retry');
    tick(11);
    await passenger.ready(director.resumeOffer);
    tick(20,true);
    if(loads.length||voices.length||director.state.sequence.wait!==24.5)throw Error('unsafe attachment');
  }
  tick(15);
  check('riding');
  director.save();
  const count=name=>cabin.getObjectsByProperty('name',name).length;
  return {loads,voices,effects,actors:count('Passenger · photographer'),
    belts:count('Nearside lap and shoulder belt'),hinges:count('West Reach · nearside hinge'),
    doorClosed:body.index===original[0]&&glass.index===original[1]};
}

const responses=[];
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
  cacheDir:'artifacts/ride-reload',optimizeDeps:{include:['alea'],noDiscovery:true},plugins:[{name:'ride-retry',configureServer(host){
    host.middlewares.use((req,res,next)=>{
      if(req.url==='/ride'){
        res.setHeader('Content-Type','text/html');
        return res.end('<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>');
      }
      if(req.url==='/assets/narrative/people/photographer.glb'){
        res.setHeader('Cache-Control','no-store');
        res.on('finish',()=>responses.push(res.statusCode));
        if(!responses.length){res.statusCode=503;return res.end();}
      }
      next();
    });
  }}]});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--disable-gpu']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/ride');
  const run=(firstVisit,finale)=>page.evaluate(exercise,[firstVisit,finale]);
  const recovered=await run(true);
  await page.reload();
  const reloaded=await run(false);
  assert.deepEqual(errors,[]);
  assert.deepEqual(responses,[503,200,200]);
  assert.deepEqual(recovered,{loads:[71],voices:['B07'],effects:[],actors:1,belts:1,hinges:0,doorClosed:true});
  assert.deepEqual(reloaded,recovered);
  const finale=[];
  for(const steps of [50,205,52,240,50]){
    await page.reload();
    finale.push(await run(!finale.length,steps));
  }
  assert.deepEqual(finale.map(s=>s.dropMm),[116,116,116,0,0]);
  assert.deepEqual(finale.map(s=>s.sea),[1,1,1,0,0]);
  assert.deepEqual(finale.map(s=>s.lip),[true,true,true,false,false]);
  assert.deepEqual(finale.flatMap(s=>s.sounds),['window']);
  assert.deepEqual(finale.map(s=>s.phase),['reversal','reversal','reversal','continued','continued']);
  assert.deepEqual(finale.map(s=>s.canReplay),[false,false,false,true,true]);
  assert.deepEqual(finale.map(s=>s.cards),[[],['Elsewhere'],['Elsewhere','Mere County'],
    ['Mere County','Passengers & driver · Microsoft Rocketbox','Materials · Poly Haven','Engine · Three.js & Jolt Physics'],[]]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:browser.version(),responses,recovered,reloaded,finale,errors}));
}finally{
  await browser?.close();
  await server.close();
}
