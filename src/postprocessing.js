import {streetOcclusion} from './render/street-occlusion.js';
import {compileScreen} from './render/compile-screen.js';
import {inverseDepth,remapInverse} from './render/recorded-depth.js';
import * as THREE from 'three/webgpu';
import {Fn,texture,convertToTexture,vec4,vec3,max,min,smoothstep,dot,renderOutput} from 'three/tsl';
import {bloom as bloomNode} from 'three/addons/tsl/display/BloomNode.js';
import {fxaa} from 'three/addons/tsl/display/FXAANode.js';
import {fsr1} from 'three/addons/tsl/display/FSR1Node.js';
import {TextureStage} from './render/stage.js';
import {focusStage} from './render/focus-stage.js';
import {photoStage} from './render/photo-stage.js';
import {createLensGlare} from './render/lens-glare.js';
import {phonePresentation} from './render/phone-presentation.js';
import {gradeStage} from './render/grade-stage.js';
import {filmStage} from './render/film-stage.js';
import {focusUniforms,photoUniforms,gradeUniforms,filmUniforms} from './render/optics-uniforms.js';
import {SoftOcclusionPass} from './soft-occlusion.js';
import {WetReflectionPass} from './wet-reflections.js';
import {VolumetricFogPass} from './volumetric-fog.js';
import {setVolumetricFogActive} from './atmosphere.js';
import {createLensDustTexture} from './light-dust.js';
import {deriveFilmSettings} from './film-settings.js';
import {SCENE_TIERS} from './performance-policy.js';
export {deriveFilmSettings} from './film-settings.js';

// Retain coloured emitters and their relative energy without allowing a single
// HDR firefly to flood the highlight pyramid. Ordinary SDR fog stays below it.
export const BLOOM_RADIANCE_LIMIT=6;
export const bloomHighlights=Fn(([raw,threshold,knee])=>{
  const clean=vec3(raw.r.greaterThanEqual(0).select(min(raw.r,64),0),raw.g.greaterThanEqual(0).select(min(raw.g,64),0),raw.b.greaterThanEqual(0).select(min(raw.b,64),0));
  const peak=max(clean.r,max(clean.g,clean.b)),brightness=max(dot(clean,vec3(.2126,.7152,.0722)),peak.mul(.72));
  const bright=smoothstep(threshold,threshold.add(knee),brightness);
  return vec4(clean.div(peak.div(BLOOM_RADIANCE_LIMIT).add(1)).mul(bright),1);
});

/** Native HDR targets retain the existing depth-only effect budgets and order. */
export function createPostProcessing(renderer,scene,camera,{width=1,height=1,densityMap=null,sun=null,mobile=false,reduced=false}={}){
  const target=new THREE.RenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:false});
  target.texture.name='MainSceneHDR';target.depthTexture=new THREE.DepthTexture(1,1,THREE.FloatType);
  const ao=new SoftOcclusionPass(camera,{depthTexture:target.depthTexture});
  const reflections=new WetReflectionPass(camera,{depthTexture:target.depthTexture,colorTexture:target.texture});
  const volume=new VolumetricFogPass(camera,{densityMap,sun,compareSun:!!renderer.backend?.isWebGLBackend&&!mobile,depthTexture:target.depthTexture});
  let aoRequested=!mobile,reflectionsRequested=!mobile,volumeRequested=!mobile&&!!densityMap,enabled=true,photoActive=false,dustEnabled=true;
  let qualityTier=0,sceneRatio=null,upscaling=false,capturePixels=false;
  ao.enabled=aoRequested;volume.enabled=volumeRequested;
  const focus={uniforms:focusUniforms()},photo={uniforms:photoUniforms()},grade={uniforms:gradeUniforms()},film={uniforms:filmUniforms()};
  for(const pass of [focus,photo]){
    const u=pass.uniforms;
    u.tDiffuse.value=target.texture;u.tDepth.value=target.depthTexture;u.tAO.value=ao.filtered.texture;u.tReflection.value=reflections.target.texture;u.tVolume.value=volume.filtered.texture;
  }
  const drivingOptics=focusStage(focus.uniforms),cameraOptics=photoStage(photo.uniforms),optics=new TextureStage('Motion and optical composition',drivingOptics,{variants:{photo:cameraOptics}});
  const color=texture(optics.target.texture),bloom=bloomNode(color,.16,.46,1.15);bloom.smoothWidth.value=.35;
  bloom.highPassFn=({input,threshold,smoothWidth})=>bloomHighlights(input.rgb,threshold,smoothWidth);
  // Grade bloom and optics in one HDR evaluation: no intermediate lit image.
  // Fullscreen outputs need no depth/stencil attachments. Keep half float to
  // avoid quantizing dark fog before the final film/dither treatment.
  // Phone presents the same HDR light and weather grade straight from the
  // scene. The desktop motion, volume, reflection and bloom targets never
  // enter its render graph. The existing scene fog handles the local air.
  const lens=createLensGlare(camera,sun);
  const phone=mobile?phonePresentation(target,{temporal:!reduced,webgl:!renderer.backend?.isWebGPUBackend}):null;
  const source=mobile?phone.source:color.rgb.add(bloom.rgb);
  const graded=gradeStage(grade.uniforms,vec4(source.add(lens.node(target,phone?.project)),1));
  const screenTarget={depthBuffer:false,stencilBuffer:false};
  // r187 RTTNode.setSize() does NOT disable auto-resize. Null constructor
  // dimensions made these silently expand to canvas size on every render,
  // after resize() had sized them to the scene. FXAA then saw enlarged pixels
  // and FSR received an already-upscaled image. Own both sizes explicitly.
  const output=renderOutput(graded,renderer.toneMapping,renderer.outputColorSpace);
  const gradePass=mobile?new TextureStage('Phone grade',output):null;
  if(gradePass)gradePass.target.texture.type=THREE.UnsignedByteType;
  const display=gradePass?texture(gradePass.target.texture):convertToTexture(output,1,1,screenTarget);
  const slots=gradePass?{renderTarget:gradePass.target}:display;
  const smooth=fxaa(display);
  const antialiased=convertToTexture(smooth,1,1,screenTarget);
  const reconstruction=fsr1(antialiased,1.4,true);
  // FSR receives tone-mapped SDR, so its two bounded targets need no HDR storage.
  for(const t of [reconstruction._easuRT,reconstruction._rcasRT])t.texture.type=THREE.UnsignedByteType;
  const lensDust=createLensDustTexture();film.uniforms.tDiffuse.node=antialiased;film.uniforms.lensDirt.value=lensDust;film.uniforms.lightBloom.node=bloom.getTextureNode();
  const presentation=new THREE.RenderPipeline(renderer);presentation.outputColorTransform=false;
  const filmOutput=mobile?phone.resolve(display,smooth):filmStage(film.uniforms);
  presentation.outputNode=filmOutput;
  const reconstructedFilm=filmStage({...film.uniforms,tDiffuse:{node:reconstruction.getTextureNode()}});
  let weatherAmount=0,time=0,initialized=false,motionValid=false,motionAmount=0,current=deriveFilmSettings({});
  const previousViewProjection=new THREE.Matrix4(),viewProjection=new THREE.Matrix4(),lastCameraPosition=new THREE.Vector3();
  const timing=renderer.userData?.runtime?.timing;
  function bindDepth(pass){
    const u=pass.uniforms,air=volume.material.uniforms;
    u.near.value=camera.near;u.far.value=camera.far;
    u.reflectionSize.value.set(reflections.target.width,reflections.target.height);u.reflectionEnabled.value=reflections.enabled?1:0;
    u.aoSize.value.copy(ao.occlusion.uniforms.targetSize.value);u.aoStrength.value=ao.enabled?ao.strength:0;
    u.volumeSize.value.set(volume.targetBuffer.width,volume.targetBuffer.height);u.volumeEnabled.value=volume.enabled?1:0;
    u.volumeDensity.value=air.fogDensity.value;u.volumeGround.value=air.surfaceMist.value.z;u.volumeDaylight.value=air.daylight.value;
    for(const [key,source]of [['volumeFogColor','fogColor'],['volumeSunColor','sunColor'],['volumeSunDirection','sunDirection'],['volumeEye','eye'],['volumeHill','hillCloud']])u[key].value.copy(air[source].value);
    inverseDepth(u.volumeInverseProjection.value,camera);u.volumeCameraWorld.value.copy(camera.matrixWorld);
  }
  function update(dt,weather={},motion={}){
    const seconds=Number.isFinite(dt)?THREE.MathUtils.clamp(dt,0,.25):0;time+=seconds;
    // Leave the cockpit's short exposure alone. Keep stills and cuts clean.
    focus.uniforms.chase.value=motion.chase?1:0;
    const speed=Math.abs(motion.speed||0);
    motionAmount=seconds>0&&!motion.reset&&!photoActive&&!motion.reduced
      ? motion.chase ? THREE.MathUtils.smoothstep(speed,4,23)*.82
        : mobile ? 0 : THREE.MathUtils.smoothstep(speed,1,20)*.35
      : 0;
    if(motion.reset)motionValid=false;
    if(!mobile)volume.update(weather,scene.fog);reflections.requested=enabled&&reflectionsRequested&&SCENE_TIERS[qualityTier].reflection!==false;if(!mobile)reflections.update(weather,scene.fog);
    weatherAmount=weather.weatherAmount??0;
    const next=deriveFilmSettings(weather),blend=initialized?1-Math.exp(-seconds/2.5):1;for(const key of Object.keys(current))current[key]+=(next[key]-current[key])*blend;initialized=true;ao.strength=current.occlusionStrength;
    focus.uniforms.dustClock.value=Number.isFinite(weather.elapsed)?weather.elapsed:time;focus.uniforms.dustTextureAmount.value=dustEnabled?1:0;
    // Dirt is gated per pixel by incident highlights. Direct sun can
    // reveal it in daylight even when airborne particles are culled.
    film.uniforms.dirtAmount.value=dustEnabled&&!mobile?current.dust:0;
    bloom.strength.value=current.bloomStrength;bloom.radius.value=current.bloomRadius;bloom.threshold.value=current.bloomThreshold;
    for(const key of ['saturation','exposure','mood','warmth','contrast','contrastPivot'])grade.uniforms[key].value=current[key];
    for(const key of ['halation','chromatic','grain','vignette'])film.uniforms[key].value=current[key];film.uniforms.grainFrame.value=Math.floor(time*24)%65536;
  }
  function resize(w,h,{nativePixels=false}={}){
    width=Math.max(1,w);height=Math.max(1,h);motionValid=false;
    capturePixels=nativePixels;
    const outputRatio=renderer.getPixelRatio(),ratio=nativePixels||mobile?outputRatio:Math.min(outputRatio,sceneRatio??outputRatio),round=mobile?Math.floor:Math.round;
    // Three floors the backing dimensions. A one-pixel mismatch filters
    // the whole frame a second time and shifts temporal taps on phones.
    const pw=Math.max(1,round(width*ratio)),ph=Math.max(1,round(height*ratio));
    target.setSize(pw,ph);optics.setSize(pw,ph);ao.setSize(pw,ph);reflections.setSize(pw,ph);volume.setSize(pw,ph);
    (gradePass??display).setSize(pw,ph);antialiased.setSize(pw,ph);
    phone?.resize(nativePixels?1:Math.min(1,(sceneRatio??outputRatio)/outputRatio));
    const next=!mobile&&outputRatio/ratio>1.05;
    if(next!==upscaling){upscaling=next;setEnabled(enabled);if(!next)reconstruction.setSize(1,1);}
    bloom.setResolutionScale(Math.min(.35,640/pw,360/ph)*ratio/outputRatio);
    film.uniforms.resolution.value.set(Math.round(width*outputRatio),Math.round(height*outputRatio));focus.uniforms.resolution.value.set(pw,ph);
  }
  function setEnabled(value){enabled=!!value;ao.enabled=enabled&&aoRequested;volume.enabled=enabled&&volumeRequested;reflections.requested=enabled&&reflectionsRequested&&SCENE_TIERS[qualityTier].reflection!==false;presentation.outputNode=enabled?(upscaling?reconstructedFilm:filmOutput):renderOutput(texture(target.texture),renderer.toneMapping,renderer.outputColorSpace);presentation.needsUpdate=true;}
  function setQualityTier(tier,{reducedPixels=false}={}){
    const profile=SCENE_TIERS[tier];if(!profile)throw Error('Invalid post quality');qualityTier=tier;
    reflections.requested=enabled&&reflectionsRequested&&profile.reflection!==false;
    if(!reflections.requested)reflections.enabled=false;
    reflections.setTier(profile.reflection==='full'&&!reducedPixels?'full':'reduced');
    ao.setResolutionScale(profile.aoScale);volume.setResolutionScale(profile.volumeScale);
  }
  function setPhoto(settings=null){
    const next=!!settings;if(next!==photoActive){photoActive=next;optics.setVariant(next?'photo':'default');}motionValid=false;
    if(!settings)return;for(const key of ['focusDistance','focalLength','fStop','finder'])if(settings[key]!==undefined)photo.uniforms[key].value=settings[key];if(settings.frame){const r=settings.frame;photo.uniforms.frame.value.set(r.x,r.y,r.width,r.height);}
  }
  const streets=streetOcclusion();
  let streetWorld,compareView;
  function renderVisible(){
    if(streetWorld?.hill)streets.update(camera,streetWorld.chunks);
    try{renderer.render(scene,camera);}finally{streets.clear(camera);}
  }
  function* draw(dt,opening=false){
      const previous=renderer.getRenderTarget();camera.updateMatrixWorld();viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      lens.locate({weatherAmount});
      const u=focus.uniforms;u.eye.value.copy(camera.position);u.inverseViewProjection.value.copy(viewProjection).invert();
      if(!phone)remapInverse(u.inverseViewProjection.value,camera);
      u.previousViewProjection.value.copy(motionValid?previousViewProjection:viewProjection);u.motionAmount.value=motionValid&&dt>0&&camera.position.distanceTo(lastCameraPosition)<8?motionAmount:0;
      ao.occlusion.uniforms.fogDensity.value=Math.max(0,scene.fog?.density||0);
      setVolumetricFogActive(volume.enabled);
      try{
        renderer.setRenderTarget(target);
        if(compareView){
          const compare=compareView;
          compareView=null;
          compare(()=>renderer.render(scene,camera),renderVisible);
        // Fewer triangles did not produce faster paired drives. Exercise
        // wall rejection only in the isolated same-frame comparison above.
        }else renderer.render(scene,camera);
        if(opening)yield;
        if(ao.enabled){ao.render(renderer,null,target);if(opening)yield;}
        if(reflections.enabled){reflections.render(renderer,null,target);if(opening)yield;}
        if(volume.enabled){volume.render(renderer,null,target);if(opening)yield;}
        if(!mobile){
          bindDepth(photoActive?photo:focus);
          if(enabled)optics.render(renderer);
        }
        if(opening)yield;
        if(phone&&enabled)phone.begin(slots,previousViewProjection,u.inverseViewProjection.value,
          motionValid&&dt>0&&!opening&&!photoActive&&camera.position.distanceToSquared(lastCameraPosition)<64, u.motionAmount.value,camera.near);
        if(gradePass&&enabled){
          gradePass.target=slots.renderTarget;
          display.value=gradePass.target.texture;
          gradePass.render(renderer);
        }
        renderer.setRenderTarget(previous);presentation.render();
      }finally{renderer.setRenderTarget(previous);setVolumetricFogActive(false);}
      previousViewProjection.copy(viewProjection);lastCameraPosition.copy(camera.position);motionValid=true;
    }
  resize(width,height);
  return {
    ao,bloom,volume,reflections,lens,update,resize,setEnabled,setPhoto,setQualityTier,
    setScenePixelRatio(value){
      if(!Number.isFinite(value)||value<=0)throw Error('Invalid scene ratio');
      sceneRatio=value;
      if(phone)phone.resize(capturePixels?1:Math.min(1,value/renderer.getPixelRatio()));
      else resize(width,height,{nativePixels:capturePixels});
    },
    targets:{scene:target,optics:optics.target,display:slots.renderTarget,antialiased:antialiased.renderTarget},
    compareNextView(compare){compareView=compare;},
    async debugCaptures(){
      const copy=new THREE.RenderPipeline(renderer),images={};
      for(const [name,map]of Object.entries({scene:target.texture,optics:optics.target.texture,airRaw:volume.targetBuffer.texture,air:volume.filtered.texture,display:display.value,aa:antialiased.value})){
        copy.outputNode=texture(map);copy.needsUpdate=true;renderer.setRenderTarget(null);copy.render();images[name]=await renderer.userData.runtime.capture();
      }
      copy.dispose();return images;
    },
    // QA tone controls use the same live uniform objects as the native graph.
    composer:{passes:[focus,photo,grade,film]},
    setReflectionSource(world){streetWorld=world;if(!mobile)reflections.setSource(world);},settleReflections(){if(!mobile)return reflections.settleMask();},
    setGpuTiming(value){if(timing)timing.enabled=!!value;},setReflections(value){reflectionsRequested=!!value;setEnabled(enabled);},setReflectionBudget(ms){return reflections.setBudget(ms);},setReflectionTier(tier){return reflections.setTier(tier);},
    setVolumeLights(lights){volume.setLights(lights);},setVolumeEnabled(value){volumeRequested=!!value;volume.enabled=enabled&&volumeRequested;},setGustField(u){volume.setGustField(u);},
    setOcclusion(value){aoRequested=!!value;ao.enabled=enabled&&aoRequested;},resetMotion(){motionValid=false;motionAmount=0;},
    // Keep the mobile grade separate from the resolve. A nested RTT
    // triggers a synchronous program link behind the first world draw.
    async compilePresentation(){
      if(!enabled)return;
      if(gradePass){
        await compileScreen(renderer,gradePass.target,gradePass.quad);
        // Match the final pass's linear output context. The grade has
        // already applied AgX and the display transform.
        const {toneMapping,outputColorSpace}=renderer;
        presentation._update();
        try{
          renderer.toneMapping=THREE.NoToneMapping;
          renderer.outputColorSpace=THREE.ColorManagement.workingColorSpace;
          await compileScreen(renderer,null,presentation._quadMesh);
        }finally{
          renderer.toneMapping=toneMapping;
          renderer.outputColorSpace=outputColorSpace;
        }
        return;
      }
      if(ao.enabled){
        await compileScreen(renderer,ao.raw,ao.quad,ao.occlusion);
        await compileScreen(renderer,ao.filtered,ao.quad,ao.blur);
      }
      if(reflections.available&&reflections.requested)
        await compileScreen(renderer,reflections.target,reflections.quad);
      if(volume.enabled){
        await compileScreen(renderer,volume.targetBuffer,volume.quad,volume.material);
        await compileScreen(renderer,volume.filtered,volume.quad,volume.denoise);
      }
      await compileScreen(renderer,optics.target,optics.quad);
    },
    // Yield between the actual first draws.
    async renderOpening(yieldTask){
      for(const _ of draw(0,true))await yieldTask();
    },
    render(dt=0){draw(dt).next();},
    setLightDust(value){dustEnabled=!!value;focus.uniforms.dustTextureAmount.value=dustEnabled?1:0;if(!dustEnabled)film.uniforms.dirtAmount.value=0;},
    setBeacon(a){lens.setBeacon(a);focus.uniforms.beaconOrigin.value.copy(a.origin);focus.uniforms.beaconDirection.value.copy(a.direction);focus.uniforms.beaconStrength.value=a.strength;},
    setHeadlamps(beams,strength){
      const u=focus.uniforms;
      for(let i=0;i<2;i++){
        u.beamOrigin.value[i].copy(beams[i].origin);
        u.beamDirection.value[i].copy(beams[i].direction);
      }
      u.beamUp.value.copy(beams[0].up);
      u.beamStrength.value=strength;
    },
    get state(){return {streetVisibility:streets.state,lens:lens.state,backend:renderer.backend?.isWebGLBackend?'WebGL2':'WebGPU',enabled,qualityTier,presentation:{method:phone?.temporal?'adaptive viewport + two-frame resolve':mobile?'adaptive viewport + FXAA':upscaling?'FSR1 EASU + restrained RCAS':'native',scenePixels:[target.viewport.z,target.viewport.w],storagePixels:[target.width,target.height],outputPixels:mobile?[target.width,target.height]:[Math.round(width*renderer.getPixelRatio()),Math.round(height*renderer.getPixelRatio())],extraTargetBytes:phone?phone.bytes:upscaling?reconstruction._easuRT.width*reconstruction._easuRT.height*8:0},fullResolutionTargets:{color:phone?.temporal?3:mobile?2:4,depth:1,bytesPerPixel:phone?.temporal?20:mobile?16:36,estimatedBytes:target.width*target.height*(phone?.temporal?20:mobile?16:36),scope:'main post chain only; excludes effects, mirrors, shadows, textures and swapchain'},...current,gpuTiming:timing?.state||{available:false,reason:'Native runtime timing unavailable'},grainFrame:film.uniforms.grainFrame.value,bloomResolution:[bloom._renderTargetBright.width,bloom._renderTargetBright.height],bloomRadianceLimit:BLOOM_RADIANCE_LIMIT,volumetricFog:volume.state,wetReflections:reflections.state,lightDust:{enabled:dustEnabled,lensAmount:film.uniforms.dirtAmount.value},motionBlur:{enabled:enabled&&(!mobile||phone.temporal)&&!photoActive,amount:mobile?phone.blur:focus.uniforms.motionAmount.value,maxPixels:mobile?4:focus.uniforms.chase.value?8:4.2},ao:ao.enabled,softOcclusion:ao.state,pixelRatio:renderer.getPixelRatio(),depthOfField:{enabled:photoActive&&!mobile,photo:photoActive,focusDistance:photo.uniforms.focusDistance.value},order:mobile?['scene','linear-grade','agx-srgb',phone?.temporal?'two-frame resolve':'fxaa']:['scene','soft-contact-occlusion','wet-reflections','volumetric-air',photoActive?'photo-optics':'focus-motion','hdr-bloom','linear-grade','agx-srgb','fxaa','halation-fringe-grain']};},
    dispose(){phone?.dispose();for(const resource of [target,optics,ao,reflections,volume,bloom,gradePass??display,antialiased,reconstruction,presentation,lensDust])resource.dispose();},
  };
}
