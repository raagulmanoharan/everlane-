import {selectBackend} from './render/select-backend.js';
import {driveMetrics} from './render/drive-metrics.js';
import {compileDeparture} from './render/opening-variants.js';
import {simulationWindow} from './simulation-window.js';
import {layoutReady} from './drive-layout.js';
import {releasePhoneScans} from './render/opening-scans.js';
import {takeAtlas,departure} from './atlas-prefetch.js';
import {westReach} from './west-reach.js';
import {installReach} from './west-reach-drive.js';
import {destinationStart} from './site-receiving-road.js';
import {createCrashVisuals} from './crash-visuals.js';
import {createTyreSpray} from './tyre-spray.js';
import {chooseDriveStart,crosstownIntro,scenicDriveStart,driveStartPose} from './drive-starts.js';
import {createCaretakerCoast} from './caretaker-coast.js';
import {createCountyEchoes} from './county-echoes.js';
import {narrativeFlags,firstLaunch} from './narrative/flags.js';
import {createOpening} from './narrative/opening.js';
import {createNarrativeSound} from './narrative/sound.js';
import {createPlaces,createFreeField,windowReturnPose} from './narrative/places.js';
import {personalArrival} from './narrative/return.js';
import {createDriveSession,journeyLink,photographerPreview} from './narrative/modes.js';
import {createKnowledge} from './narrative/knowledge.js';
import {readNarrativeState,validStoryRecord} from './narrative/v6-director.js';
import {V6_START,V6_COAST} from './narrative/v6-route.js';
import {createNarrative} from './narrative/index.js';
import './narrative/cinema.css';
import './narrative/story.css';
import {riverOfHillsStart} from './river-of-hills.js';
import {PMREMGenerator} from 'three/webgpu';
import {inspectRenderResources} from './render/resource-audit.js';
import {createRuntimeTextureDelivery} from './render/texture-delivery.js';
import {warmOpeningTextures} from './render/opening-textures.js';
import {createGameRenderer,rendererDiagnostics,renderCounters,finishOpeningFrame} from './render/runtime.js';
import {createCountyMap} from './county-map.js';
import {createTurnGuide} from './render/turn-guide.js';
import {COUNTY} from './county-config.js';
import {primeOpening} from './opening-survey.js';
import {loadCountyAtlas} from './county-atlas.js';
import {createStreamDiagnostics} from './stream-diagnostics.js';
import {sadHillLayout} from './sad-hill-layout.js';
import {createLightDust} from './light-dust.js';
import {usageEvent} from './usage-analytics.js';
import {createRemoteInput} from './remote-input.js';
import {sampleJourney} from './authored-journeys.js';
import {warmAuthoredRoads} from './authored-road-surfaces.js';
import {createDiscoveryJournal} from './discovery-journal.js';
import {sitePoint} from './authored-sites.js';
import {surveyEntrance} from './survey-wayfinding.js';
import {bindRadioControls} from './radio-controls.js';
import {createRecoveryTransition} from './recovery-transition.js';
import {neonPlan,neonPower} from './neon-state.js';
import { createNightLighting } from './night-lighting.js';
import {flyoverCells} from './flyover.js';
import { createRenderBudget } from './render-budget.js';
import {createSceneBudget,renderPixelLimits,presentationPixelRatio,SCENE_TIERS,PHONE_TIERS,PHONE_FRAME_MS} from './performance-policy.js';
import {detailedFoliageView,foliageShadowView} from './render/foliage-views.js';
import { createVehiclePose, driveSeconds } from './vehicle-pose.js';
import {positionVehicleModel} from './vehicle-fit.js';
import {createReplayController} from './qa-replay.js';
import {HEADLAMP_PROFILE} from './headlamps.js';
import { installHeightFog,setSurfaceFogEnabled,setFogGroundHeight,setFogPlayerPosition,updateHeightFog } from './atmosphere.js';
import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import { World, loadWorldTextures } from './world.js';
import {prepareWhileGpuBusy} from './world-streaming.js';
import { Environment } from './environment.js';
import {prepareCloudDensity} from './cloud-field.js';
import { createScenicSky } from './sky.js';
import { bindWaterSky } from './water-material.js';
import { createPostProcessing } from './postprocessing.js';
import { createPhysics } from './physics.js';
import {engineMotion} from './engine-mounts.js';
import {readyAt,startRPM} from './ignition.js';
import {roadSedanConfig} from './vehicle-handling.js';
import {preloadVehiclePhysics} from './vehicle-jolt.js';
import { createCockpit } from './cockpit.js';
import {rememberGPUFailure,driveGuard,storyGraphicsRetry} from './entry-device.js';
import { createDrivingAudio } from './drive-audio.js';
import { bindDrivingAudio } from './drive-audio-lifecycle.js';
import {boardingControls,boardingShot,createBoardingCamera} from './narrative/boarding-shot.js';
import { createDrivingCameras, COCKPIT_VIEW } from './cameras.js';
import { createContactShadow } from './contact-shadow.js';
import { createPhotography } from './photography.js';
import {createGameUI,handleHorizontalNavigation} from './game-ui.js';
import {uiIcon} from './ui-icons.js';

await layoutReady;
const $=id=>document.getElementById(id);
const viewport=()=>({width:Math.max(innerWidth,innerHeight),height:Math.min(innerWidth,innerHeight)});
const ui=createGameUI();
for(const button of document.querySelectorAll('[data-icon]'))button.innerHTML=uiIcon(button.dataset.icon);
// Horizontal trackpad gestures belong to the game, including over its UI.
// Keep vertical scrolling available for the gallery and discovery journal.
document.addEventListener('wheel',handleHorizontalNavigation,{passive:false,capture:true});
try {
  await ui.progress('Preparing the world…',8);
  // Start the independent WASM fetch while the atlas and materials load. The
  // normal createPhysics await still reports any initialization failure.
  void preloadVehiclePhysics().catch(()=>{});
  const touchDevice=document.documentElement.dataset.device==='mobile';
  // A compatibility retry shares phone resource budgets while preserving
  // the device's own input, menu, save and camera choices.
  const {safe,reduced}=driveGuard;
  const mobile=touchDevice||safe;
  const targetMs=mobile?PHONE_FRAME_MS:18;
  const scene=new THREE.Scene(),v=viewport();
  const camera=new THREE.PerspectiveCamera(70,v.width/v.height,.045,48000);
  detailedFoliageView(camera);
  const pixelLimits=renderPixelLimits(v.width,v.height,devicePixelRatio,mobile,reduced);
  let graphicsLost=false, stopDrive;
  // The atlas and the light probe are independent of GPU initialization.
  // Start both before waiting for the adapter or decoding the cabin.
  // Generate the shared volume while the county and cabin are in flight.
  const backendReady=selectBackend({
    gpu:navigator.gpu,canvas:$('mobile-surface')??undefined,
    choice:new URLSearchParams(location.search).get('renderer'),
    createCanvas:()=>document.createElement('canvas')
  });
  const density=prepareCloudDensity(COUNTY.seed);
  void density.catch(()=>{});
  const surveyDownload=departure?fetch(new URL('../assets/alder-opening.bin.gz',import.meta.url),
    {signal:AbortSignal.timeout(12000)}).catch(()=>null):null;
  const countyReady=loadCountyAtlas(takeAtlas,undefined,{mobile});
  void countyReady.catch(()=>{});
  const overcastReady=new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr');
  void overcastReady.catch(()=>{});
  const backend=await backendReady;
  const renderer=await createGameRenderer({
    forceGL:backend.gl,
    width:v.width,height:v.height,mobile,safe,recovery:reduced,canvas:backend.canvas,
    pixelRatio:presentationPixelRatio(v.width,v.height,devicePixelRatio,mobile,reduced),
    onLost(_info,webGPU){
      graphicsLost=true;
      driveGuard.fail();
      if(mobile&&webGPU)rememberGPUFailure();
      ui.fail();
      document.querySelector('#error h1').textContent='Graphics connection lost';
      document.querySelector('#error p').textContent='Reload to continue from your last save.';
      stopDrive?.();
    }
  });
  $('game').appendChild(renderer.domElement);

  // These assets are required at every start and do not depend on the county.
  // Begin their independent work together, retaining normal errors/fallbacks at
  // the point of use. The handlers prevent early rejections going unobserved.
  let browserStorage;try{browserStorage=window.localStorage;}catch{}
  const params=new URLSearchParams(location.search);
  // The preview gallery owns an inert, same-origin view. Leave the drive
  // paused throughout so replay cannot start a session, save or mark a visit.
  const fieldReview=__FIELD_REVIEW__&&params.has('qa')&&params.has('fieldReview')&&
    params.get('entry')==='drive'&&params.get('mode')==='free'&&params.get('view')==='chase'&&parent!==window
    ?(await import('../tools/site_design/field-playback.js')).connectGallery():null;
  if(__FIELD_REVIEW__&&fieldReview)browserStorage=undefined;
  const still=params.get('story')==='still'&&!params.has('preview');
  const hour=still||params.get('story')==='v7'&&!params.has('preview');
  const validator=still?(await import('./narrative/still/director.js')).validStoryRecord:hour?(await import('./narrative/v7/director.js')).validStoryRecord:validStoryRecord;
  const journey=createDriveSession(params,browserStorage,validator,hour);
  const flags=narrativeFlags(params,journey.mode),qa=params.has('qa');
  const driveStartStorage=journey.free?browserStorage:journey.storage;
  const modeEntry=params.get('entry')==='drive';
  if(modeEntry){
    const url=new URL(location.href);
    url.searchParams.delete('entry');
    history.replaceState(history.state,'',url);
  }
  // Keep the superseded patrol only on explicit legacy lab links.
  const plain=flags.narrative||(!params.has('encounter')&&params.get('narrative')!=='0');
  if(plain)document.querySelectorAll('[data-patrol]').forEach(node=>node.remove());
  const greywater=params.get('route')==='greywater'&&journey.free;
  const cockpitReady=createCockpit(camera,renderer,scene,{mobile,plain,storyLens:flags.v6||flags.v7,passenger:params.get('encounter')==='second-bell'});
  void cockpitReady.catch(()=>{});

  const worldSeed=COUNTY.seed;
  // Start the panorama and overcast reflection probe while the atlas is
  // decoding. Neither needs a district, a car or any terrain meshes.
  const pmrem=new PMREMGenerator(renderer),environmentSize=mobile?128:256;
  const probeReady=overcastReady.then(hdr=>{
    try{return pmrem.fromEquirectangular(hdr);}
    finally{hdr.dispose();}
  });
  void probeReady.catch(()=>{});
  await ui.progress('Reading the map…',16);
  const [phoneTextures,touchControls]=await Promise.all([
    mobile && import('./render/phone-textures.js'),
    touchDevice && import('./touch-drive.js'),
  ]);
  const textureDelivery=mobile
    ?phoneTextures.createPhoneTextureDelivery(undefined,safe,!reduced,!touchDevice)
    :createRuntimeTextureDelivery(renderer,{enabled:params.get('textures')==='compressed'});
  const skyReady=createScenicSky(scene,{renderer,seed:worldSeed,mobile,density,textureLoader:mobile?textureDelivery:undefined});
  void skyReady.catch(()=>{});
  const textures=loadWorldTextures(textureDelivery,greywater||mobile);
  void textures.ready.catch(()=>{});
  const county=await countyReady;
  await ui.progress('Gathering the clouds…',20);
  const world=new World(scene,worldSeed,{county,textureLoader:textureDelivery,textures,greywater,mobile,atHill:!!departure});
  const environment=new Environment(scene,worldSeed,{world,night:params.get('mood')==='night',fogTown:params.get('mood')==='fogtown'});
  const sky=await skyReady;
    if(params.has('qa')&&params.has('stream-trace'))world.streamDiagnostics=createStreamDiagnostics();
    installHeightFog(scene);
    bindWaterSky(world.waterUniforms,sky.material.uniforms);
  let forceCloudUpdate=false;
  function syncSky(state, origin=null){
    const u=sky.material.uniforms;u.sun.value.copy(environment.sun.position);if(origin)u.sun.value.sub(environment.sun.target.position);
    u.weather.value=state.weatherAmount;u.clock.value=state.elapsed;
    for(const key of ['cloudCover','mist','warmth','mood'])u[key].value=state[key];
    u.fogColor.value.copy(scene.fog.color);u.lightning.value=state.storm?.flash||0;
    if(state.storm?.event){const e=state.storm.event;u.lightningDirection.value.set(e.x,e.y,e.z);if(origin)u.lightningDirection.value.sub(origin);}
  }
  syncSky(environment.state);
  // Real overcast radiance gives wet surfaces broad, structured highlights.
  // The procedural sky remains visible; this probe is convolved only once.
  let envTarget,environmentSource='overcast-hdr';
  try{envTarget=await probeReady;}
  catch(error){console.warn('Overcast probe unavailable, using procedural sky',error);sky.material.uniforms.sun.value.set(180,250,80);sky.material.uniforms.fogColor.value.set(0x9ea9a7);sky.userData.updateClouds(true);const fallback=new THREE.Scene();fallback.add(sky.clone());envTarget=pmrem.fromScene(fallback,.05,.1,1900,{size:environmentSize});environmentSource='procedural-sky';}
  scene.environment=envTarget.texture;scene.environmentRotation.y=3.8;
  pmrem.dispose();syncSky(environment.state);
  function refreshSkyLighting(state){
    scene.environmentIntensity=environmentSource==='overcast-hdr'?.012+state.daylight*(.42-state.weatherAmount*.19)+(state.storm?.flash||0)*.10:.085+state.daylight*(.51-state.cloudCover*.10-state.weatherAmount*.08);
    scene.environmentIntensity*=(1+.85*(state.hillLight||0))*(1+1.05*(state.skyBounce||0));
  }
  environment.sun.castShadow=!mobile;environment.sun.shadow.mapSize.set(2048,2048);Object.assign(environment.sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:650});environment.sun.shadow.bias=-.0004;environment.sun.shadow.normalBias=.05;
  foliageShadowView(environment.sun.shadow.camera);
  const post=createPostProcessing(renderer,scene,camera,{width:v.width,height:v.height,mobile,reduced,densityMap:sky.userData.densityMap,sun:environment.sun}),ao=post.ao;
  post.setReflectionSource(world);
  post.setScenePixelRatio(pixelLimits.baseRatio);
  const quality=createRenderBudget(pixelLimits.baseRatio,ratio=>post.setScenePixelRatio(ratio),{minRatio:pixelLimits.minRatio,targetMs});
  const phoneTier=reduced?3:2;
  // Keep the extra native tree pages out of the iOS boot peak. Stable
  // drives can grow the 3D canopy ring without resizing the scene buffer.
  const sceneBudget=createSceneBudget(mobile?{initialTier:safe?3:phoneTier,bestTier:phoneTier,pixelsFirst:!reduced,targetMs}:{pixelsFirst:greywater});
  let appliedSceneTier=-1,appliedReflectionTier;
  const car=new THREE.Group();scene.add(car); // Physics pose; driver sees the actual cabin.
  let headlampLevel=0,parkingLights=false;

  await ui.progress('Preparing your car…',26);
  const cockpit=await cockpitReady;
  cockpit.coachwork.bind(sky,world.forestImpostors.reflectionCards,world.chunks);
  function applySceneQuality(){
    const tier=sceneBudget.state.tier,profile=mobile?PHONE_TIERS[tier-2]:SCENE_TIERS[tier];
    if(tier!==appliedSceneTier){
      world.vegetation.setDetailRange(profile.trees);
      if(!mobile)environment.sun.shadow.mapSize.set(profile.shadowSize,profile.shadowSize);
      cockpit.setMirrorRefreshRate(profile.mirrorHz);
    }
    if(tier!==appliedSceneTier||appliedReflectionTier!==quality.state.reflectionTier)
      post.setQualityTier(tier,{reducedPixels:quality.state.reflectionTier==='reduced'});
    appliedSceneTier=tier;appliedReflectionTier=quality.state.reflectionTier;
  }
  applySceneQuality();
  const headlamps=cockpit.headlamps;
  bindRadioControls(cockpit.radio);
  await ui.progress('Loading the landscape…',48);
  await world.ready;
  textureDelivery.releaseWorkers();
  releasePhoneScans();
  await warmOpeningTextures(renderer,world);
  world.scannedProps.bindRenderer(renderer,camera);
  await ui.progress('Connecting the roads…',54);
  await warmAuthoredRoads(world);
  await ui.progress('Preparing the weather…',60);
  if(environment.preRainDust){post.setGustField(environment.preRainDust.uniforms);renderer.initTexture(environment.preRainDust.texture);}
  await ui.progress('Lighting the roadside…',64);
  const drivingAudio=createDrivingAudio({seed:worldSeed,recordingBank:['original','matched-car','quiet-cabin','touring'].includes(params.get('audio'))?params.get('audio'):journey.free?'muscle':'touring'}),nightLighting=createNightLighting(scene,world,[...headlamps.lights,cockpit.cabinFill,environment.lightning.light]);
  cockpit.glazing.onWipe=drivingAudio.wipe;
  post.setVolumeLights([...headlamps.lights,...nightLighting.dustSources]);
  post.lens.setFixtures(nightLighting.streetLights);
  const lightDust=createLightDust(scene);
  const renderWithDust=post.render.bind(post);
  post.render=(dt=0,state)=>{lightDust.update(camera,state??environment.state,nightLighting.dustSources,headlamps.beams,headlamps.level);renderWithDust(dt);};
  const audioForward=new THREE.Vector3();let acousticEmitters=[],acousticRevision=-1;
  const driverEye=cockpit.driverEye||new THREE.Vector3(-.20,1.015,.18);
  const destination=world.authored().plan(params.get('destination'));
  const secondBell=params.get('encounter')==='second-bell'?await import('./second-bell-browser.js').then(m=>m.installSecondBell({world,params,scene,cockpit,audio:drivingAudio,onTransition:()=>keys.clear()})):null;
  // Shared seed/site links resolve to the current real entrance, including
  // links created before the destination-road layout changed.
  // Keep a normal new drive ahead of any flyover entry that spans the spawn.
  const openingBranch=world.branchAt(180),openingZ=openingBranch?openingBranch.end+160:180;
  const startZ=destination?surveyEntrance(destination).routeZ+140:params.get('mood')==='pasture'?world.grasslandStart('pasture'):params.get('mood')==='meadow'?world.grasslandStart('wild_meadow'):params.get('mood')==='fogtown'?world.settlementStart():params.get('mood')==='neighborhood'?world.settlementStart('village'):openingZ;
  const reachRoute=westReach(county),westPreview=!!reachRoute&&params.get('encounter')==='homecoming';
  const westStart=westPreview?reachRoute.start(params.get('stop')==='1'):null;
  const launch=firstLaunch(journey.preview==='photographer'?{...flags,intro:false}:flags,params,driveStartStorage);
  const knowledge=flags.narrative?createKnowledge({world,storage:journey.storage,qa,camera,
    story:flags.v7?{version:7}:readNarrativeState(journey.storage,qa)}):null;
  if(knowledge?.persistenceError)journey.protect(knowledge.persistenceError);
  const freeField=journey.mode==='free'?createFreeField(world,scene):null;
  if(freeField)window.addEventListener('pagehide',e=>{if(!e.persisted)freeField.dispose();});
  const places=flags.narrative?createPlaces({world,county,scene,camera,cockpit,flags}):null;
  const lab=__STORY_QA__&&flags.v6&&params.has('qa')&&!launch.play
    ?(await import('./narrative/lab.js')).rehearsal(params,places,county):null;
  const sound=flags.narrative?createNarrativeSound({app:$('app'),audio:drivingAudio}):null;
  let intro=westStart||flags.narrative?null:crosstownIntro(county,params,driveStartStorage);
  const arrival=launch.play||flags.v6||flags.v7?null:personalArrival(county,flags,params,driveStartStorage);
  const savedPose=launch.play?null:journey.resume(county,world);
  const pickup=journey.preview==='photographer'?photographerPreview(county,places):null;
  // Optical A/B on an identical lane in instrumented builds only.
  const startStation=__STORY_QA__&&qa&&params.has('referenceStart')
    ?{...V6_START,index:776}:V6_START;
  const firstBend=flags.still&&!savedPose?driveStartPose(county,V6_START,V6_START.direction):flags.v7&&!savedPose?{...places.site('narrows').stop,id:'narrows'}:launch.play||(!pickup&&!qa&&flags.narrative&&!arrival&&!savedPose)?driveStartPose(county,startStation,startStation.direction):null;
  const scenic=pickup?.pose??(destination?null:scenicDriveStart(world,params.get('route')));
  const destinationPose=westStart??lab?.pose??firstBend??arrival?.pose??savedPose??intro?.pose??scenic??(destination?destinationStart(world,destination):params.get('route')==='river-of-hills'?riverOfHillsStart(county,params.get('direction')==='return'):chooseDriveStart(county,params,{storage:driveStartStorage}));
  const onCrosstown=destinationPose?.id==='crosstown';
  const roadStream=county.roadStream;
  const insideDeparture=p=>Math.abs(p.x-roadStream.x)<550&&Math.abs(p.z-roadStream.z)<550;
  if(roadStream&&(!onCrosstown||!insideDeparture(destinationPose)))await roadStream.load();
  const openingSurvey=onCrosstown&&destinationPose.direction===1&&journey.free&&!fieldReview
    ?primeOpening(world,destinationPose,surveyDownload?()=>surveyDownload:fetch):null;
  if(flags.v7||launch.play||westStart||lab||(!qa&&flags.v6)){
    environment.setState({elapsed:1800*7.35,weatherAmount:.73,cloudCover:.97,wetness:.96,mist:.59,mood:.8,wind:.25});
    forceCloudUpdate=true;
  }
  if(scenic&&!params.has('mood')){
    const storm=params.get('weather')==='rain';
    environment.setState({elapsed:1800*(params.get('time')==='night'?7.94:7.31),
      weatherAmount:storm?.83:.40,cloudCover:.93,wetness:.94,mist:.66,mood:.79,wind:.26});
    forceCloudUpdate=true;
  }
  if(onCrosstown){
    const rain=params.get('weather')==='rain',night=params.get('time')==='night';
    environment.setState({elapsed:1800*(night?7.92:7.31),weatherAmount:rain?.95:.26,
      cloudCover:rain?.99:.90,wetness:rain?1:.62,mist:rain?.84:.66,wind:.26});
    forceCloudUpdate=true;
  }
  // Leave the rain system and season clock alone. A free drive starts
  // in the rising light, then follows the ordinary half-hour solar cycle.
  if(journey.free&&!savedPose&&!lab&&(!params.has('time')||params.get('time')==='golden')){
    if(onCrosstown||params.get('time')==='golden'){
      environment.setState({solarElapsed:1800*(params.get('time')==='golden'?7.302:7.279)});
      forceCloudUpdate=true;
    }
  }
  let paused=true;
  const parked=new Set(['brake']),motion={};
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const automaticEntry=!launch.play&&!lab&&(!!westStart||params.get('opening')==='0'||!!scenic||params.has('qa'))&&!params.has('menu');
  let started=false,engineTime=-1,engineOff=false,rollingStart=automaticEntry;
  const coast=createCaretakerCoast({scene,world});
  // At the title the physics warm-up can roll a returning car down the
  // first bend, disabling playback before the driver has even touched it.
  let awaitPedalRelease=false,pendingReplay=false,openingPending=false,visit=null,initialBrake=!!lab||!!savedPose||!!firstBend,padHeld=false;
  function pressed(){
    const pad=navigator.getGamepads?.()?.[0];
    return !!(pad?.buttons[0]?.pressed||pad?.buttons[9]?.pressed);
  }
  const startKey=document.createElement('button');
  startKey.className='story-ignition';
  startKey.type='button';startKey.hidden=true;
  startKey.textContent=touchDevice?'Turn the key':'Turn the key  ·  E';
  startKey.onclick=()=>{if(!paused&&!film?.active)ignitionKey();};
  if(flags.narrative)$('app').append(startKey);
  const film=flags.intro?createOpening({
    app:$('app'),cockpit,audio:drivingAudio,sound,reducedMotion:reduceMotion,
    getView:()=>cameras.mode,setView:mode=>toggleCamera(mode),cut:()=>post.resetMotion(),
    finish({replay,skipped,seconds}){
      $('app').classList.remove('recollecting');
      if(!visit){
        // Settings can replay a film from the title screen before this
        // session has a running motor to return to.
        initialBrake=true;engineOff=true;rollingStart=false;startKey.hidden=false;
        if(!replay){launch.finish();story.openingComplete(seconds);}
      }else{
        // A completed dolly has already settled onto the neutral chase rig.
        if(skipped||reduceMotion.matches){lookYaw=visit.yaw;lookPitch=visit.pitch;}
        engineOff=visit.engineOff;rollingStart=visit.rollingStart;
        if(engineOff)drivingAudio.rearmIgnition();else drivingAudio.finishIgnition();
        visit=null;
      }
      engineTime=engineOff?-1:drivingAudio.ignitionTime();
      resetInputTiming();remoteInput.setBlocked(remoteBlocked());
      if(resumeRadio){resumeRadio=false;cockpit.radio.power();}
      renderer.domElement.focus({preventScroll:true});
    }
  }):null;
  const keys=new Set(),remoteInput=createRemoteInput(),position=new THREE.Vector3(destinationPose?.x??world.roadCenter(startZ)-1.8,0,destinationPose?.z??startZ);
  let phoneHost=null,phoneLoading=false;
  position.y=destinationPose?.y??world.roadSurfaceAt(position.x,position.z);
  if(__FIELD_REVIEW__&&fieldReview)position.fromArray(fieldReview.start);
  // Only assets near the chosen start, while the loading curtain still covers
  // the view. This is also before the initial physical collision patch.
  await Promise.all([world.scannedProps.prepare(position),world.headlandModels?.prepare(position)]);
  await ui.progress('Preparing the drive…',68);
  const drivingConfig=params.get('route')==='river-of-hills'&&params.get('tune')==='crest-test'?{...cockpit.vehicleConfig,drivingTune:'crest-test'}:roadSedanConfig(cockpit.vehicleConfig,journey.free&&params.get('tune')!=='touring');
  const yieldOpening=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
  const physics=await createPhysics(world,position.x,position.z,drivingConfig,{deferRecovery:true,yieldOpening});
  const reach=installReach({route:reachRoute,storage:westPreview?browserStorage:undefined,preview:westPreview,
    canMeet:westPreview,scene,world,cockpit,physics,audio:drivingAudio,camera,params,
    onStop(){photography.clearFrontSeat();keys.clear();remoteInput.setBlocked(true);}});
  const story=flags.narrative?await createNarrative({
    app:$('app'),flags,world,county,scene,camera,cockpit,physics,car,environment,places,sound,
    audio:drivingAudio,storage:journey.storage,qa,lab,knowledge,previewSite:pickup?.site,
    referenceStart:__STORY_QA__&&qa&&params.has('referenceStart'),
    turnKey:ignitionKey,
    duck:active=>cockpit.radio.setVolume(muted?0:ui.settings.radio/100*(active?.15:1)),
    setView:mode=>toggleCamera(mode),
    releaseShot(preserveDrive=false){
      if(!preserveDrive){keys.clear();initialBrake=true;awaitPedalRelease=true;}
      drag=null;accumulator=0;post.resetMotion();
      remoteInput.setBlocked(remoteBlocked());
    },
    parkHere(morning){
      // Stop in place, keeping the same loaded colliders and world origin.
      // The coastal set never receives the real vehicle or its wheel contacts.
      const zero={x:0,y:0,z:0};
      physics.body.setLinvel(zero,true);physics.body.setAngvel(zero,true);
      physics.resetDrivetrain();poses.reset();cameras.reset();
      accumulator=0;keys.clear();drag=null;initialBrake=true;knowledge?.interrupt();
      if(morning){
        const elapsed=1800*7.35;
        environment.setState({elapsed,solarElapsed:elapsed,weatherAmount:.28,
          cloudCover:.75,wetness:.8,mist:.42,wind:.2});
        forceCloudUpdate=true;
      }
      post.resetMotion();
    },
    bookmark(){journey.checkpoint(county,position,carYaw(),0,true,world);knowledge?.save();},
    rest(approach){
      engineOff=true;engineTime=-1;rollingStart=false;
      drivingAudio.rearmIgnition();drivingAudio.setHorn(false);cockpit.radio.off();
      keys.clear();remoteInput.setBlocked(true);accumulator=0;
      // Only called under the opaque hold. Validate the remembered lane
      // against this version of the atlas before moving the actual body.
      const pose=windowReturnPose(county,approach)||driveStartPose(county,V6_COAST,V6_COAST.direction);
      initialBrake=true;drag=null;knowledge?.interrupt();
      if(pose){
        const {x,y,z,yaw}=pose,zero={x:0,y:0,z:0};
        const body=physics.body;
        body.setTranslation({x,y:y+1.2,z},true);
        body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
        body.setLinvel(zero,true);body.setAngvel(zero,true);physics.resetDrivetrain();
        for(let i=0;i<90;i++)physics.step(1/60,parked);
        body.setLinvel(zero,true);body.setAngvel(zero,true);
      }
      poses.reset();cameras.reset();toggleCamera('cockpit');syncPose(0);
      forceCloudUpdate=true;post.resetMotion();world.update(position);
    }
  }):null;
  const boarding=()=>reach.boarding||!!secondBell?.boarding||!!story?.pickup;
  await reach.ready(position);
  const crashVisuals=createCrashVisuals(scene,cockpit);
  const wreckNotice=$('wreck-notice');
  if(touchDevice)wreckNotice.textContent='Engine disabled · Game → Repair and reset car';
  const poses=createVehiclePose(physics),tyreSpray=createTyreSpray(scene);
  const cameras=createDrivingCameras(camera,world,cockpit,reduceMotion),contactShadow=createContactShadow(scene,world);
  const initialYaw=destinationPose?.yaw??Math.atan((world.roadCenter(startZ+1)-world.roadCenter(startZ-1))/2);physics.body.setRotation({x:0,y:Math.sin(initialYaw/2),z:0,w:Math.cos(initialYaw/2)},true);
  // Start in the actual car, with the local driving surface fully resident.
  await ui.progress('Loading nearby terrain…',72);
  // Keep the complete reserve for directed sequences and survey tools.
  // Ordinary driving fills the surrounding terrain after the opening.
  const progressive=!!(await openingSurvey)||!!(journey.free&&!flags.narrative&&!fieldReview&&!qa&&
    !westStart&&!params.has('encounter')&&Number.isFinite(destinationPose?.yaw));
  // The cloud field is independently rendered and uses only the sky
  // state and the starting point. Run its full panorama while building
  // nearby geometry. The ordinary update handles any later weather cut.
  if(departure&&progressive&&onCrosstown&&environmentSource==='overcast-hdr'){
    sky.position.copy(position);
    syncSky(environment.state,position);
    sky.userData.updateClouds(true);
    forceCloudUpdate=false;
  }
  world.vegetation.opening=true;
  await world.preloadAsync(position,{departureYaw:progressive?initialYaw:undefined,initialDistance:mobile?Infinity:220,onProgress:({completed,total})=>ui.progress(`Preparing the landscape… ${completed}/${total}`,72+12*completed/total,{paint:false})});
  world.openingHeights=null;
  await ui.progress('Filling the forest…',84);
  await world.vegetation.settleOpening(yieldOpening);
  world.vegetation.opening=false;
  coast.update(0,position,environment.state,null);
  await ui.progress('Finishing the scene…',90);
  const setKey=(name,on)=>{if((paused||story?.locked||film?.active||photography.active||recoveryTransition.active||physics.recovery.pending||phoneHost?.isOpen||boarding()||secondBell?.inputActive)&&on)return;if(on)keys.add(name);else keys.delete(name);if(on&&name!=='horn')remoteInput.takeover();};
  if(!touchDevice)for(const button of document.querySelectorAll('[data-control]')){
    const key=button.dataset.control;
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);setKey(key,true);button.classList.add('active');});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(ev,()=>{setKey(key,false);button.classList.remove('active');});
  }
  function reset(){if(!story?.locked&&!boarding()&&!paused&&!photography.active&&!recoveryTransition.active)physics.requestRecovery('manual');}
  const wiperNotice=document.createElement('output');
  wiperNotice.className='wiper-notice';wiperNotice.hidden=true;
  $('game-hud').append(wiperNotice);
  let noticeTimer;
  function notice(message){
    wiperNotice.textContent=message;wiperNotice.hidden=false;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>{wiperNotice.hidden=true;},1400);
  }
  const stopped=()=>Math.abs(lastVelocity)<=.25&&physics.vehicle.hasGroundContact();
  function switchParkingLights(){
    if(!stopped()){notice('Stop to use parking lights');return;}
    parkingLights=!parkingLights;
    notice(parkingLights?'Parking lights on':'Automatic lights');
  }
  function ignitionKey(){
    if(story?.locked&&!story.canTurn)return;
    if(physics.recovery.pending||recoveryTransition.active||boarding()||physics.damage.wrecked)return;
    if(!stopped()){notice('Stop to switch off');return;}
    if(!engineOff&&engineTime<readyAt)return;
    engineOff=!engineOff;rollingStart=false;keys.clear();
    if(engineOff){drivingAudio.rearmIgnition();notice(touchDevice?'Engine off · Settings → Engine':'Engine off · E to start');}
    else {
      startKey.hidden=true;
      void drivingAudio.startEngine();
      if(story?.locked){story.restart();remoteInput.setBlocked(remoteBlocked());}
    }
  }
  const dispatch=document.createElement('div');
  dispatch.className='patrol-call';dispatch.hidden=true;
  dispatch.setAttribute('role','status');dispatch.innerHTML='<small>Radio</small><span></span>';
  $('game-hud').append(dispatch);
  let dispatchTimer,nextCall=0;
  function playCountySound(kind){
    const fragment=drivingAudio.echo(kind);
    if(typeof fragment!=='string'||!fragment)return;
    dispatch.lastChild.textContent=fragment;dispatch.hidden=false;
    clearTimeout(dispatchTimer);
    dispatchTimer=setTimeout(()=>{dispatch.hidden=true;},3200);
  }
  function callDispatch(){
    if(plain)return;
    if(paused||film?.active||photography.active||boarding()||reach.riding||performance.now()<nextCall)return;
    nextCall=performance.now()+6000;
    playCountySound('dispatch');
  }
  cockpit.caretaker.onCall=callDispatch;
  function toggleLog(){
    if(plain)return;
    if(cockpit.caretaker.logOpen){cockpit.caretaker.stowLog();return;}
    if(paused||film?.active||photography.active||recoveryTransition.active||boarding())return;
    if(!stopped()){notice('Park to read the log');return;}
    if(cameras.mode!=='cockpit')toggleCamera('cockpit');
    let name='',distance=450;
    for(const p of world.authored().near(position.z,450)){
      const d=Math.hypot(p.x-position.x,p.z-position.z);
      if(d<distance){name=p.name;distance=d;}
    }
    lookYaw=0;lookPitch=COCKPIT_VIEW.pitch;drag=null;
    cockpit.caretaker.readLog(name||world.regionAt(position.z,position.x).name);
  }
  cockpit.caretaker.onBook=toggleLog;
  const mapping={KeyW:'gas',ArrowUp:'gas',KeyS:'reverse',ArrowDown:'reverse',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyX:'reverse',Space:'handbrake',KeyB:'brake',KeyH:'horn'};
  window.addEventListener('keydown',e=>{
    if(openingPending)return;
    if(film?.active){
      if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Tab')return;
      if(e.target.closest?.('.patrol-sound')&&['Space','Enter'].includes(e.code))return;
      e.preventDefault();
      if(!e.repeat&&['Escape','Space','Enter'].includes(e.code))film.stop();
      return;
    }
    if(!paused&&story?.locked&&!(flags.v7&&e.code==='Escape')){
      if(flags.v7&&e.code==='Space'&&!e.repeat)story.skip();
      if(!e.repeat&&e.code==='KeyE')ignitionKey();
      return;
    }
    if(['loading','error'].includes(document.body.dataset.uiState)||e.defaultPrevented||ui.key(e))return;
    const map=e.code==='KeyM'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest?.('input,select,textarea');
    if(e.code==='Escape'&&cockpit.caretaker.logOpen){e.preventDefault();cockpit.caretaker.stowLog();return;}
    if((e.code==='Escape'||map)&&!photography.active&&!photography.galleryOpen){
      e.preventDefault();
      if(!e.repeat&&!phoneHost?.isOpen&&!recoveryTransition.active&&!physics.recovery.pending)setPaused(true);
      return;
    }
    if(story?.pickup){if(mapping[e.code])e.preventDefault();return;}
    if(paused||photography.key(e)||e.target.closest?.('input,select,textarea'))return;
    if(mapping[e.code]){e.preventDefault();if(!e.repeat)setKey(mapping[e.code],true);}
    if(e.repeat)return;
    if(e.code==='KeyV'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault();
      const mode=cockpit.glazing.control(e.shiftKey);
      notice(e.shiftKey?mode:'Wipers · '+mode);
    }
    if(e.code==='KeyO'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)switchParkingLights();
    if(e.code==='KeyE'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)ignitionKey();
    if(e.code==='KeyY'&&!reach.riding&&!reach.boarding&&!e.ctrlKey&&!e.metaKey&&!e.altKey)callDispatch();
    if(e.code==='KeyL'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)toggleLog();
    if(e.code==='KeyR')reset();
    if(e.code==='KeyT'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)toggleRadio();
    if(e.code==='BracketLeft'){e.preventDefault();cockpit.radioTune(-1);}
    if(e.code==='BracketRight'){e.preventDefault();cockpit.radioTune(1);}
    if(e.code==='KeyC')toggleCamera();
  });
  window.addEventListener('keyup',e=>{if(mapping[e.code])setKey(mapping[e.code],false);});window.addEventListener('blur',()=>keys.clear());
  $('reset').addEventListener('click',reset);
  window.addEventListener('pagehide',()=>cockpit.radio.dispose());
  function toggleRadio(){if(!paused){if(cockpit.radio.enabled)cockpit.radio.off();else cockpit.radioPower();}}
  $('radio').addEventListener('click',toggleRadio);
  $('view').addEventListener('click',()=>toggleCamera());
  async function toggleFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape');}}catch{}}
  $('fullscreen').addEventListener('click',()=>{if(!paused)void toggleFullscreen();});
  let lookYaw=0,lookPitch=COCKPIT_VIEW.pitch,drag=null;
  let showingDoor=false;
  function toggleCamera(requested){
    if(((paused||film?.active||story?.pickup||story?.locked)&&!requested)||photography.active)return cameras.mode;
    // A continuous path between these mounts passes through the seat, roof
    // and rear window. Switch at the frame boundary and discard motion history.
    const mode=cameras.setMode(requested||(cameras.mode==='cockpit'?'third-person':'cockpit'),{immediate:true});
    post.resetMotion();
    showingDoor=false;lookYaw=0;lookPitch=mode==='cockpit'?COCKPIT_VIEW.pitch:.025;
    $('view').classList.toggle('active',mode==='third-person');$('view').setAttribute('aria-pressed',String(mode==='third-person'));
    $('view').setAttribute('aria-label',mode==='cockpit'?'Switch to third-person view':'Switch to cockpit view');
    $('view').title=(mode==='cockpit'?'Third-person':'Cockpit')+' · C';
    return mode;
  }
  const pickupCamera=createBoardingCamera({
    camera,cut:toggleCamera,
    begin(){
      const prior={mode:cameras.mode,yaw:lookYaw,pitch:lookPitch,door:showingDoor};
      const held=story?.pickup?.v6&&keys.has('gas');
      keys.clear();if(held)keys.add('gas');
      drag=null;drivingAudio.setHorn(false);remoteInput.setBlocked(true);
      cockpit.caretaker.stowLog();$('app').classList.add('boarding');
      return prior;
    },
    restore(prior){
      // A release during the cut has already cleared the pedal. Don't
      // synthesize throttle for someone who has lifted their finger.
      drag=null;
      toggleCamera(prior.mode);lookYaw=prior.yaw;lookPitch=prior.pitch;showingDoor=prior.door;
      $('app').classList.remove('boarding');remoteInput.setBlocked(remoteBlocked());
    }
  });
  let priorPhotoView=null;
  // Photograph the resident scene. Waiting for every queued forest job made
  // the shutter depend on distant scenery and forced unbounded upload bursts.
  const photography=__FIELD_REVIEW__&&fieldReview?fieldReview.photography:createPhotography({renderer,scene,camera,cockpit,post,seed:worldSeed,canEnter:()=>!paused&&!story?.locked&&!film?.active&&!physics.recovery.pending&&!recoveryTransition.active&&!boarding(),
    onEnter(){story?.interrupt();reach.photo(true);cockpit.caretaker.stowLog();ui.closeInfo();remoteInput.setBlocked(true);priorPhotoView={mode:cameras.mode,yaw:lookYaw,pitch:lookPitch};keys.clear();drag=null;toggleCamera('cockpit');lookPitch=.025;accumulator=0;quality.reset();sceneBudget.reset();previousCpuMs=null;},
    onExit(){reach.photo(false);keys.clear();drag=null;toggleCamera(priorPhotoView.mode);lookYaw=priorPhotoView.yaw;lookPitch=priorPhotoView.pitch;poses.reset();accumulator=0;previous=performance.now();quality.reset();sceneBudget.reset();previousCpuMs=null;}
  });
  if(westPreview||flags.passenger)photography.clearFrontSeat(flags.passenger);
  renderer.domElement.tabIndex=-1;
  $('instant-camera').addEventListener('click',()=>{if(!paused)photography.enter();});
  function rotateLook(dx,dy){
    showingDoor=false;
    const rotated=innerWidth<innerHeight,x=rotated?dy:dx,y=rotated?-dx:dy;
    const limit=photography.active?2.4:cameras.mode==='cockpit'?1.75:Math.PI;
    lookYaw=THREE.MathUtils.clamp(lookYaw-x*.003*ui.settings.sensitivity,-limit,limit);lookPitch=THREE.MathUtils.clamp(lookPitch-y*.0025*ui.settings.sensitivity,-1.15,.65);
  }
  renderer.domElement.addEventListener('wheel',e=>{
    if(paused||story?.pickup||film?.active||photography.galleryOpen||photography.capturing||recoveryTransition.active||physics.recovery.pending)return;
    e.preventDefault();
    if(photography.active){if(e.deltaY)photography.zoom(e.deltaY);return;}
    // Trackpad scrolling supplies both axes. A pinch gesture must not turn
    // the driver's head, and ordinary cursor movement never changes the view.
    if(e.ctrlKey)return;
    const unit=e.deltaMode===1?16:e.deltaMode===2?viewport().height:1;
    rotateLook(THREE.MathUtils.clamp(e.deltaX*unit,-120,120),THREE.MathUtils.clamp(e.deltaY*unit,-120,120));
  },{passive:false});
  renderer.domElement.addEventListener('pointerleave',()=>{if(!photography.active)photography.point(new THREE.Vector2(20,20));});
  renderer.domElement.addEventListener('pointerdown',e=>{if(paused||story?.locked||story?.pickup||photography.galleryOpen||photography.capturing)return;drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,id:e.pointerId};renderer.domElement.setPointerCapture(e.pointerId);});
  renderer.domElement.addEventListener('pointermove',e=>{
    if(paused||photography.galleryOpen||photography.capturing)return;
    if(cameras.mode==='cockpit'&&!photography.active)photography.point(new THREE.Vector2(e.offsetX/viewport().width*2-1,1-e.offsetY/viewport().height*2));
    if(!drag||drag.id!==e.pointerId)return;
    rotateLook(e.clientX-drag.x,e.clientY-drag.y);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  renderer.domElement.addEventListener('pointerup',e=>{if(!paused&&!photography.galleryOpen&&cameras.mode==='cockpit'&&drag&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<8){const portrait=innerWidth<innerHeight,x=portrait?e.clientY:e.clientX,y=portrait?innerWidth-e.clientX:e.clientY;const ndc=new THREE.Vector2(x/viewport().width*2-1,1-y/viewport().height*2);if(!photography.click(ndc))cockpit.click(ndc);}drag=null;});
  renderer.domElement.addEventListener('dblclick',()=>{if(paused||story?.pickup)return;if(photography.active){void photography.capture();return;}lookYaw=0;lookPitch=cameras.mode==='cockpit'?COCKPIT_VIEW.pitch:.025;});
  for(const ev of ['pointercancel','lostpointercapture'])renderer.domElement.addEventListener(ev,()=>{drag=null;});
  let previous=performance.now(),accumulator=0,frames=0,lastVelocity=0,frameMs=16,previousCpuMs=null;
  const pauseMenu=ui.menu;let resumeRadio=false;
  const heldTime=simulationWindow(),metrics=driveMetrics();
  let pendingSteps=0;
  function resetInputTiming(){metrics.interrupt();heldTime.reset();pendingSteps=0;keys.clear();drag=null;accumulator=0;previous=performance.now();post.resetMotion();quality.reset();sceneBudget.reset();previousCpuMs=null;}
  function setPaused(value){if(story?.locked&&!flags.v7)return;if(value)ui.open('pause');else ui.resume();}
  // Travel on the chart uses +Z. The car and the narrative face local -Z.
  function carYaw(){
    const {x,y,z,w}=car.quaternion;
    return Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
  }
  function saveJourney(){
    if(!started)return;
    story?.save();
    if(knowledge){
      knowledge.save();
      if(knowledge.persistenceError)journey.protect(knowledge.persistenceError);
    }
    if(!openingPending&&!film?.active&&!story?.locked&&!physics.recovery.pending&&
       !recoveryTransition.active&&!physics.damage.wrecked&&physics.vehicle.hasGroundContact())
      journey.checkpoint(county,position,carYaw(),0,true,world);
  }
  window.addEventListener('pagehide',saveJourney);
  let muted=false;
  function mixDriveSound(){
    const cabin=muted?0:ui.settings.sound/100;
    const radio=muted?0:ui.settings.radio/100;
    drivingAudio.setVolume(cabin);secondBell?.setVolume(cabin);
    cockpit.radio.setVolume(story?.ducking?radio*.15:radio);sound?.setVolume('radio',radio);
  }
  ui.connect({
    journey,
    onJourney(mode,restart){
      saveJourney();
      if(restart&&!journey.startOver())return false;
      location.replace(journeyLink(location.href,mode,hour));
      return true;
    },
    onPause(){story?.interrupt();saveJourney();cockpit.caretaker.stowLog();paused=true;secondBell?.suspend();reach.suspend();remoteInput.setBlocked(true);resetInputTiming();drivingAudio.setHorn(false);void drivingAudio.pause();resumeRadio=cockpit.radio.enabled;if(resumeRadio)cockpit.radio.suspend();},
    replayBlocked:()=>story&&!story.canReplay?'Replay between encounters':'Park to replay opening',
    canReplay:film||flags.v7?()=>story.canReplay&&!openingPending&&!recoveryTransition.active&&!physics.recovery.pending&&Math.abs(lastVelocity)<.25:undefined,
    onReplay(){if(flags.v7){story.replay();ui.resume();return;}pendingReplay=started||!launch.play;ui.resume();},
    onResume(){
      if(!started){journey.begin();driveGuard.start();}
      intro?.play();intro=null;secondBell?.resume();reach.resume();usageEvent('game_started');
      const first=!started;
      if(first){
        arrival?.commit();
        if(!lab&&!qa)knowledge?.update({position,heading:carYaw(),weather:environment.state,speed:0,dt:0});
      }
      started=true;
      if(film&&((first&&launch.play)||pendingReplay)){
        const replay=pendingReplay;pendingReplay=false;
        if(replay&&!first)visit={yaw:lookYaw,pitch:lookPitch,engineOff,rollingStart};
        // Play is the audio gesture. Keep the already settled simulation still
        // while the local banks initialise. A muted/unsupported device can play.
        openingPending=true;remoteInput.setBlocked(true);
        $('app').classList.add('recollecting');
        sound.opening(0);
        const unlock=drivingAudio.unlock(()=>{
          if(openingPending&&!ui.active)return film.prepare();
        });
        Promise.race([unlock,new Promise(resolve=>setTimeout(resolve,1800))]).then(()=>{
          openingPending=false;
          if(ui.active||graphicsLost)return;
          paused=false;rollingStart=false;engineOff=false;engineTime=-1;
          padHeld=pressed();resetInputTiming();film.start({replay});
        });
        return;
      }
      paused=false;remoteInput.setBlocked(remoteBlocked()||!!phoneHost?.isOpen);resetInputTiming();
      if(!automaticEntry||navigator.userActivation?.hasBeenActive)void drivingAudio.unlock();
      if(first&&!automaticEntry){
        if(flags.v7&&story?.elapsed>=40)drivingAudio.finishIgnition();
        else if(story?.phase==='disconnection')engineOff=true;
        else drivingAudio.startEngine();
      }
      if(resumeRadio){resumeRadio=false;cockpit.radio.power();}
      renderer.domElement.focus({preventScroll:true});
    },
    onFullscreen:toggleFullscreen,
    onPhoneController:openPhoneController,
    onReset:reset,
    carSettings(){
      const parked=stopped();
      return {parked,camera:cameras.mode==='cockpit'?'Chase view':'Driver’s seat',photo:'Take photo',
        engine:parked?(engineOff?'Start':'Stop'):'Stop first',
        lights:parked?(parkingLights?'On':'Auto'):'Stop first',wipers:cockpit.glazing.wiperMode,
        sound:muted?'Unmute':'Mute',radio:resumeRadio?'Turn off':'Turn on',previous:'Previous',tune:'Next station'};
    },
    onCarAction(name){
      if(name==='sound'){muted=!muted;mixDriveSound();return;}
      if(name==='wipers'){cockpit.glazing.control();return;}
      // The paused receiver remembers its station. A direct tuning action
      // must not start the previous stream as well.
      if(name==='radio'||name==='previous'||name==='tune')resumeRadio=false;
      ui.resume();
      if(paused)return;
      if(name==='camera')toggleCamera();
      if(name==='photo')photography.enter();
      if(name==='engine')ignitionKey();
      if(name==='lights')switchParkingLights();
      if(name==='radio')toggleRadio();
      if(name==='previous'||name==='tune')cockpit.radioTune(name==='previous'?-1:1);
    },
    onPanel(panel){countyMap.setPanel(panel);},
    onSetting(key){
      if(key==='sound'||key==='radio'){muted=false;mixDriveSound();}
    }
  });
  $('menu-toggle').addEventListener('click',()=>{if(!paused&&!story?.locked&&!photography.active&&!recoveryTransition.active&&!physics.recovery.pending)setPaused(true);});
  const journal=journey.free&&(!journey.openRoad||fieldReview)?createDiscoveryJournal({world,seed:worldSeed,pauseMenu,qa}):null;
  // Roadside sound and light can occur without the patrol UI or its journal.
  const echoes=journey.free&&(journey.openRoad||!plain)?createCountyEchoes({scene,world,known:journal?.state.found,playSound:playCountySound,qa}):null;
  const turnGuide=createTurnGuide(scene),hud=$('game-hud');
  const countyMap=createCountyMap({
    world,position,menu:pauseMenu,hud,showMap:ui.showMap,
    knowledge,discovered:journal?()=>journal.state.found:undefined,
    facing:()=>carYaw()+Math.PI,
    heading:()=>{
      // Follow the actual direction of travel, including reverse and slides.
      const {x,z}=physics.body.linvel();
      return Math.hypot(x,z)<.4?null:Math.atan2(x,z);
    }
  });
  const recoveryCurtain=document.createElement('div');recoveryCurtain.className='recovery-curtain';recoveryCurtain.setAttribute('aria-hidden','true');document.body.appendChild(recoveryCurtain);
  const recoveryTransition=createRecoveryTransition({
    onOpacity:value=>{recoveryCurtain.style.opacity=String(value);recoveryCurtain.style.pointerEvents=value>0?'auto':'none';},
    relocate(){knowledge?.interrupt();secondBell?.cancelBoarding();reach.cancel();remoteInput.setBlocked(true);physics.completeRecovery();keys.clear();accumulator=0;lookYaw=0;lookPitch=cameras.mode==='cockpit'?COCKPIT_VIEW.pitch:.025;cameras.reset();poses.reset();post.resetMotion();syncPose(0);world.update(position);},
    // Resident forest impostors cover unfinished tree jobs. A slow/stalled
    // worker must not trap the driver behind black once the ground is ready.
    ready:()=>world.readyAround(position,180,{detail:false}),
    detailReady:()=>world.readyAround(position,180),
    onFinish(){keys.clear();accumulator=0;post.resetMotion();previous=performance.now();}
  });
  const remoteBlocked=()=>paused||story?.locked||!!film?.active||document.hidden||photography.active||photography.galleryOpen||photography.capturing||recoveryTransition.active||physics.recovery.pending||boarding()||!!secondBell?.inputActive;
  const touch=touchDevice?touchControls.createTouchDrive({
    app:$('app'),blocked:()=>remoteBlocked()||openingPending||!!phoneHost?.isOpen,
    action(name){
      if(name==='map')setPaused(true);
      else if(name==='settings')ui.open('pause','settings');
    }
  }):null;
  // The renderer has stopped, so a later frame cannot clear held throttle
  // or pause sound. Reuse the safe lane checkpoint, never the broken frame.
  // A device can be lost while the opening pipelines are compiling,
  // before the audio listeners below have been registered.
  let unbindDrivingAudio;
  stopDrive=()=>{
    paused=true;
    keys.clear();
    remoteInput.setBlocked(true);
    touch?.refresh();
    recoveryCurtain.hidden=true;
    saveJourney();
    window.removeEventListener('pagehide',saveJourney);
    story?.interrupt();
    cockpit.radio.suspend();
    film?.dispose();
    tyreSpray.dispose();
    nightLighting.dispose();
    unbindDrivingAudio?.();drivingAudio.dispose();
  };
  async function openPhoneController(){
    if(phoneLoading)return;ui.closeInfo();phoneLoading=true;
    try{
      if(!phoneHost){const {createPhoneHost}=await import('./phone-host.js');phoneHost=createPhoneHost({button:$('phone-controller'),input:remoteInput,blocked:remoteBlocked,onClose:()=>{if(remoteInput.state.connected&&ui.state.screen==='paused')ui.resume();previous=performance.now();post.resetMotion();if(!paused){void drivingAudio.unlock();renderer.domElement.focus({preventScroll:true});}}});}
      keys.clear();accumulator=0;drivingAudio.setHorn(false);void drivingAudio.pause();phoneHost.open();
    }catch{$('phone-controller').title='Phone controller could not load. Click to retry.';}
    finally{phoneLoading=false;}
  }
  window.addEventListener('pagehide',()=>{phoneHost?.dispose();phoneHost=null;});
  let renderWheels={wheels:[]},renderControls=keys,qaReplayController=null;
  let qaNativeTracing=false,qaNativeStart=null;const qaNativeFrames=[];
  const qaSystemSnapshot=()=>({quality:structuredClone(quality.state),sceneQuality:structuredClone(sceneBudget.state),proxies:world.countySilhouettes?.state,
    grassDetail:world.undergrowth?.state.groundDetail,reflections:post.reflections.state,
    vegetation:world.vegetation.state,loadedChunks:world.chunks.size,generationRevision:world.streamRevision,
    snowOverride:environment.state.snowOverride});
  function syncPose(dt,alpha=1){
    if(qaReplayController?.active){const pose=qaReplayController.apply();position.copy(car.position);lastVelocity=pose.speed;renderWheels=pose.wheels;return;}
    const pose=poses.sample(alpha),p=pose.position,q=pose.rotation;positionVehicleModel(position,p,q,cockpit.bodyToModelY);
    car.position.copy(position);car.quaternion.copy(q);lastVelocity=physics.speed();renderWheels={wheels:pose.wheels,drivetrain:physics.drivetrain};
    const gaze=pickupCamera.update(story?.pickup);
    if(showingDoor&&Math.abs(lastVelocity)>.65){
      lookYaw=THREE.MathUtils.damp(lookYaw,0,3.6,dt);
      if(Math.abs(lookYaw)<.001)showingDoor=false;
    }
    // A single stationary insert during the return. Driver input and
    // steering take precedence, including at the first frame of motion.
    let key=cameras.mode==='cockpit'&&!gaze ? story?.keyFocus||0 : 0;
    if(key)key*=1-THREE.MathUtils.smoothstep(Math.max(Math.abs(lastVelocity)*.26,Math.abs(lookYaw),Math.abs(lookPitch-COCKPIT_VIEW.pitch)),0,.31);
    if(flags.v6)cockpit.reachKey(story?.keyGrip(engineTime)??0);
    renderWheels.returnLight=key;
    const arrival=story?.pickup;
    renderWheels.doorLight=gaze&&arrival?.v6?arrival.angle||0:0;
    if(arrival?.v6&&arrival.id==='stranger'&&arrival.phase==='entry'){
      const t=arrival.age,turn=THREE.MathUtils.smoothstep;
      renderWheels.glance=turn(t,2.17,3.23)*(1-.22*turn(t,3.56,4.37))*(1-turn(t,5.07,6.26));
    }
    renderWheels.storyDusk=(flags.v6||flags.v7)&&!film?.active&&startKey.hidden;
    cameras.update(dt,car,position,gaze?.yaw??lookYaw+.162*key,gaze?.pitch??lookPitch-.372*key,lastVelocity,pose.wheels[0]?.steering||0,physics.body.linvel(),physics.drivetrain.handling);
    if(key){
      camera.fov-=key*29;
      camera.updateProjectionMatrix();
    }
    pickupCamera.frame(car);
    photography.updateView(mobile&&cameras.mode==='third-person'&&!cameras.transitioning&&
      !story?.pickup&&!story?.locked&&!film?.active&&Math.abs(lookYaw)<.45&&camera.position.distanceToSquared(position)>25);
    const steer=pose.wheels[0]?.steering||0;cockpit.wheel.rotation.z=THREE.MathUtils.damp(cockpit.wheel.rotation.z,THREE.MathUtils.clamp(steer*5.5,-1.6,1.6),8,dt);
  }
  let openingPass;
  function render(dt,alpha=1,opening=false,elapsed=dt){
    if(photography.capturing)return;
    if(physics.recovery.pending&&!recoveryTransition.active){keys.clear();accumulator=0;recoveryTransition.request(physics.recovery.reason);}
    recoveryTransition.update(dt);
    renderer.info.reset();syncPose(dt,alpha);environment.region=world.regionAt(position.z,position.x);environment.townFog=world.fogTownAt(position.z);const cover=reach.cover(position);
    environment.update(dt,position,cover);
    if(cover){
      environment.ambient.intensity*=1-cover*(.76-.43*reach.pool);
      environment.sun.intensity*=1-cover*.97;
    }
    const state=environment.state;
    const hideNavigation=paused||story?.locked||!!story?.pickup||!!film?.active||photography.active||recoveryTransition.active;
    if(film?.active){
      cockpit.cabin.position.copy(position);cockpit.cabin.quaternion.copy(car.quaternion);
      film.frame(camera,car);
    }else if(echoes&&!hideNavigation&&!physics.recovery.pending&&!physics.damage.wrecked&&!boarding()&&!reach.riding){
      echoes.update(dt,position,state,Math.abs(lastVelocity)*3.6,engineTime>=readyAt,cockpit.radio.enabled);
    }
    if(flags.v7)state.countyClosing=story.phase==='continued'?0:story.elapsed;
    world.updateWeather(state);
    countyMap.update(hideNavigation,Math.abs(lastVelocity),story?.roadsideHint);
    turnGuide.update(dt,countyMap.turn,hideNavigation||hud.inert,state.daylight);
    setFogPlayerPosition(position.x,position.z);setFogGroundHeight(world.groundHeightAt(position.x,position.z));
    // Preserve the last safe reserve while the unsafe pose fades away. Moving
    // streaming to an immersed car used to evict the scenery needed to return.
    if(!physics.recovery.pending)world.update(position,{recovery:recoveryTransition.state.opacity>=1,viewer:camera.position,orientation:car.quaternion});
    freeField?.update(position);
    coast.update(dt,position,state,null);
    // No mirror, shadow or postprocessing work is visible beneath full black.
    // Keep simulation paused and the streaming loop cooperative until ready.
    if(recoveryTransition.state.opacity>=1){story?.interrupt();reach.cancel();frames++;return;}
    renderer.userData.runtime.timing.begin();
    try{
    const braking=!film?.active&&(renderControls.has('brake')||renderControls.has('handbrake')||physics.drivetrain.directionBrake);
    crashVisuals(dt,physics,camera,Math.abs(lastVelocity));
    if(wreckNotice.hidden===physics.damage.wrecked)wreckNotice.hidden=!physics.damage.wrecked;
    // Sidelights illuminate the lenses and tails without a fog beam. The
    // normal automatic beams take over as soon as the car pulls away.
    if(parkingLights&&(Math.abs(lastVelocity)>.5||film?.active||story?.locked))parkingLights=false;
    headlampLevel=engineOff||film?.active&&engineTime<0?0:THREE.MathUtils.clamp((1-state.daylight)*.95+state.mist*.30+state.weatherAmount*.20,0,1);
    if(!engineOff)headlampLevel=Math.max(headlampLevel,cover*.91);
    if(parkingLights)headlampLevel=0;
    headlamps.setLevel(headlampLevel,parkingLights);
    // Keep the parked tail lenses and their wet-road return in agreement
    // through the opening and first key prompt. The motor is still off.
    const tailLevel=parkingLights ? .38 : flags.v6&&(!startKey.hidden||film?.active) ? .21 : headlampLevel;
    nightLighting.update(dt,position,state,car.quaternion,braking,physics.damage.lamps,tailLevel);post.setBeacon(nightLighting.atmosphere);
    if(acousticRevision!==world.streamRevision){acousticRevision=world.streamRevision;acousticEmitters=[...world.chunks.values()].flatMap(c=>(c.group.userData.buildings||[]).map(neonPlan).filter(Boolean));}
    const contact=physics.audioState();
    tyreSpray.update(dt,contact,state);
    const drive=physics.drivetrain;
    const starting=engineTime<readyAt;
    const motor=starting?{...drive,displayGear:'P',rpm:startRPM(engineTime,drive.rpm),
      load:0,idleGain:THREE.MathUtils.smoothstep(engineTime,1.1,1.51)}:drive;
    if(!qaReplayController?.active){
      renderWheels.drivetrain=motor;
      renderWheels.engineTime=engineTime;
      renderWheels.motion=reduceMotion.matches||photography.active||drive.damage?.wrecked||recoveryTransition.active
        ?null:engineMotion(motion,engineTime,motor.rpm,contact.speed??Math.abs(lastVelocity),dt);
    }
    const remembered=story?.coastal;
    const idle=remembered?.stationary?{...motor,rpm:780,load:0,idleGain:1}:remembered?{...motor,rpm:1270+remembered.kph*15,load:.23,idleGain:1}:motor;
    camera.getWorldDirection(audioForward);drivingAudio.update(remembered?.kph??Math.abs(lastVelocity)*3.6,dt,state,idle,{position:camera.position,forward:audioForward,cockpit:film?.active?film.cabin:cameras.mode==='cockpit',contact:remembered?{...contact,speed:remembered.kph/3.6}:contact,parkingLights,handbrake:!remembered&&renderControls.has('handbrake'),shelter:remembered?.shelter??cover,canopy:remembered?0:world.forestAt(position.x,position.z),emitters:remembered?[]:acousticEmitters});drivingAudio.setHorn(renderControls.has('horn'));
    cockpit.cabin.position.copy(position);cockpit.cabin.quaternion.copy(car.quaternion);
    const valid=!paused&&!document.hidden&&!film?.active&&!photography.active&&!recoveryTransition.active&&!physics.recovery.pending&&!physics.damage.wrecked;
    if(valid&&!story?.locked&&!qaReplayController?.active&&!lab){
      const heading=carYaw(),grounded=physics.vehicle.hasGroundContact();
      knowledge?.update({position,heading,speed:-lastVelocity,weather:state,dt,grounded});
      if(grounded)journey.checkpoint(county,position,heading,dt,false,world);
    }
    if(story){
      story.update(dt,position,-lastVelocity,state,cameras.mode,renderControls,valid,cameras.transitioning,
        engineTime>=readyAt,contact.impacts?.length>0,!!drag||renderControls.size>0,elapsed);
      // Take a stationary cut on the very frame the actor changes pose.
      if(pickupCamera.shot!==boardingShot(story.pickup))syncPose(0,alpha);
    }
    reach.update(dt,position,lastVelocity,cameras.mode==='third-person',
      !paused&&!film?.active&&!photography.active&&!recoveryTransition.active&&!physics.recovery.pending&&!physics.damage.wrecked,
      state.rainIntensity,cameras.transitioning);
    secondBell?.update(dt,position,lastVelocity,camera.position,audioForward,!paused&&!photography.active&&!recoveryTransition.active&&!physics.recovery.pending,physics.vehicle.hasGroundContact(),!renderControls.has('left')&&!renderControls.has('right')&&!renderControls.has('brake')&&!renderControls.has('handbrake')&&Math.abs(physics.drivetrain.handling?.steer??0)<.08,state);
    sky.position.copy(position);syncSky(state,position);sky.userData.updateClouds(forceCloudUpdate);forceCloudUpdate=false;refreshSkyLighting(state);scene.environmentIntensity*=1-cover*(.87-.29*reach.pool);
    cockpit.coachwork.update(dt,position,cameras.mode==='third-person'&&cover<.5,mobile||quality.state.reflectionTier==='reduced');
    contactShadow.update(position,car.quaternion,cameras.mode==='third-person',qaReplayController?.vehicle||physics.vehicle);
    const shore=story?.coastal;
    const draw=()=>cockpit.update(shore?.kph??Math.abs(lastVelocity)*3.6,dt,car,position,state,renderWheels,braking,()=>{post.update(dt,state,{speed:Math.abs(lastVelocity),chase:cameras.mode==='third-person',reduced:reduceMotion.matches,reset:recoveryTransition.active||cameras.transitioning});post.setHeadlamps(headlamps.beams,headlamps.level*(.12+state.mist*.68));if(opening)openingPass=post.renderOpening(yieldOpening);else post.render(dt);});
    if(shore)story.renderShore(draw);else draw();
    photography.render();
    if(valid)journal?.update(dt,position);
    }finally{renderer.userData.runtime.timing.end();}
    frames++;
    if(frames%15===0||frames===1){$('season').textContent=`${state.daylight<.1?'NIGHT':state.season.toUpperCase()} · ${state.weather.toUpperCase()}`;$('hud-region').textContent=environment.region.name.replaceAll('_',' ');$('route-distance').textContent=`ROUTE ${Math.max(0,(180-position.z)/1000).toFixed(1)}`;$('radio').classList.toggle('active',cockpit.radio.enabled);$('status').textContent=`${physics.drivetrain.displayGear} · ${Math.round(Math.abs(lastVelocity)*3.6)} km/h`;}
  }
  // Prewarm the actual handoff rig. An explicit seated link retains its eye.
  if(flags.v7&&story.camera&&!params.has('view'))toggleCamera(story.camera);
  else if(params.get('view')==='chase'||(touchDevice||launch.play||westStart||onCrosstown||scenic)&&params.get('view')!=='cockpit')toggleCamera('third-person');
  // A parked review link starts with the passenger side in view. Real drives
  // never move the camera for an encounter. Manual look always takes over.
  if(westStart&&params.get('stop')==='1'){
    showingDoor=true;
    lookYaw=cameras.mode==='cockpit'?1.58:-.82;
  }
  await ui.progress('Settling the suspension…',92);
  for(let i=0;i<90;i++){
    physics.step(1/60,launch.play||initialBrake?parked:keys);
    if(i%10===9)await yieldOpening();
  }
  poses.reset();syncPose(0);
  // The cabin follows the interpolated pose only inside cockpit.update.
  // At compile time it is still at the asset origin, kilometres outside
  // this frustum. Place it and the wheel shadow without advancing the sim.
  cockpit.cabin.position.copy(position);
  cockpit.cabin.quaternion.copy(car.quaternion);
  contactShadow.update(position,car.quaternion,cameras.mode==='third-person',physics.vehicle);
  await post.settleReflections();
  // Warm the exact HDR target and active camera. Three's WebGPU compiler
  // yields between shader builds and bounds concurrent GPU pipeline work.
  await ui.progress('Preparing the view…',94);
  const previousTarget=renderer.getRenderTarget();
  try{
    renderer.setRenderTarget(post.targets.scene);
    let progress=94;
    await compileDeparture(renderer,scene,camera,environment.preRainDust,world.hill?.materials.fence,({loaded,total})=>{
      const stage=94+Math.floor(4*loaded/Math.max(total,1));
      if(stage>progress){progress=stage;ui.progress('Preparing the view…',stage,{paint:false});}
    });
  }finally{renderer.setRenderTarget(previousTarget);}
  await cockpit.coachwork.compile();
  await post.compilePresentation();
  await ui.progress('Checking the view…',99);
  render(0,1,true);await openingPass;await finishOpeningFrame(renderer);
  // Keep more than 2.8 km of surveyed reserve even if connectivity
  // disappears. Hold at the edge and automatically retry with backoff.
  let retryAt=0,retryDelay=1000,loadingRoads=false,nextRoadNotice=0;
  function extendRoads(){
    if(!roadStream||roadStream.ready||loadingRoads||performance.now()<retryAt)return;
    loadingRoads=true;
    roadStream.load().catch(()=>{
      retryAt=performance.now()+retryDelay;
      retryDelay=Math.min(15000,retryDelay*2);
    }).finally(()=>{loadingRoads=false;});
  }
  extendRoads();
  // Slow swap chains may deliver no RAFs during GPU work. Borrow small
  // browser idle slices, ending at one fully staged tile. Only the normal
  // frame may publish it, update coverage or advance the vehicle.
  let idlePending=false;
  function prepareNextTile(){
    if(idlePending||!globalThis.requestIdleCallback||world.chunkJob?.ready||
       (!world.chunkJob&&world.streamCursor>=world.pendingChunks.length))return;
    idlePending=true;
    requestIdleCallback(deadline=>{
      idlePending=false;
      if(paused||graphicsLost||document.hidden||world.disposed||world.preloading||
         recoveryTransition.active||physics.recovery.pending||photography.active||film?.active)return;
      const slice=Math.min(5,deadline.timeRemaining()-2);
      if(slice>=1)prepareWhileGpuBusy(world,{desktop:true,slice});
      if(slice>=1&&world.targetKeys.has(world.chunkJob?.key))prepareNextTile();
    });
  }
  const driveFrame=now=>{
    if(roadStream&&!roadStream.ready){
      extendRoads();
      if(!insideDeparture(position)){
        previous=now;heldTime.reset();pendingSteps=0;
        if(now>=nextRoadNotice){notice('Waiting for county roads…');nextRoadNotice=now+1800;}
        return;
      }
    }
    const callbackStart=performance.now();
    const elapsed=Math.max(0,(now-previous)/1000);
    touch?.refresh();
    const input=remoteInput.sample(keys,performance.now(),remoteBlocked()||!!phoneHost?.isOpen);
    renderControls=boardingControls(story?.pickup,touch?touch.sample(input):input);
    if(paused||document.hidden||photography.capturing||photography.galleryOpen||phoneHost?.isOpen){previous=now;metrics.interrupt();heldTime.reset();pendingSteps=0;quality.reset();sceneBudget.reset();world.streamWorkBudget?.reset();previousCpuMs=null;renderer.userData.runtime.frameQueue.consumeBackpressure();return;}
    if(film?.active||story?.locked||!startKey.hidden){
      const down=pressed();
      if(down&&!padHeld){
        if(flags.v7)story.skip();
        else if(film?.active)film.skip();
        else ignitionKey();
      }
      padHeld=down;
    }
    if(film?.active){
      if(film.held){previous=now;return;}
      film.tick();
    }
    const budgetActive=!film?.active&&!photography.active&&!recoveryTransition.active&&!physics.recovery.pending;
    const submit=renderer.userData.runtime.frameQueue.available(now);
    const driving=budgetActive&&!story?.locked&&!secondBell?.boarding;
    if(!driving)metrics.interrupt();
    if(driving){
      // Control input is sampled on RAF even when the previous view is
      // still on the GPU. Keep elapsed for weather, frame stats and audio.
      accumulator+=heldTime.advance(elapsed,submit);
    }else{
      heldTime.reset();
      if(secondBell?.boarding)accumulator=0;
      if(!submit)return;
    }
    engineTime=rollingStart?readyAt+now/1000:engineOff?-1:drivingAudio.ignitionTime();
    const pedal=renderControls.has('gas')||renderControls.has('reverse');
    if(!pedal)awaitPedalRelease=false;
    if(initialBrake&&pedal&&!awaitPedalRelease&&!story?.locked)initialBrake=false;
    const controls=initialBrake||engineTime<readyAt||reach.boarding?parked:renderControls;
    const count=Math.floor(accumulator*60);
    if(count)poses.step(1/60,controls,count);
    accumulator-=count/60;
    pendingSteps+=count;
    if(!submit){
      if(count&&engineTime>=readyAt&&!story?.coastal&&!qaReplayController?.active)
        drivingAudio.followCrank(physics.drivetrain);
      if(!graphicsLost)prepareWhileGpuBusy(world,{desktop:true});
      return;
    }
    const physicsSteps=pendingSteps;pendingSteps=0;
    const gpuBackpressure=renderer.userData.runtime.frameQueue.consumeBackpressure();
    previous=now;
    if(budgetActive){
      sceneBudget.update(elapsed*1000,{cpuMs:previousCpuMs,gpuBackpressure,ratio:quality.state.ratio,baseRatio:quality.state.baseRatio,minRatio:quality.state.minRatio});
      quality.update(elapsed*1000,{cpuMs:previousCpuMs,gpuBackpressure,allowReduction:sceneBudget.pixelReductionReady});
      applySceneQuality();
    }else{quality.reset();sceneBudget.reset();previousCpuMs=null;}
    frameMs=frameMs*.95+elapsed*1000*.05;
    const dt=driving?driveSeconds(elapsed):Math.min(elapsed,.1);
    render(photography.active?0:dt,photography.active||secondBell?.boarding?1:accumulator*60,false,elapsed);
    renderer.userData.runtime.frameQueue.submitted();
    if(driving)metrics.submit(performance.now(),Math.abs(lastVelocity)*3.6);
    if(budgetActive){
      // Two frames in flight remove fence bubbles, but browsers may give
      // no idle callbacks between them. Recover a slice from an already
      // missed refresh during sustained GPU waits, inside the CPU budget.
      if(gpuBackpressure&&elapsed>.040&&performance.now()-callbackStart<targetMs-4)
        prepareWhileGpuBusy(world,{desktop:true,slice:2});
      prepareNextTile();
    }
    if(budgetActive)touch?.meters(Math.abs(lastVelocity),physicsSteps);
    if(budgetActive)ui.recordFrame(elapsed*1000);
    const callbackMs=performance.now()-callbackStart;previousCpuMs=budgetActive?callbackMs:null;
    if(driving&&renderer.userData.runtime.probe)renderer.userData.runtime.probe(callbackMs,physicsSteps);
    world.streamWorkBudget?.observeFrame({cpuMs:callbackMs,frameMs:elapsed*1000,active:budgetActive});
    if(qaNativeTracing){
      qaNativeFrames.push({frame:frames,elapsedMs:elapsed*1000,simulationDt:dt,physicsSteps,callbackMs,
        storyPhase:story?.phase,riderPhase:story?.riderPhase,boardingShot:pickupCamera.shot,transitioning:cameras.transitioning,
        position:position.toArray(),speed:Math.abs(lastVelocity)*3.6,pendingChunks:world.pendingChunks.length-world.streamCursor+(world.chunkJob?1:0),
        residentChunks:world.chunks.size,treeJobs:world.vegetation.pending.size,treeRecords:world.vegetation.records.size,
        streamBudget:world.streamWorkBudget?.state,drawCalls:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,
        recoveryCount:physics.recovery.count,snowBlend:environment.state.snowBlend});
      if(qaNativeFrames.length>360)qaNativeFrames.shift();
    }
  };
  function animateGame(now){
    if(graphicsLost)return;
    try{driveFrame(now);}
    catch(error){
      // A thrown frame otherwise leaves a frozen picture and looping sound.
      // Keep the exception in the console and offer a clean, lower-cost retry.
      console.error('Drive interrupted',error);
      graphicsLost=true;
      driveGuard.fail();
      renderer.setAnimationLoop(null);
      ui.fail();
      document.querySelector('#error h1').textContent='Drive interrupted';
      const type=error instanceof RangeError?'RangeError':error instanceof TypeError?'TypeError':'Error';
      const api=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2';
      document.querySelector('#error p').textContent='Reload to continue from your last save. ('+api+' · '+type+')';
      stopDrive();
    }
  }
  if(!graphicsLost&&(!__FIELD_REVIEW__||!fieldReview))renderer.setAnimationLoop(animateGame);
  // Setting canvas.width or height clears the presented WebGL frame. On a
  // slow GPU WebKit can show black while the replacement waits in the queue.
  // Keep the phone's drawing buffer and post targets at their launch size.
  // CSS fills the live viewport, and the projection matches that displayed
  // aspect so rotation or Safari toolbar motion doesn't stretch the scene.
  let appliedViewport=v,appliedDpr=devicePixelRatio,resizeTimer;
  function resizeDrive(){
    if(graphicsLost||photography.capturing)return;
    const next=viewport(),{width,height}=next;
    if(!width||!height)return;
    if(width===appliedViewport.width&&height===appliedViewport.height&&
       (safe||appliedDpr===devicePixelRatio))return;
    appliedViewport=next;
    appliedDpr=devicePixelRatio;
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    if(safe)post.resetMotion();
    else{
      const limits=renderPixelLimits(width,height,appliedDpr,mobile,reduced);
      const ratio=presentationPixelRatio(width,height,appliedDpr,mobile,reduced);
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      quality.setViewportLimits(limits.baseRatio,limits.minRatio);
      renderer.setSize(width,height);
      post.resize(width,height);
    }
    photography.resize(width,height);
    quality.reset();sceneBudget.reset();previousCpuMs=null;
  }
  // Android browser bars and desktop window drags emit bursts of resizes.
  // Reallocating every attachment at every intermediate size clears the
  // live canvas and can stall the GPU. CSS scales the last view meanwhile.
  function scheduleResize(){
    if(safe)return resizeDrive();
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(resizeDrive,140);
  }
  window.addEventListener('resize',scheduleResize);
  // The toolbar may already have moved during county loading.
  resizeDrive();
  document.addEventListener('visibilitychange',()=>{
    remoteInput.setBlocked(document.hidden||remoteBlocked());
    keys.clear();drag=null;accumulator=0;post.resetMotion?.();quality.reset();sceneBudget.reset();previousCpuMs=null;
    if(document.hidden){
      saveJourney();story?.interrupt();secondBell?.suspend();reach.suspend();
    }else{
      previous=performance.now();
      if(!paused)reach.resume();
    }
  });
  // Let the story release its current take before the mixer suspends.
  if(!graphicsLost)unbindDrivingAudio=bindDrivingAudio(drivingAudio,{
    playing:()=>!paused&&!phoneHost?.isOpen,pending:()=>openingPending,film
  });
  window.__everwild={driveMetrics:()=>({...metrics.read(),frames,speed:Math.abs(lastVelocity)*3.6,
    backend:renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2',queue:renderer.userData.runtime.frameQueue.state,
    chunks:world.chunks.size,lateGround:world.lateGroundUpdates||0,drawCalls:renderer.info.render.drawCalls,
    triangles:renderer.info.render.triangles}),snapshot:()=>({tyreWake:tyreSpray.state,damage:physics.damage,debrisCount:physics.debris.pieces.length,secondBell:secondBell?.state,homecoming:reach.state,renderProfile:mobile?'mobile':'desktop',safeGraphics:safe,recoveryGraphics:reduced,riderPhase:story?.riderPhase,roadsideHint:!!story?.roadsideHint,clouds:{...sky.userData.clouds},phoneController:remoteInput.state,journal:journal?.state,mode:journey.mode,paused,photography:photography.state,seed:worldSeed,frames,recovery:{...physics.recovery,transition:recoveryTransition.state},boundary:{...world.backdrop.state,limit:world.boundary().limit(position.z,position.x<world.roadCenter(position.z)?-1:1),distance:Math.abs(world.boundary().offset(position.x,position.z)),lakeCache:world.boundary().cacheSize},speed:Math.abs(lastVelocity)*3.6,drivetrain:{...physics.drivetrain},position:position.toArray(),look:[lookYaw,lookPitch],cockpit:cockpit.state,camera:cameras.state,wheels:physics.wheelState().wheels,audio:drivingAudio.state,weather:environment.state,driverEye:driverEye.toArray(),chunks:world.chunks.size,scenery:world.state,buildings:world.loadedBuildings(),place:world.regionAt(position.z,position.x),road:{...world.roadSection(position.z),character:world.route.characterAt(position.z).kind},branch:world.branchAt(position.z),roadside:world.roadsideNear(position.z),memory:{...renderer.info.memory},render:renderCounters(renderer),frameMs,quality:quality.state,sceneQuality:sceneBudget.state,interpolation:accumulator*60,viewport:viewport(),ao:ao.enabled,post:post.state,lighting:{dust:lightDust.state,probeBakes:1,runtimeProbeBakes:0,environmentSource,intensity:scene.environmentIntensity,night:nightLighting.state,headlightPreset:HEADLAMP_PROFILE,headlights:headlamps.state},headlamps:headlampLevel})};
  Object.assign(window.__everwild,{county:()=>({id:COUNTY.id,version:COUNTY.version,...county.manifest.statistics,roads:county.manifest.roads.length,roadCache:county.cacheSize})});
  // No readbacks or per-frame logging in a normal drive. A benchmark
  // explicitly enables the trace after start and reads it once at the end.
  if(params.get('stats')==='1'){
    const {installDriveProbe,attachDriveReport}=await import('./render/drive-probe.js');
    installDriveProbe(window.__everwild,renderer,post,()=>rendererDiagnostics(renderer));
    attachDriveReport(window.__everwild);
  }
  if(__STORY_QA__&&params.has('qa')&&story)
  {
    window.__everwild.narrative=story.qa;
    if(params.has('roadTest')){
      const {createRoadTest}=await import('../tests/story-v6-driver.js');
      window.__everwild.roadTest=createRoadTest({story,film,county,car,world,physics,poses,cockpit,touch,
        camera,cameras,position,syncPose,environment,knowledge,render,carYaw,journey,post,
        engine:()=>{engineTime=engineOff?-1:drivingAudio.ignitionTime();return engineTime>=readyAt;},view:toggleCamera,look:(yaw,pitch)=>{lookYaw=yaw;lookPitch=pitch;}});
    }
  }
  if(params.has('qa')){
    qaReplayController=createReplayController({world,environment,renderer,camera,car,cockpit,physics,render,setView:toggleCamera,post,refreshClouds(){forceCloudUpdate=true;},resetPose(){poses.reset();accumulator=0;cameras.reset();}});
    Object.assign(window.__everwild,{
      replayCapture:async input=>{knowledge?.interrupt();forceCloudUpdate=true;const replay=await qaReplayController.prepare(input);return {replay,snapshot:window.__everwild.snapshot()};},
      replayState:()=>qaReplayController.state,
      rendererInfo:()=>rendererDiagnostics(renderer),
      patrol:()=>({film:film?.state,coast:coast.state,echoes:echoes?.state,engineTime,engineOff}),
      forceEcho:(kind,age)=>echoes?.force(kind,age),
      streamingDiagnostics:()=>world.streamDiagnostics?.state??null,
      textureDelivery:()=>textureDelivery.state,
      renderResources:()=>({...inspectRenderResources(scene),trackedDevice:structuredClone(renderer.info.memory),post:post.state.fullResolutionTargets}),
      startNativeLoop:(controls=[])=>{qaReplayController.clear();qaNativeFrames.length=0;qaNativeTracing=true;if(paused)setPaused(false);keys.clear();for(const control of controls)keys.add(control);previous=performance.now();qaNativeStart=qaSystemSnapshot();renderer.setAnimationLoop(animateGame);return window.__everwild.snapshot();},
      setNativeControls:(controls=[])=>{keys.clear();for(const control of controls)keys.add(control);},
      motionSnapshot:()=>({frame:frames,position:position.toArray(),quaternion:car.quaternion.toArray(),bodyQuaternion:physics.body.rotation(),speed:physics.speed(),recovery:{count:physics.recovery.count,pending:physics.recovery.pending},streaming:{revision:world.streamRevision,loaded:world.chunks.size,pending:world.pendingChunks.length-world.streamCursor+(world.chunkJob?1:0),maximum:world.maxResidentChunks},forest:world.forestImpostors?.state,proxies:world.countySilhouettes?.state,vegetation:{poolVersion:world.vegetation.poolVersion,membershipVersion:world.vegetation.membershipVersion,pending:world.vegetation.pending.size,uploads:{...world.vegetation.uploadStats,queued:world.vegetation.uploads.length},error:world.vegetation.error?.message??null},coverage:{origin:world.nearCoverageOrigin.toArray(),size:world.gridSize,chunkKeys:[...world.chunks.keys()],data:Array.from(world.nearCoverageData)},render:renderCounters(renderer),memory:{...renderer.info.memory}}),
      stopNativeLoop:()=>{renderer.setAnimationLoop(null);qaNativeTracing=false;keys.clear();return window.__everwild.snapshot();},
      nativeTrace:()=>({renderer:rendererDiagnostics(renderer).backend,hardwareTiming:false,snowOverride:environment.state.snowOverride,start:qaNativeStart,end:qaSystemSnapshot(),frames:structuredClone(qaNativeFrames)}),
      leaveReplay:()=>{qaReplayController.clear();render(0);return window.__everwild.snapshot();},
      driveFrames:(count=1,controls=[])=>{qaReplayController.clear();const input=new Set(controls),frames=Math.min(60,Math.max(1,Math.floor(count)));renderControls=input;for(let i=0;i<frames;i++){poses.step(1/60,input);render(1/60,1);}renderControls=keys;return window.__everwild.snapshot();}
    });
  }
  if(params.has('qa'))Object.assign(window.__everwild,{
    reclaimedDetails:async limit=>{const {surveyPlantedDetails}=await import('./qa-planted-details.js');return surveyPlantedDetails(scene,camera,limit);},
    materialReview:async()=>{const {renderMaterialReview}=await import('./material-review.js');return renderMaterialReview({renderer,sourceScene:scene,world,cockpit});},
    pixelHits:async(pixels,width=1200,height=750)=>{const {pickScenePixels}=await import('./qa-scene-picking.js');return pickScenePixels(scene,camera,pixels,width,height);},
    groundcoverLayers:async options=>{const {reviewGroundcoverLayers}=await import('./qa-groundcover-layers.js');return reviewGroundcoverLayers(scene,post,options);},
    siteDetailsReady:()=>world.siteDetails?.ready(),
    countyFrame:(id,station=.5,overview=false)=>{
      const r=county.roads.get(id),a=(r.start+Math.round((r.count-1)*station))*8,x=county.points[a],y=county.points[a+1],z=county.points[a+2];
      if(overview){const v=typeof overview==='object'?overview:{x:95,y:76,z:95};camera.position.set(x+v.x,y+v.y,z+v.z);camera.lookAt(x+(v.targetX||0),y+(v.targetY||0),z+(v.targetZ||0));camera.updateMatrixWorld(true);}
      post.resetMotion();post.render(0);return window.__everwild.captureState();
    },
    relocateCounty:(id,station=0,overview=false)=>{
      knowledge?.interrupt();
      const r=county.roads.get(id);if(!r)throw Error('Unknown county road');
      const i=r.start+Math.min(r.count-2,Math.max(0,Math.round((r.count-1)*station))),a=i*8,x=county.points[a],z=county.points[a+2],y=county.points[a+1]+1.2,yaw=Math.atan2(-county.points[a+4],-county.points[a+5]);
      physics.body.setTranslation({x,y,z},true);physics.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);physics.resetDrivetrain();
      for(let i=0;i<90;i++)physics.step(1/60,new Set());poses.reset();accumulator=0;cameras.reset();syncPose(0);world.preload(position);toggleCamera('third-person');render(0);
      if(overview){camera.position.set(x+95,y+75,z+95);camera.lookAt(x,y,z);camera.updateMatrixWorld(true);post.resetMotion();post.render(0);}
      return window.__everwild.snapshot();
    },

    beginRainFront:(wetness=.12)=>{
      environment.setState({elapsed:13320,solarElapsed:13320,weatherAmount:.30,wetness,wind:.30});
      const original=environment.climate;
      environment.climate={sample:(...args)=>({...original.sample(...args),weatherAmount:.94,wind:.42})};
      render(0);return window.__everwild.snapshot();
    },
    reviewRainFront:(enabled=true)=>{
      const field=environment.preRainDust,front=environment.gustFront.state;
      if(field){field.uniforms.gustAmounts.value.set(enabled?front.dust:0,enabled?front.mist:0);field.mesh.visible=enabled&&field.uniforms.gustEnergy.value>.005;}
      post.resetMotion();post.render(0);return window.__everwild.snapshot();
    },
    surveySurface:(kind='edge')=>{
      toggleCamera('third-person');render(0);
      if(kind==='stripe'){
        const z=position.z-9,x=world.roadCenter(z);camera.position.set(x+1.1,world.roadHeight(z)+.95,z+2);camera.lookAt(world.roadCenter(z-2)+.14,world.roadHeight(z-2)+.24,z-2);
      }else if(kind==='wall'){
        const lot=world.buildingLotsNear(position.z,220).filter(l=>!l.landmark).sort((a,b)=>Math.abs(a.routeZ-position.z)-Math.abs(b.routeZ-position.z))[0];
        if(!lot)throw Error('No resident wall');
        const c=Math.cos(lot.angle),s=Math.sin(lot.angle),point=(x,y,z)=>new THREE.Vector3(lot.x+x*c+z*s,lot.y+y,lot.z-x*s+z*c);
        camera.position.copy(point(-lot.width/2-3,2.0,lot.depth/2+3));camera.lookAt(point(-lot.width/2+2,1.4,lot.depth/2));
      }else if(kind==='board'){
        let plan=[...world.chunks.values()].flatMap(c=>c.group.userData.billboards||[]).sort((a,b)=>Math.abs(a.z-position.z)-Math.abs(b.z-position.z))[0];
        if(!plan){plan=Array.from({length:129},(_,i)=>world.billboardAt(Math.round(position.z/384)+i-64)).filter(Boolean).sort((a,b)=>Math.abs(a.z-position.z)-Math.abs(b.z-position.z))[0];if(plan)window.__everwild.relocate(plan.z);}
        if(!plan)throw Error('No resident billboard');
        const y=world.groundHeightAt(plan.x,plan.z);camera.position.set(plan.x+4,y+6,plan.z+11);camera.lookAt(plan.x,y+5,plan.z);
      }else{
        const z=position.z-8,side=-1,x=world.roadCenter(z)+side*world.roadHalfWidth(z);
        camera.position.set(x+side*1.6,world.roadHeight(z)+.72,z+3);camera.lookAt(world.roadCenter(z-8)+side*(world.roadHalfWidth(z-8)-.3),world.roadHeight(z-8)+.12,z-8);
      }
      camera.updateMatrixWorld(true);post.resetMotion();post.render(0);return window.__everwild.snapshot();
    },
    reviewTone:({contrast,occlusion}={})=>{
      const grade=post.composer.passes.find(pass=>pass.uniforms?.contrast);
      if(Number.isFinite(contrast))grade.uniforms.contrast.value=THREE.MathUtils.clamp(contrast,1,1.2);
      if(Number.isFinite(occlusion))post.ao.strength=THREE.MathUtils.clamp(occlusion,0,1);
      post.render(0);
      return {...window.__everwild.snapshot(),reviewTone:{contrast:grade.uniforms.contrast.value,occlusion:post.ao.strength}};
    },
    reviewIllumination:({environment:env,ambient,sun,fog,sky:skyGain,rotation,normalScale}={})=>{if(rotation!==undefined)scene.environmentRotation.y=rotation;if(normalScale!==undefined)world.roadMaterial.normalScale.setScalar(normalScale);if(env!==undefined)scene.environmentIntensity=env;if(ambient!==undefined)environment.ambient.intensity=ambient;if(sun!==undefined)environment.sun.intensity=sun;if(fog!==undefined){scene.fog.density=fog;post.volume.update(environment.state,scene.fog);}if(skyGain!==undefined)sky.material.uniforms.fogColor.value.copy(scene.fog.color).multiplyScalar(skyGain);post.render(0);return window.__everwild.snapshot();},
    contactReview:()=>({...contactShadow.state,points:[0,1,2,3].map(i=>physics.vehicle.wheelIsInContact(i)?physics.vehicle.wheelContactPoint(i):null),roadY:world.roadHeight(position.z)+.06}),
    gpuTiming:(enabled)=>{post.setGpuTiming(enabled);return post.state.gpuTiming;},
    reviewExposure:(value)=>{renderer.toneMappingExposure=THREE.MathUtils.clamp(value,.3,1.5);post.render(0);return window.__everwild.snapshot();},
    reflections:(value)=>{post.setReflections(value);post.render(0);return window.__everwild.snapshot();},
    controls:()=>[...keys],
    headlampTargets:()=>headlamps.beams.map(b=>{const p=b.origin.clone().project(camera);return{x:(p.x+1)/2,y:(1-p.y)/2};}),
    occlusion:(enabled)=>{post.setOcclusion(enabled);post.render(0);return window.__everwild.snapshot();},
    surveyHeadlamps:(view='front')=>{toggleCamera('third-person');render(0);cockpit.cabin.updateMatrixWorld(true);camera.position.set(...(view==='side'?[4.2,1.05,-4.5]:[.8,1.1,-5.8])).applyMatrix4(cockpit.cabin.matrixWorld);camera.lookAt(new THREE.Vector3(0,.70,-2.28).applyMatrix4(cockpit.cabin.matrixWorld));camera.updateMatrixWorld(true);post.render(0);return window.__everwild.snapshot();},
    surfaceFog:(enabled)=>{setSurfaceFogEnabled(enabled);post.render(0);return window.__everwild.snapshot();},
    volumetricFog:(enabled)=>{post.setVolumeEnabled(enabled);post.render(0);return window.__everwild.snapshot();},
    mistFrame:(seconds)=>{updateHeightFog(seconds);renderer.info.reset();post.render(0);return window.__everwild.snapshot();},
    reset:()=>{reset();render(0);return window.__everwild.snapshot();},
    lightDust:(enabled)=>{lightDust.enabled=enabled;post.setLightDust(enabled);post.update(0,environment.state);post.render(0);return window.__everwild.snapshot();},
    localLighting:(enabled)=>{nightLighting.enabled=enabled;nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);post.render(0);return window.__everwild.snapshot();},
    surveyRoad:async()=>{toggleCamera('third-person');render(0);const z=position.z,x=world.roadCenter(z);camera.position.set(x+world.roadHalfWidth(z)+3,world.roadHeight(z)+2.5,z+8);camera.lookAt(x,world.roadHeight(z)+.4,z-30);camera.updateMatrixWorld(true);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);await world.vegetation.settled();post.render(0);return window.__everwild.snapshot();},
    compareAtmosphere:({effects=true,lights=true}={})=>{post.setEnabled(effects);nightLighting.setEnabled(lights);nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);post.render(0);return window.__everwild.snapshot();},
    cloudFrame:(seconds)=>{sky.material.uniforms.clock.value=seconds;sky.userData.updateClouds(true);post.render(0);return window.__everwild.snapshot();},
    surveySky:()=>{toggleCamera('third-person');render(0);camera.position.set(position.x,position.y+5,position.z);camera.lookAt(position.x,position.y+65,position.z-70);camera.updateMatrixWorld(true);post.render(0);return window.__everwild.snapshot();},
    surveyCrag:async()=>{
      toggleCamera('third-person');render(0);const z=position.z,side=world.regionAt(z).mountainSide<0?-1:1;let best=null;
      for(let d=160;d<=300;d+=28)for(let dz=-70;dz<=70;dz+=28){const q=z+dz,x=world.roadCenter(q)+side*d,y=world.heightAt(x,q),slope=Math.abs(world.heightAt(x+side*12,q)-world.heightAt(x-side*12,q))/24;if(!best||slope>best.slope)best={x,z:q,y,slope};}
      camera.position.set(best.x-side*48,best.y+22,best.z+26);camera.lookAt(best.x,best.y-8,best.z);camera.updateMatrixWorld(true);
      world.vegetation.update(camera.position,environment.state.elapsed,environment.state);await world.vegetation.settled();post.resetMotion();post.render(0);return window.__everwild.snapshot();
    },
    overturn:()=>{physics.body.setRotation({x:0,y:0,z:1,w:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);poses.reset();for(let i=0;i<60;i++)poses.step(1/60,new Set());render(0);return window.__everwild.snapshot();},
    boundarySites:()=>world.boundary().lakesNear(0,40000).map(p=>({...p,shore:world.boundary().shoreAt(p,p.z)})),
    boundaryShore:()=>{const p=world.boundary().lakesNear(position.z,16000).sort((a,b)=>Math.abs(a.z-position.z)-Math.abs(b.z-position.z))[0],z=p.z,x=world.county?p.x-p.rx-300:world.roadCenter(z)+p.side*(world.boundary().shoreAt(p,z)-300);physics.body.setTranslation({x,y:world.groundHeightAt(x,z)+1.2,z},true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);poses.reset();cameras.reset();syncPose(0);world.preload(position);render(0);return window.__everwild.snapshot();},
    surveyBoundary:(side=1,water=false)=>{toggleCamera('third-person');render(0);world.backdrop.update(position,environment.state,true);camera.position.set(position.x,position.y+5,position.z+12);camera.lookAt(position.x+side*(water?10000:7500),position.y+(water?700:1700),position.z-(water?1500:8500));camera.updateMatrixWorld(true);post.render(0);return window.__everwild.snapshot();},
    enterBoundaryWater:()=>{const p=world.boundary().lakesNear(position.z,16000)[0];if(!p)throw new Error('No regional water');const x=world.county?p.x:world.roadCenter(p.z)+p.side*(world.boundary().shoreAt(p,p.z)+1600);physics.body.setTranslation({x,y:p.level+.2,z:p.z},true);poses.reset();poses.step(1/60,new Set());render(0);return window.__everwild.snapshot();},
    exitBoundary:()=>{physics.body.setTranslation({x:world.roadCenter(position.z)+world.boundary().limit(position.z,1)+10,y:8000,z:position.z},true);poses.reset();poses.step(1/60,new Set());render(0);return window.__everwild.snapshot();}
  });
  if(params.has('qa'))window.__everwild.storm=(options={})=>{environment.storm.strike(environment.elapsed,position,options);render(.04);return window.__everwild.snapshot();};
  if(params.has('qa'))Object.assign(window.__everwild,{photo:()=>{photography.enter();render(0);return photography.state;},photoTarget:()=>photography.target()});
  if(params.has('qa'))window.__everwild.surveySkyline=async()=>{
    const lot=world.buildingLotsNear(position.z,220).filter(l=>l.fogTown).sort((a,b)=>b.height-a.height)[0];
    if(!lot)throw new Error('No town skyline loaded');
    toggleCamera('third-person');render(0);const z=lot.routeZ+55,x=world.roadCenter(z);
    camera.position.set(x,world.roadHeight(z)+2.4,z);camera.lookAt(lot.x,lot.y+lot.height*.48,lot.z);camera.updateMatrixWorld(true);
    world.vegetation.update(camera.position,environment.state.elapsed,environment.state);await world.vegetation.settled();
    nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);post.resetMotion();post.render(0);
    return {...window.__everwild.snapshot(),subject:{id:lot.id,height:lot.height,floors:lot.floors}};
  };
  if(params.has('qa'))window.__everwild.surveyLandmark=async(id,mode='front')=>{
    const lot=world.buildingLotsNear(position.z,260).find(l=>l.id===id&&l.landmark);if(!lot)throw new Error('Landmark not loaded');
    toggleCamera('third-person');render(0);const c=Math.cos(lot.angle),s=Math.sin(lot.angle),point=(x,y,z)=>new THREE.Vector3(lot.x+x*c+z*s,lot.y+y,lot.z-x*s+z*c);
    const campus=lot.landmark.campus;
    if(mode==='gate'&&campus){camera.position.copy(point(-2,2.3,campus.gateZ-15));camera.lookAt(point(0,3.2,campus.gateZ+56));}
    else if(mode==='overview'&&campus){camera.position.copy(point(-campus.half*1.8,54,campus.gateZ-44));camera.lookAt(point(0,5,(campus.gateZ+campus.max)/2));}
    else if(mode==='service'&&campus){const d=lot.landmark.grounds.debris.at(-1);camera.position.copy(point(d.x-5,2.6,d.z-7));camera.lookAt(point(d.x,.3,d.z));}
    else if(mode==='foundation'){camera.position.copy(point(-lot.width*.65,2.5,-lot.depth/2-10));camera.lookAt(point(-lot.width*.35,1.2,-lot.depth/2));}
    else {camera.position.copy(point(-lot.width*.70,mode==='detail'?5:7,-lot.depth/2-(mode==='detail'?18:34)));camera.lookAt(point(0,lot.height*.25,0));}camera.updateMatrixWorld(true);
    world.undergrowth.update(camera.position);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);await world.vegetation.settled();nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);post.render(0);
    return {...window.__everwild.snapshot(),landmarkAssets:world.buildingKit.landmarks.state,sitePlan:lot.landmark};
  };
  // Deterministic simulation hook for streamed-world regression tests, enabled only by ?qa=1.
  if(params.has('qa'))Object.assign(window.__everwild,{
    headlampComparison:(enabled,scatter=true)=>{headlamps.setLevel(enabled?headlampLevel:0);post.setHeadlamps(headlamps.beams,scatter?headlamps.level*(.12+environment.state.mist*.68):0);post.render(0);return window.__everwild.snapshot();},
    settleFilm:()=>{for(let i=0;i<160;i++)post.update(.25,environment.state);render(0);return window.__everwild.snapshot();},
    captureState:()=>({position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray(),weather:environment.state}),
    authoredPlans:()=>world.authored().all(),
    surveySadHill:async(view='approach')=>{
      const p=world.authored().plan('sad_hill');
      const campus=p.journey.edges.find(e=>e.id==='campus'),edge=['entry','junction'].includes(view)?'main':'campus',fraction=view==='junction'?.14:view==='entry'?.99:view==='approach'?.04:155/campus.length;
      await window.__everwild.surveyAuthored('sad_hill',`journey:${edge}:${fraction}`);
      for(let i=0;i<120;i++)physics.step(1/60,new Set());poses.reset();syncPose(0);render(0);
      const shots={wide:{eye:[-90,34,-178],aim:[12,1,20],fov:52},detail:{eye:[-9,1.75,-38],aim:[-20,.7,-49],fov:39},arena:{eye:[13,1.9,-17],aim:[-20,1.4,42],fov:52},entry:{eye:[-7,2.9,-178],aim:[0,2.1,-115],fov:54},approach:{eye:[1,3.5,-155],aim:[0,1.2,0],fov:58}};
      if(view==='tribute'){
        const g=sadHillLayout().tribute,x=g.x+Math.sin(g.angle)*.84,z=g.z+Math.cos(g.angle)*.84,v=sitePoint(p,x,z),base=world.groundHeightAt(v.x,v.z)-p.y;
        shots.tribute={eye:[x-Math.sin(g.angle)*3.3+Math.cos(g.angle)*.4,base+1.55,z-Math.cos(g.angle)*3.3-Math.sin(g.angle)*.4],aim:[x,base+.98,z],fov:42};
      }
      const shot=shots[view]||shots.approach;
      if(view==='junction'){
        const q=sampleJourney(p,'main',.12),base=q.y-p.y;
        shot.eye=[q.x-q.tx*38-q.tz*13,base+8,q.z-q.tz*38+q.tx*13];shot.aim=[q.x+q.tx*24,base+1,q.z+q.tz*24];shot.fov=58;
      }
      const a=sitePoint(p,shot.eye[0],shot.eye[2]),b=sitePoint(p,shot.aim[0],shot.aim[2]);
      camera.fov=shot.fov;camera.updateProjectionMatrix();camera.position.set(a.x,p.y+shot.eye[1],a.z);camera.lookAt(b.x,p.y+shot.aim[1],b.z);camera.updateMatrixWorld(true);
      // QA cameras sample normal streaming and vegetation from their true eye
      // position, including the distant approach and low foreground details.
      world.preload(camera.position);world.grassViewer.value.copy(camera.position);world.undergrowth.update(camera.position,environment.state);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);await world.vegetation.settled();
      nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);post.resetMotion();post.render(0);
      const preview=world.authoredRenderer.build(p),sadHill=preview.userData.sadHill;preview.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
      return {...window.__everwild.snapshot(),sadHill,geometry:world.authoredRenderer.state,camera:window.__everwild.captureState()};
    },
    surveyGrove:async(view='approach')=>{
      const edge=view==='approach'?'main':'campus',fraction=view==='approach'?.88:view==='inside'?.27:.46;
      await window.__everwild.surveyAuthored('hollow_grove',`journey:${edge}:${fraction}`);
      for(let i=0;i<120;i++)physics.step(1/60,new Set());poses.reset();syncPose(0);render(0);
      const p=world.authored().plan('hollow_grove'),q=sampleJourney(p,edge,fraction),base=world.groundHeightAt(position.x,position.z);
      const a=sitePoint(p,q.x-q.tx*11+q.tz,q.z-q.tz*11-q.tx),b=sitePoint(p,q.x+q.tx*35,q.z+q.tz*35);camera.position.set(a.x,base+4.5,a.z);camera.lookAt(b.x,base+5,b.z);camera.updateMatrixWorld(true);
      nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);post.resetMotion();post.render(0);
      return {...window.__everwild.snapshot(),grove:world.authoredRenderer.build(p).userData.grove,geometry:world.authoredRenderer.state,camera:window.__everwild.captureState()};
    },
    surveyAuthored:async(id,view='arrival')=>{
      const p=world.authored().plan(id);if(!p)throw new Error('Unknown survey address');
      const journeyView=view.startsWith('journey:'),routeView=view==='approach'||journeyView,parts=journeyView?view.split(':'):[],edge=parts[1]||'main',fraction=journeyView?Number(parts[2]):.55;
      const clue=['billboard','map'].includes(view)?world.authored().clues().find(c=>c.siteId===id&&c.kind===view):null;
      const court=view==='waterfront'&&p.shore?(id==='keeper_pier'?{x:26,z:-39}:{x:42,z:-10}):routeView?sampleJourney(p,edge,fraction):p.forecourt||{x:0,z:-p.depth/2+20};
      const q=view==='map'&&clue?{x:clue.x+clue.side*2,z:clue.z+3}:clue?{x:world.roadCenter(clue.z+48)+clue.side*(world.roadHalfWidth(clue.z+48)+1),z:clue.z+48}:sitePoint(p,court.x,court.z);
      physics.body.setTranslation({x:q.x,y:world.groundHeightAt(q.x,q.z)+1.2,z:q.z},true);const heading=clue?0:routeView?p.angle+Math.atan2(-court.tx,-court.tz):p.angle+Math.PI;physics.body.setRotation({x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)},true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);physics.resetDrivetrain();poses.reset();syncPose(0);world.preload(position);await world.vegetation.settled();toggleCamera('third-person');environment._applyFogImmediately=true;render(0);
      const eye=clue?{x:q.x,z:q.z}:view==='shore'?sitePoint(p,p.width*.30,-p.depth*.40):view==='wide'?sitePoint(p,p.width*.46,-p.depth*.48):routeView?sitePoint(p,court.x-court.tx*8+court.tz*1.2,court.z-court.tz*8-court.tx*1.2):sitePoint(p,court.x+(view==='detail'?18:3),court.z-8);
      const base=clue?world.groundHeightAt(q.x,q.z):routeView?world.groundHeightAt(q.x,q.z):p.y;
      camera.position.set(eye.x,base+(view==='wide'?14:view==='billboard'?2.8:2.8),eye.z);
      const aim=parts[3]==='edge'?sitePoint(p,court.x+court.tz*65,court.z-court.tx*65):view==='map'&&clue?{x:clue.x+clue.side*5.2,z:clue.z-5}:clue?{x:clue.x,z:clue.z}:parts[3]==='site'?sitePoint(p,p.id==='keeper_pier'?14:0,p.id==='keeper_pier'?76:25):routeView?sitePoint(p,court.x+(court.tx||0)*30,court.z+(court.tz||1)*30):sitePoint(p,p.kind==='keeper_pier'?14:0,p.kind==='keeper_pier'?76:p.depth*.13);
      camera.lookAt(aim.x,clue?world.groundHeightAt(aim.x,aim.z)+(view==='map'?2.6:13):parts[3]==='edge'?base-12:base+(parts[3]==='site'?(p.hero?.height||24)*.25:routeView?2:view==='waterfront'?(p.hero?.height||24)*.18:(p.hero?.height||24)*.32),aim.z);camera.updateMatrixWorld(true);post.resetMotion();nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);journal?.update(.6,position);post.render(0);return{...window.__everwild.snapshot(),site:p,clue};
    }
  });
  if(new URLSearchParams(location.search).has('qa'))Object.assign(window.__everwild,{botanyReady:async()=>{await world.vegetation.settled();render(0);return {trees:world.vegetation.state,plants:world.undergrowth.state};},surveyPlant:async(kind='shrub')=>{toggleCamera('third-person');render(0);const candidates=[],v=new THREE.Vector3(),m=new THREE.Matrix4();scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.userData.botanicalPlant||!o.visible||!o.name.includes(kind+':')||!o.name.endsWith('full'))return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);candidates.push(v.clone());}});candidates.sort((a,b)=>a.distanceToSquared(position)-b.distanceToSquared(position));const p=candidates[0];if(!p)throw new Error('No resident plant: '+kind);const d=kind==='shrub'?2.7:1.3;camera.position.set(p.x+d,p.y+(kind==='shrub'?1.3:.75),p.z+d);camera.lookAt(p.x,p.y+.35,p.z);camera.updateMatrixWorld(true);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);world.undergrowth.update(camera.position,environment.state);await world.vegetation.settled();post.render(0);return{...window.__everwild.snapshot(),plant:{kind,position:p.toArray()}};},surveyTree:async(species,detail=false)=>{toggleCamera('third-person');render(0);const records=[...world.vegetation.records.values()].filter(r=>r.plan.species===species&&r.full).sort((a,b)=>(a.plan.preset.endsWith('Medium')?0:1000)-(b.plan.preset.endsWith('Medium')?0:1000)+Math.hypot(a.t.wx-position.x,a.t.wz-position.z)-Math.hypot(b.t.wx-position.x,b.t.wz-position.z)),r=records[0];if(!r)throw new Error('Species not resident: '+species);const h=r.plan.height;camera.position.set(r.t.wx+h*(detail?.33:.90),r.t.y+h*(detail?.60:.43),r.t.wz+h*(detail?.27:.85));camera.lookAt(r.t.wx,r.t.y+h*(detail?.60:.45),r.t.wz);camera.updateMatrixWorld(true);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);world.undergrowth.update(camera.position,environment.state);await world.vegetation.settled();post.render(0);return {...window.__everwild.snapshot(),specimen:{preset:r.plan.preset,seed:r.plan.seed,height:h}};},botanicalWind:(time)=>{world.vegetation.uniforms.vegTime.value=time;post.render(0);return world.vegetation.state;},surveyStreet:(detail=false)=>{toggleCamera('third-person');render(0);const lamps=[...world.chunks.values()].flatMap(c=>c.group.userData.streetLamps||[]).sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z));const l=lamps.find(l=>l.id.includes('rear:'))||lamps[0];if(!l)throw new Error('No neighborhood lamps loaded');const z=l.z+(detail?2.8:8),x=l.x+l.inside*(detail?.15:2.8),y=world.groundHeightAt(x,z);camera.position.set(x,y+(detail?1.1:1.75),z);camera.lookAt(l.x+l.inside*(detail?.15:1.8),l.y+(detail?.02:2.8),l.z+(detail?1.4:-22));camera.updateMatrixWorld(true);nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);world.undergrowth.update(camera.position,environment.state);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);post.render(0);return {...window.__everwild.snapshot(),streetLamps:lamps};},surveyNeon:(index,detail=false)=>{toggleCamera('third-person');render(0);const lot=world.buildingLotsNear(position.z,300).find(l=>l.index===index),n=lot&&neonPlan(lot);if(!n)throw new Error('Neon host not loaded');const c=Math.cos(lot.angle),s=Math.sin(lot.angle),point=(x,y,z)=>new THREE.Vector3(lot.x+x*c+z*s,lot.y+y,lot.z-x*s+z*c);camera.position.copy(detail?point(n.localX-7,6,n.localZ-13):point(-lot.width*.9,4.4,lot.near-lot.offset-8));camera.lookAt(detail?new THREE.Vector3(n.x,n.y,n.z):point(0,3,-lot.depth/2-6));camera.updateMatrixWorld(true);nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);camera.getWorldDirection(audioForward);drivingAudio.update(0,0,environment.state,physics.drivetrain,{position:camera.position,forward:audioForward,cockpit:false,emitters:acousticEmitters});world.vegetation.update(camera.position,environment.state.elapsed,environment.state);post.render(0);return {...window.__everwild.snapshot(),neon:{...n,power:neonPower(n.seed,environment.state.elapsed)}};},surveyDiscovery:(id,mode='context')=>{toggleCamera('third-person');render(0);const e=world.discoveryPlansNear(position.z,250).find(e=>e.id===id);if(!e)throw new Error('Discovery is not loaded');const d=mode==='detail'?3.4:12,angle=e.rotation+.32;camera.position.set(e.x+Math.sin(angle)*d,e.y+(mode==='detail'?1.6:3.6),e.z+Math.cos(angle)*d);camera.lookAt(e.x,e.y+.65,e.z);camera.updateMatrixWorld(true);world.undergrowth.update(camera.position,environment.state);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);post.render(0);return window.__everwild.snapshot();},surveyBillboard:(cell)=>{toggleCamera('third-person');render(0);const e=world.billboardAt(cell);if(!e)throw new Error('Board is not loaded');const y=world.groundHeightAt(e.x,e.z);camera.position.set(e.x+10,y+4,e.z+22);camera.lookAt(e.x,y+4,e.z);camera.updateMatrixWorld(true);post.render(0);return window.__everwild.snapshot();},surveyNeighborhood:(view='block')=>{toggleCamera('third-person');render(0);const blocks=world.buildingLotsNear(position.z,240).filter(l=>l.neighborhood);const block=blocks[0]?.neighborhood;if(!block)throw new Error('No dense residential block loaded');const z=block.z,side=block.sides[0];const cameraZ=z+(view==='lane'?70:48);camera.position.set(world.roadCenter(cameraZ)+side*(view==='lane'?block.laneOffset:55),world.roadHeight(cameraZ)+(view==='lane'?3:32),cameraZ);camera.lookAt(world.roadCenter(z-20)+side*(view==='lane'?block.laneOffset:12),world.roadHeight(z)+2,z-20);camera.updateMatrixWorld(true);world.undergrowth.update(camera.position,environment.state);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);post.render(0);return window.__everwild.snapshot();},surveyField:()=>{toggleCamera('third-person');render(0);const z=position.z,x=world.roadCenter(z)+24,y=world.groundHeightAt(x,z);camera.position.set(x,y+1.7,z);camera.lookAt(x+80,y+1,z-100);camera.updateMatrixWorld(true);post.render(0);return window.__everwild.snapshot();},surveyProperty:(id)=>{const lot=world.buildingLotsNear(position.z,200).find(l=>l.id===id);if(!lot?.housing)throw new Error('Residential property not loaded');toggleCamera('third-person');render(0);const c=Math.cos(lot.angle),s=Math.sin(lot.angle),toWorld=(x,y,z)=>new THREE.Vector3(lot.x+x*c+z*s,lot.y+y,lot.z-x*s+z*c);camera.position.copy(toWorld(-lot.housing.halfWidth-10,13,lot.housing.back+9));camera.lookAt(toWorld(0,1,(lot.housing.back+lot.depth/2)/2));camera.updateMatrixWorld(true);post.render(0);return window.__everwild.snapshot();},advance:(seconds,controls=[])=>{const input=new Set(controls);for(let t=0;t<seconds;t+=1/60)poses.step(1/60,input);renderControls=input;render(seconds);renderControls=keys;return window.__everwild.snapshot();},look:(yaw,pitch=-.08)=>{lookYaw=yaw;lookPitch=pitch;render(0);},weather:(amount,wetness=amount)=>{environment.setState({weatherAmount:amount,wetness});render(0);return window.__everwild.snapshot();},relocate:(z)=>{const x=world.roadCenter(z)-1.8,y=world.roadSurfaceAt(x,z)+1.2,yaw=Math.atan((world.roadCenter(z+1)-world.roadCenter(z-1))/2);physics.body.setTranslation({x,y,z},true);physics.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.resetDrivetrain();physics.body.setAngvel({x:0,y:0,z:0},true);for(let i=0;i<120;i++)physics.step(1/60,new Set());poses.reset();accumulator=0;cameras.reset();syncPose(0);world.preload(position);render(0);return window.__everwild.snapshot();},relocateDeck:(z)=>{const b=world.branchAt(z),cell=flyoverCells(world,z,z+2)[0];if(!b||!cell)throw new Error('No flyover deck at this position');const x=world.roadCenter(z)+b.signedOffset,y=cell.points[4][1]+1.2;const prev=world.branchAt(z-1),next=world.branchAt(z+1);const slope=(world.roadCenter(z+1)+(next?.signedOffset||0)-world.roadCenter(z-1)-(prev?.signedOffset||0))/2,yaw=Math.atan(slope);physics.body.setTranslation({x,y,z},true);physics.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.resetDrivetrain();physics.body.setAngvel({x:0,y:0,z:0},true);for(let i=0;i<120;i++)physics.step(1/60,new Set());poses.reset();accumulator=0;cameras.reset();syncPose(0);world.preload(position);render(0);return window.__everwild.snapshot();},climate:(state)=>{environment.setState(state);forceCloudUpdate=true;render(0);return window.__everwild.snapshot();},evolve:(seconds)=>{for(let t=0;t<seconds;t+=.1){environment.update(Math.min(.1,seconds-t),position);post.update(Math.min(.1,seconds-t),environment.state);}render(0);return window.__everwild.snapshot();},view:(mode)=>{toggleCamera(mode);render(0);return window.__everwild.snapshot();},effects:(enabled)=>{post.setEnabled(enabled);render(0);return window.__everwild.snapshot();},windFrame:(elapsed)=>{world.grass.material.userData.grassUniforms.time.value=elapsed;world.vegetation.update(position,elapsed,{...environment.state,elapsed});post.render(0);return window.__everwild.snapshot();},tick:(elapsed,controls=[])=>{if(paused)return window.__everwild.snapshot();const input=new Set(controls),dt=driveSeconds(elapsed);if(!recoveryTransition.active&&!physics.recovery.pending)accumulator+=dt;const steps=Math.floor(accumulator*60);poses.step(1/60,input,steps);accumulator-=steps/60;render(dt,accumulator*60);return window.__everwild.snapshot();},scenery:()=>world.scenerySnapshot(),stop:()=>renderer.setAnimationLoop(null),targets:()=>({...cockpit.targets(),instantCamera:photography.target()}),resume:()=>location.reload()});
  if(new URLSearchParams(location.search).has('qa'))Object.assign(window.__everwild,{
    flyoverPlans:()=>{world.branchAt(position.z);const plans=[];for(let i=-1;i>=-24;i--){const p=world.branches.plan(i);if(p)plans.push(p);}return plans;},
    surveyFlyover:async(id,view='entrance')=>{
      const p=window.__everwild.flyoverPlans().find(p=>p.id===id);if(!p)throw new Error('No flyover plan: '+id);
      toggleCamera('third-person');
      const z=view==='entrance'?p.end+130:view==='merge'?p.end-116:view==='ramp'?p.end-p.length*.30:p.center+38;
      if(view==='entrance'||view==='under')window.__everwild.relocate(z);else window.__everwild.relocateDeck(z);
      await world.vegetation.settled();
      const dz=view==='entrance'?100:45,b=world.branchAt(z-dz),x=world.roadCenter(z-dz)+(view==='under'?0:(b?.signedOffset||0));
      camera.position.set(position.x-2.4,position.y+3.6,z+9);camera.lookAt(x,world.roadHeight(z-dz)+(view==='under'?0:(b?.rise||0))+1,z-dz);camera.updateMatrixWorld(true);
      nightLighting.update(0,camera.position,environment.state);post.render(0);
      return{...window.__everwild.snapshot(),flyover:p,view};
    },
  });
  if(params.has('qa'))Object.assign(window.__everwild,{
    ui:()=>ui.state,mapState:()=>countyMap.state,menu:(screen='pause')=>{ui.open(screen);return ui.state;},
    surveyTitle:()=>{toggleCamera('third-person');render(0);camera.position.set(-5.5,2.4,7).applyMatrix4(cockpit.cabin.matrixWorld);camera.lookAt(new THREE.Vector3(-2.5,1.2,-4.5).applyMatrix4(cockpit.cabin.matrixWorld));camera.updateMatrixWorld(true);post.resetMotion();post.render(0);return window.__everwild.snapshot();}});
  // Selecting a different journey navigates to a new document. WebKit
  // does not transfer the previous document's activation to the opening.
  const needsAudioGesture=touchDevice&&launch.play&&!navigator.userActivation?.hasBeenActive;
  if(__FIELD_REVIEW__&&!graphicsLost&&fieldReview){
    await fieldReview.mount({renderer,world,camera,cameras,physics,cockpit,car,position,environment,render,post,
      usePose(pose){qaReplayController=pose;forceCloudUpdate=true;}});
  }else if(!graphicsLost)ui.ready({autoStart:(automaticEntry||modeEntry)&&!needsAudioGesture&&(journey.free||!journey.blocked)});
  usageEvent('game_loaded');
}catch(error){
  const retry=storyGraphicsRetry(location.href,error.code,
    document.documentElement.dataset.device==='desktop'&&!driveGuard.safe);
  if(retry)location.replace(retry);
  else{
    console.error(error);
    ui.fail();
    if(error.code==='WEBGPU_UNAVAILABLE'){
      const detail=document.querySelector('#error p');
      if(detail)detail.textContent=error.message;
    }
  }
}
