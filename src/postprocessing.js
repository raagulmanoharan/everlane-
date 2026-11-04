import {createLensDustTexture} from './light-dust.js';
import {focusShader,gradeShader,filmShader} from './postprocessing-shaders.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { photoOpticsShader } from './photo-optics.js';
import { SoftOcclusionPass } from './soft-occlusion.js';
import { VolumetricFogPass } from './volumetric-fog.js';
import {setVolumetricFogActive} from './atmosphere.js';
import {WetReflectionPass} from './wet-reflections.js';
import {createGpuTiming} from './gpu-timing.js';

export {deriveFilmSettings} from './film-settings.js';
import {deriveFilmSettings} from './film-settings.js';

/**
 * Linear HDR scene → highlight bloom → grade → AgX/sRGB → FXAA → fine film.
 * Local air is a depth-clipped 3D density volume before optical grading.
 */
export function createPostProcessing(renderer, scene, camera, { width = 1, height = 1, densityMap=null, sun=null } = {}) {
  const composer = new EffectComposer(renderer);
  const scenePass = new RenderPass(scene, camera);
  composer.addPass(scenePass);
  const ao=new SoftOcclusionPass(camera);composer.addPass(ao);let aoRequested=true;
  const reflections=new WetReflectionPass(camera);composer.addPass(reflections);let reflectionsRequested=true;
  const volume=new VolumetricFogPass(camera,{densityMap,sun});composer.addPass(volume);let volumeRequested=!!densityMap;volume.enabled=volumeRequested;
  const photoOptics=new ShaderPass(photoOpticsShader);photoOptics.enabled=false;
  function bindDepth(pass){
    pass.uniforms.near.value=camera.near;pass.uniforms.far.value=camera.far;
    const render=pass.render.bind(pass);
    pass.render=(renderer,writeBuffer,readBuffer,...args)=>{
      pass.uniforms.tDepth.value=readBuffer.depthTexture;
      pass.uniforms.tReflection.value=reflections.target.texture;
      pass.uniforms.reflectionSize.value.set(reflections.target.width,reflections.target.height);
      pass.uniforms.reflectionEnabled.value=reflections.enabled?1:0;
      pass.uniforms.tAO.value=ao.filtered.texture;
      pass.uniforms.aoSize.value.copy(ao.occlusion.uniforms.targetSize.value);
      pass.uniforms.aoStrength.value=ao.enabled?ao.strength:0;
      pass.uniforms.tVolume.value=volume.filtered.texture;
      pass.uniforms.volumeSize.value.set(volume.targetBuffer.width,volume.targetBuffer.height);
      pass.uniforms.volumeEnabled.value=volume.enabled?1:0;
      const air=volume.material.uniforms;
      pass.uniforms.volumeDensity.value=air.fogDensity.value;
      pass.uniforms.volumeGround.value=air.surfaceMist.value.z;
      pass.uniforms.volumeDaylight.value=air.daylight.value;
      pass.uniforms.volumeFogColor.value.copy(air.fogColor.value);
      pass.uniforms.volumeSunColor.value.copy(air.sunColor.value);
      pass.uniforms.volumeSunDirection.value.copy(air.sunDirection.value);
      pass.uniforms.volumeEye.value.copy(air.eye.value);
      pass.uniforms.volumeInverseProjection.value.copy(camera.projectionMatrixInverse);
      pass.uniforms.volumeCameraWorld.value.copy(camera.matrixWorld);
      pass.uniforms.near.value=camera.near;pass.uniforms.far.value=camera.far;
      render(renderer,writeBuffer,readBuffer,...args);
    };
  }
  bindDepth(photoOptics);
  // One desktop pipeline on every device; depth consumers precede color-only passes.
  let focus,bloom,grade,film;
  for(const target of [composer.renderTarget1,composer.renderTarget2])target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  focus=new ShaderPass(focusShader);bindDepth(focus);composer.addPass(focus);
  bloom=new UnrealBloomPass(new THREE.Vector2(32,32),.28,.55,1.04);bloom.highPassUniforms.smoothWidth.value=.16;
  // A malformed material pixel must never poison the whole blur pyramid.
  // Keep normal HDR highlights while rejecting NaN and unbounded radiance.
  bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',`vec4 texel = texture2D( tDiffuse, vUv );
    texel.rgb=vec3(texel.r>=0.?min(texel.r,64.):0.,texel.g>=0.?min(texel.g,64.):0.,texel.b>=0.?min(texel.b,64.):0.);`)
    .replace('gl_FragColor = mix( outputColor, texel, alpha );',`// Select highlights in HDR, then bound only their optical spill. The
      // unmodified scene retains bright lamps and wet-road reflections.
      float peak=max(texel.r,max(texel.g,texel.b));
      texel.rgb/=1.+peak*.85;
      gl_FragColor = mix( outputColor, texel, alpha );`);
  const nativeBloomResize=bloom.setSize.bind(bloom);bloom.setSize=(w,h)=>{const scale=Math.min(.7,1280/Math.max(w,1));nativeBloomResize(Math.max(32,Math.round(w*scale)),Math.max(32,Math.round(h*scale)));};composer.addPass(bloom);
  grade=new ShaderPass(gradeShader);grade.material.toneMapped=false;composer.addPass(grade);
  const output=new OutputPass();composer.addPass(output);
  const fxaa=new ShaderPass(FXAAShader);
  // Keep silhouette antialiasing without averaging away scanned aggregate and
  // leaf detail. No sharpening halo or extra fullscreen pass is introduced.
  fxaa.material.fragmentShader=fxaa.material.fragmentShader.replace('_SubpixelBlending = 1.0','_SubpixelBlending = 0.35').replace('_RelativeThreshold = 0.063','_RelativeThreshold = 0.125');
  composer.addPass(fxaa);
  film=new ShaderPass(filmShader);film.material.toneMapped=false;composer.addPass(film);

  const lensDust=createLensDustTexture();let dustEnabled=true;
  film.uniforms.lensDirt.value=lensDust;film.uniforms.lightBloom.value=bloom.renderTargetsHorizontal[0].texture;
  let time = 0, initialized = false, enabled = true;
  let gpuTiming=null;
  let photoActive=false,motionValid=false,motionAmount=0;const previousViewProjection=new THREE.Matrix4(),viewProjection=new THREE.Matrix4(),lastCameraPosition=new THREE.Vector3();
  let current = deriveFilmSettings({});
  ao.strength=current.occlusionStrength;
  function update(dt, weather = {}, motion = {}) {
    const seconds = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .25) : 0;
    time += seconds;motionAmount=seconds>0&&!motion.reset&&!photoActive?THREE.MathUtils.smoothstep(Math.abs(motion.speed||0),1,20)*.35:0;
    volume.update(weather,scene.fog);
    reflections.requested=enabled&&reflectionsRequested;reflections.update(weather,scene.fog);
    if(motion.reset)motionValid=false;
    const target = deriveFilmSettings(weather);
    const blend = initialized ? 1 - Math.exp(-seconds / 2.5) : 1;
    for (const key of Object.keys(current)) current[key] += (target[key] - current[key]) * blend;
    initialized = true;
    ao.strength=current.occlusionStrength;
    const frame=Math.floor(time*24)%65536;
    focus.uniforms.dustClock.value=Number.isFinite(weather.elapsed)?weather.elapsed:time;focus.uniforms.dustTextureAmount.value=dustEnabled?1:0;
    film.uniforms.dirtAmount.value=dustEnabled?(1-THREE.MathUtils.smoothstep(weather.daylight??1,.08,.5))*.06:0;
    bloom.strength=current.bloomStrength;bloom.radius=current.bloomRadius;bloom.threshold=current.bloomThreshold;for(const key of ['saturation','exposure','mood','warmth','contrast'])grade.uniforms[key].value=current[key];film.uniforms.halation.value=current.halation;film.uniforms.chromatic.value=current.chromatic;film.uniforms.grain.value=current.grain;film.uniforms.vignette.value=current.vignette;film.uniforms.grainFrame.value=frame;
  }
  function resize(w, h) {
    motionValid=false;
    width = Math.max(1, w); height = Math.max(1, h);
    const ratio = renderer.getPixelRatio(); composer.setPixelRatio(ratio); composer.setSize(width, height);
    fxaa.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio));
    film.uniforms.resolution.value.set(width*ratio,height*ratio);focus.uniforms.resolution.value.set(width*ratio,height*ratio);
  }
  function setEnabled(value) {
    enabled = !!value;
    ao.enabled=enabled&&aoRequested;
    reflections.requested=enabled&&reflectionsRequested;reflections.enabled=reflections.requested&&reflections.available&&reflections.material.uniforms.wetness.value>.30&&reflections.material.uniforms.snow.value<.8;
    volume.enabled=enabled&&volumeRequested;
    focus.enabled=enabled&&!photoActive;bloom.enabled=grade.enabled=film.enabled=enabled;
  }
  function setPhoto(settings=null){
    if(settings&&!photoActive)composer.passes.splice(composer.passes.indexOf(focus),0,photoOptics);
    if(!settings&&photoActive)composer.removePass(photoOptics);
    motionValid=false;photoActive=!!settings;photoOptics.enabled=photoActive;
    focus.enabled=enabled&&!photoActive;
    if(!settings)return;
    for(const key of ['focusDistance','focalLength','fStop','finder'])if(settings[key]!==undefined)photoOptics.uniforms[key].value=settings[key];
    photoOptics.uniforms.near.value=camera.near;photoOptics.uniforms.far.value=camera.far;
    if(settings.frame){const r=settings.frame;photoOptics.uniforms.frame.value.set(r.x,r.y,r.width,r.height);}
  }
  resize(width, height);
  return {
    composer, ao, bloom, volume, reflections, update, resize, setEnabled,setPhoto,
    setReflectionSource(world){reflections.setSource(world);},
    settleReflections(){return reflections.settleMask();},
    setGpuTiming(enabled){if(enabled)gpuTiming??=createGpuTiming(renderer.getContext());if(gpuTiming)gpuTiming.enabled=enabled;},
    setReflections(value){reflectionsRequested=!!value;setEnabled(enabled);},
    setReflectionBudget(ms){reflections.setBudget(ms);},
    setVolumeLights(lights){volume.setLights(lights);},
    setVolumeEnabled(value){volumeRequested=!!value;volume.enabled=enabled&&volumeRequested;},
    setGustField(uniforms){volume.setGustField(uniforms);},
    setOcclusion(value){aoRequested=!!value;ao.enabled=enabled&&aoRequested;},
    resetMotion(){motionValid=false;motionAmount=0;},
    render(dt = 0) {
      ao.occlusion.uniforms.fogDensity.value=scene.fog?.isFogExp2?Math.max(0,scene.fog.density):0;
      camera.updateMatrixWorld();viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      focus.uniforms.eye.value.copy(camera.position);focus.uniforms.inverseViewProjection.value.copy(viewProjection).invert();focus.uniforms.previousViewProjection.value.copy(motionValid?previousViewProjection:viewProjection);focus.uniforms.motionAmount.value=motionValid&&dt>0&&camera.position.distanceTo(lastCameraPosition)<8?motionAmount:0;
      // Mirror cameras render outside this scope and retain the continuous
      // analytical fallback. Never leave global fog disabled after an error.
      setVolumetricFogActive(volume.enabled);
      gpuTiming?.begin();
      try{composer.render(dt);}finally{gpuTiming?.end();setVolumetricFogActive(false);}
      previousViewProjection.copy(viewProjection);lastCameraPosition.copy(camera.position);motionValid=true;
    },
    setLightDust(value){dustEnabled=!!value;focus.uniforms.dustTextureAmount.value=dustEnabled?1:0;if(!dustEnabled)film.uniforms.dirtAmount.value=0;},
    setBeacon(atmosphere){focus.uniforms.beaconOrigin.value.copy(atmosphere.origin);focus.uniforms.beaconDirection.value.copy(atmosphere.direction);focus.uniforms.beaconStrength.value=atmosphere.strength;},
    setHeadlamps(beams,strength){for(let i=0;i<2;i++){focus.uniforms.beamOrigin.value[i].copy(beams[i].origin);focus.uniforms.beamDirection.value[i].copy(beams[i].direction);}focus.uniforms.eye.value.copy(camera.position);focus.uniforms.beamStrength.value=strength;},
    get state() {
      return { enabled, ...current, grainFrame: film.uniforms.grainFrame.value,
        gpuTiming:gpuTiming?.state??null,
        bloomResolution: [bloom.renderTargetBright.width,bloom.renderTargetBright.height],
        bloomRadianceLimit:1/.85,
        volumetricFog:volume.state,
        wetReflections:reflections.state,
        lightDust:{enabled:dustEnabled,lensAmount:film.uniforms.dirtAmount.value,extraPasses:0,worldSpaceBeams:true},
        beaconScatter:{samplesPerInterval:4,extraPasses:0,strength:focus.uniforms.beaconStrength.value,depthClipped:true},
        headlampScatter:{samples:volume.enabled?volume.state.steps:4,sharedVolumePass:volume.enabled,beams:2,origins:focus.uniforms.beamOrigin.value.map(p=>p.toArray()),directions:focus.uniforms.beamDirection.value.map(p=>p.toArray()),depthClipped:true,extraPasses:0,strength:focus.uniforms.beamStrength.value},
        motionBlur:{enabled:focus.enabled&&!photoActive,amount:focus.uniforms.motionAmount.value,maxPixels:4.2},
        ao: ao.enabled,softOcclusion:ao.state, pixelRatio: renderer.getPixelRatio(),
        depthOfField:{enabled:photoActive,photo:photoActive,focusDistance:photoOptics.uniforms.focusDistance.value},
        order: ['scene', 'soft-contact-occlusion','wet-reflections','volumetric-air',photoActive?'photo-optics':'focus-motion', 'hdr-bloom', 'linear-grade', 'agx-srgb', 'fxaa', 'halation-fringe-grain'] };
    },
    dispose() {lensDust.dispose();
      gpuTiming?.dispose();
      if(!photoActive)photoOptics.dispose();
      for (const pass of composer.passes) pass.dispose?.();
      composer.dispose();
    },
  };
}
