// Run from the project root. Real HTTP 503, Chromium GLB/image decoding,
// cabin assembly and localStorage across a document reload. No GPU required.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'vite';
const {chromium}=createRequire(import.meta.url)('playwright');

async function exercise(firstVisit) {
  const {Group,PerspectiveCamera,Scene}=await import('/node_modules/three/build/three.module.js');
  const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js');
  const {createDirector}=await import('/src/narrative/director.js');
  const {createPassenger}=await import('/src/narrative/passenger.js');
  const {scene:cabin}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/uploaded-car.glb');
  const body=cabin.getObjectByName('Vehicle_Body').geometry;
  const glass=cabin.getObjectByName('Weather_Glass').geometry;
  const original=[body.index,glass.index];
  const scene=new Scene(),car=new Group(),camera=new PerspectiveCamera();
  scene.add(car);car.add(cabin);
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
  const recovered=await page.evaluate(exercise,true);
  await page.reload();
  const reloaded=await page.evaluate(exercise,false);
  assert.deepEqual(errors,[]);
  assert.deepEqual(responses,[503,200,200]);
  assert.deepEqual(recovered,{loads:[71],voices:['B07'],effects:[],actors:1,belts:1,hinges:0,doorClosed:true});
  assert.deepEqual(reloaded,recovered);
  console.log(JSON.stringify({browser:browser.version(),responses,recovered,reloaded,errors}));
}finally{
  await browser?.close();
  await server.close();
}
