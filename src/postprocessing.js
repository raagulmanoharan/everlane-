import {createLensDustTexture} from './light-dust.js';
import {beaconScatteringGLSL,dustDensityGLSL} from './light-scattering.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { photoOpticsShader } from './photo-optics.js';

const bounded = (value, fallback = 0) => Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 1) : fallback;
const vertexShader = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

/** Pure target calculation; the runtime smooths these values before rendering. */
export function deriveFilmSettings(weather = {}, mobile = false) {
  const wet = bounded(weather.weatherAmount, .35);
  const mood = bounded(weather.mood, .4 + wet * .45);
  const mist = bounded(weather.mist, wet * .5);
  const warmth = bounded(weather.warmth, .2);
  const night = 1-bounded(weather.daylight,1);
  // Overcast daylight already has low directional contrast. Keep readable
  // midtones instead of adding a second dusk treatment in the grade.
  const softDay=THREE.MathUtils.smoothstep(1-night,.08,.75)*(.65+.35*bounded(weather.cloudCover,.9));
  return {
    mood, mist, warmth, contrast:THREE.MathUtils.lerp(1.11+mood*.07,1.025+mood*.025,softDay), halation:.045+night*.025, chromatic:.45+mood*.15,
    shadowTint:mood*(1-softDay*.7),
    saturation: THREE.MathUtils.lerp(.86-mood*.15,.91-mood*.045,softDay),
    exposure: .96 - mood * .045,
    bloomStrength: (.22 + mist * .27 + mood * .035 + night*.17) * (mobile ? 1.05 : 1),
    bloomRadius: .48 + mist * .17 + night*.10,
    bloomThreshold: 1.04,
    grain: THREE.MathUtils.lerp((mobile?.0085:.011)+mood*.0015,(mobile?.006:.008)+mood*.0008,softDay),
    vignette: THREE.MathUtils.lerp(.075+mood*.065,.04+mood*.035,softDay),
  };
}

// Distant-only focus softening from the existing scene depth buffer. No extra
// geometry or normal pass; the car and near road remain sharp for driving.
const focusShader = {
  name: 'EverwildDistantFocus',
  uniforms: {dustClock:{value:0},dustTextureAmount:{value:1},beaconOrigin:{value:new THREE.Vector3()},beaconDirection:{value:new THREE.Vector3(1,0,0)},beaconStrength:{value:0},tDiffuse:{value:null},tDepth:{value:null},near:{value:.045},far:{value:1900},resolution:{value:new THREE.Vector2(1,1)},inverseViewProjection:{value:new THREE.Matrix4()},previousViewProjection:{value:new THREE.Matrix4()},motionAmount:{value:0},beamOrigin:{value:new THREE.Vector3()},beamDirection:{value:new THREE.Vector3(0,0,-1)},eye:{value:new THREE.Vector3()},beamStrength:{value:0}},
  vertexShader,
  fragmentShader:`uniform mat4 inverseViewProjection,previousViewProjection;uniform float motionAmount,beamStrength;uniform vec3 beamOrigin,beamDirection,eye;uniform sampler2D tDiffuse,tDepth;uniform float near,far;uniform vec2 resolution;varying vec2 vUv;
    ${dustDensityGLSL}
    ${beaconScatteringGLSL}
    void main(){
      vec4 center=texture2D(tDiffuse,vUv);float depth=texture2D(tDepth,vUv).x;
      float distance=(near*far)/max(.00001,far-depth*(far-near));
      float blur=smoothstep(90.,260.,distance);vec2 stepSize=vec2(1.25)/resolution*blur;
      vec3 soft=(texture2D(tDiffuse,vUv+vec2(stepSize.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(stepSize.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,stepSize.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,stepSize.y)).rgb)*.25;
      vec3 color=mix(center.rgb,soft,blur*.5);
      // Camera reprojection, only on scenery beyond the car. Three bounded taps
      // imitate a short shutter without history buffers or temporal ghost trails.
      if(motionAmount>0. && distance>10. && depth<.9999999){
        vec4 world=inverseViewProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);world/=world.w;
        vec4 prior=previousViewProjection*world;
        if(prior.w>0.){
          vec2 motion=(vUv-(prior.xy/prior.w*.5+.5))*resolution*.38;
          motion*=min(1.,3.2/max(length(motion),.0001));motion/=resolution;
          vec3 trail=color;float total=1.;
          for(int i=1;i<=3;i++){vec2 q=clamp(vUv-motion*float(i)/3.,vec2(.001),vec2(.999));float sd=texture2D(tDepth,q).x;float sl=(near*far)/max(.00001,far-sd*(far-near));float weight=step(abs(sl-distance),max(1.,distance*.15));trail+=texture2D(tDiffuse,q).rgb*weight;total+=weight;}
          color=mix(color,trail/total,motionAmount*smoothstep(10.,22.,distance));
        }
      }
      // Four depth-bounded samples of one soft combined halogen cone. Reuses the
      // existing depth/focus pass: no shadow map, ray queries or extra render target.
      if(beamStrength>.001 && distance>3.){
        vec4 hit=inverseViewProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);hit/=hit.w;
        vec3 viewRay=normalize(hit.xyz-eye);float span=min(length(hit.xyz-eye),82.);
        float glow=0.;
        for(int i=0;i<4;i++){
          vec3 p=eye+viewRay*(span*(float(i)+.5)/4.);vec3 q=p-beamOrigin;
          float axial=dot(q,beamDirection);float radius=max(1.,axial*.34);
          float radial=length(q-beamDirection*axial)/radius;
          glow+=exp(-radial*radial*2.4)*smoothstep(1.,7.,axial)*(1.-smoothstep(28.,95.,axial))*aerosolDensity(p);
        }
        color+=vec3(1.,.78,.48)*glow*span*.00032*beamStrength;
      }
      if(beaconStrength>.001){
        vec4 hit=inverseViewProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);hit/=hit.w;
        vec3 ray=normalize(hit.xyz-eye);float end=min(length(hit.xyz-eye),1600.);
        float glow=beaconCone(ray,end,beaconDirection)+beaconCone(ray,end,-beaconDirection);
        color+=vec3(1.,.84,.62)*glow*beaconStrength*.032;
      }
      gl_FragColor=vec4(color,center.a);
    }`,
};

// Mobile combines atmosphere and a restrained halo in one HDR pass, avoiding
// the many full-screen bloom and depth-of-field passes used on desktop.
const mobileFilmShader = {
  name:'EverwildMobileAtmosphere',
  uniforms:{tDiffuse:{value:null},tDepth:{value:null},near:{value:.045},far:{value:1900},saturation:{value:.84},exposure:{value:.96},mood:{value:.6},shadowTint:{value:.6},warmth:{value:.2},grain:{value:.009},vignette:{value:.12},grainFrame:{value:0},resolution:{value:new THREE.Vector2(1,1)},bloomStrength:{value:.2},mist:{value:.4}},
  vertexShader,
  fragmentShader:`uniform sampler2D tDiffuse,tDepth;uniform float near,far,saturation,exposure,mood,shadowTint,warmth,grain,vignette,grainFrame,bloomStrength,mist;uniform vec2 resolution;varying vec2 vUv;
  float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
  void main(){
    vec3 color=max(texture2D(tDiffuse,vUv).rgb,vec3(0.));
    vec2 texel=vec2(1.)/resolution;
    // Two samples soften only distant scenery; the road and car stay sharp.
    float depth=texture2D(tDepth,vUv).x;
    float distance=(near*far)/max(.00001,far-depth*(far-near));
    float focus=smoothstep(100.,260.,distance);
    vec3 distant=(texture2D(tDiffuse,vUv+texel*vec2(1.3,0.)).rgb+texture2D(tDiffuse,vUv-texel*vec2(1.3,0.)).rgb)*.5;
    color=mix(color,distant,focus*.32);
    // A small near halo plus a wider, mist-dependent halo in one pass.
    vec2 nearOffset=texel*2.0,farOffset=texel*(4.0+mist*3.0);
    vec3 halo=(max(texture2D(tDiffuse,vUv+nearOffset).rgb-.9,0.)+max(texture2D(tDiffuse,vUv-nearOffset).rgb-.9,0.))*.32;
    halo+=(max(texture2D(tDiffuse,vUv+farOffset).rgb-.9,0.)+max(texture2D(tDiffuse,vUv-farOffset).rgb-.9,0.))*.18;
    color+=halo*bloomStrength;
    float luminance=dot(color,vec3(.2126,.7152,.0722));color=mix(vec3(luminance),color,saturation);
    float shadows=1.-smoothstep(.015,.38,luminance),highlights=smoothstep(.55,2.,luminance);
    color*=mix(vec3(1.),vec3(.95,.992,1.035),shadows*shadowTint);color*=mix(vec3(1.),vec3(1.06,1.01,.955),highlights*warmth*.55);color*=exposure;
    vec2 p=vUv-.5;p.x*=resolution.x/max(resolution.y,1.);float edge=length(p)/length(vec2(.5*resolution.x/max(resolution.y,1.),.5));color*=1.-vignette*smoothstep(.36,1.,edge);
    vec2 pixel=floor(gl_FragCoord.xy)+vec2(grainFrame*37.17,grainFrame*13.71);float noise=hash(pixel)-hash(pixel+vec2(19.19,47.31));color+=vec3(noise*grain*smoothstep(.015,.13,luminance));
    gl_FragColor=vec4(max(color,vec3(0.)),1.);
  }`,
};

const gradeShader = {
  name: 'EverwildAtmosphericGrade',
  uniforms: { tDiffuse: { value: null }, saturation: { value: .84 }, exposure: { value: .96 }, mood: { value: .6 }, shadowTint:{value:.6}, warmth: { value: .2 }, contrast:{value:1.08} },
  vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse;uniform float saturation,exposure,mood,shadowTint,warmth,contrast;varying vec2 vUv;
    void main(){
      vec4 sampleColor=texture2D(tDiffuse,vUv);vec3 color=max(sampleColor.rgb,vec3(0.));
      float luminance=dot(color,vec3(.2126,.7152,.0722));
      color=mix(vec3(luminance),color,saturation);
      float shadows=1.-smoothstep(.015,.38,luminance);
      float highlights=smoothstep(.55,2.,luminance);
      // A slight blue-green shadow bias and amber highlights, without flattening the scene.
      color*=mix(vec3(1.),vec3(.94,.99,1.035),shadows*shadowTint);
      color=pow(max(color,vec3(.00001)),vec3(contrast))*pow(.18,1.-contrast);
      color*=mix(vec3(1.),vec3(1.06,1.01,.955),highlights*warmth*.55);
      gl_FragColor=vec4(max(color*exposure,vec3(0.)),sampleColor.a);
    }`,
};

const filmShader = {
  name: 'EverwildFineFilm',
  uniforms: { lensDirt:{value:null},lightBloom:{value:null},dirtAmount:{value:0},tDiffuse: { value: null }, grain: { value: .009 }, vignette: { value: .12 }, grainFrame: { value: 0 },halation:{value:.045},chromatic:{value:.5}, resolution: { value: new THREE.Vector2(1, 1) } },
  vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse,lensDirt,lightBloom;uniform float dirtAmount;uniform float grain,vignette,grainFrame,halation,chromatic;uniform vec2 resolution;varying vec2 vUv;
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    void main(){
      vec2 radial=vUv-.5;float fringe=pow(clamp(length(radial)*1.42,0.,1.),2.);
      vec2 shift=normalize(radial+vec2(.00001))*chromatic*fringe/resolution;
      vec4 sampleColor=texture2D(tDiffuse,vUv);vec3 color=vec3(texture2D(tDiffuse,vUv+shift).r,sampleColor.g,texture2D(tDiffuse,vUv-shift).b);
      // Warm emulsion scatter around bright sources, distinct from neutral HDR bloom.
      vec3 halo=vec3(0.);vec2 h=vec2(3.5)/resolution;
      halo+=max(texture2D(tDiffuse,vUv+vec2(h.x,0.)).rgb-.74,0.);
      halo+=max(texture2D(tDiffuse,vUv-vec2(h.x,0.)).rgb-.74,0.);
      halo+=max(texture2D(tDiffuse,vUv+vec2(0.,h.y)).rgb-.74,0.);
      halo+=max(texture2D(tDiffuse,vUv-vec2(0.,h.y)).rgb-.74,0.);
      color+=halo*.25*vec3(1.,.32,.12)*halation;
      // Dirt is revealed by the existing HDR highlight pyramid, never by ordinary sky/road brightness.
      vec3 incident=max(texture2D(lightBloom,vUv).rgb,vec3(0.));
      float dirt=texture2D(lensDirt,vUv).r;
      color+=sqrt(incident/(vec3(1.)+incident))*dirt*dirtAmount;
      float luma=dot(color,vec3(.2126,.7152,.0722));
      vec2 p=vUv-.5;p.x*=resolution.x/max(resolution.y,1.);
      float edge=length(p)/length(vec2(.5*resolution.x/max(resolution.y,1.),.5));
      color*=1.-vignette*smoothstep(.36,1.,edge);
      // Grain is display-space, one physical pixel wide, and follows FXAA so it stays fine.
      vec2 pixel=floor(gl_FragCoord.xy)+vec2(grainFrame*37.17,grainFrame*13.71);
      float noise=hash(pixel)-hash(pixel+vec2(19.19,47.31));
      float grainWeight=smoothstep(.015,.13,luma)*(1.-smoothstep(.70,1.,luma)*.7);
      color+=vec3(noise*grain*grainWeight);
      gl_FragColor=vec4(clamp(color,0.,1.),sampleColor.a);
    }`,
};

/**
 * Linear HDR scene → highlight bloom → grade → ACES/sRGB → FXAA → fine film.
 * Fog is atmospheric scene geometry shading and is not a flat screen overlay.
 */
export function createPostProcessing(renderer, scene, camera, { mobile = false, width = 1, height = 1 } = {}) {
  const composer = new EffectComposer(renderer);
  const scenePass = new RenderPass(scene, camera);
  composer.addPass(scenePass);
  const photoOptics=new ShaderPass(photoOpticsShader);photoOptics.enabled=false;
  const opticsRender=photoOptics.render.bind(photoOptics);
  photoOptics.render=(renderer,writeBuffer,readBuffer,...args)=>{photoOptics.uniforms.tDepth.value=readBuffer.depthTexture;opticsRender(renderer,writeBuffer,readBuffer,...args);};
  // Must consume depth immediately after the scene, before color-only passes swap buffers.
  // Inserted only while the camera is raised; driving keeps its original pass list.
  // The mobile pipeline keeps color, tone mapping and antialiasing, while
  // replacing depth blur and multi-resolution bloom with one bounded pass.
  const ao={enabled:false};let focus=null,bloom=null,grade=null,film=null,mobileFilm=null;
  if(mobile){
    for(const target of [composer.renderTarget1,composer.renderTarget2])target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    mobileFilm=new ShaderPass(mobileFilmShader);mobileFilm.material.toneMapped=false;
    mobileFilm.uniforms.near.value=camera.near;mobileFilm.uniforms.far.value=camera.far;
    const mobileRender=mobileFilm.render.bind(mobileFilm);mobileFilm.render=(renderer,writeBuffer,readBuffer,...args)=>{mobileFilm.uniforms.tDepth.value=readBuffer.depthTexture;mobileRender(renderer,writeBuffer,readBuffer,...args);};
    composer.addPass(mobileFilm);
  }else{
    for(const target of [composer.renderTarget1,composer.renderTarget2])target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    focus=new ShaderPass(focusShader);focus.uniforms.near.value=camera.near;focus.uniforms.far.value=camera.far;
    const focusRender=focus.render.bind(focus);focus.render=(renderer,writeBuffer,readBuffer,...args)=>{focus.uniforms.tDepth.value=readBuffer.depthTexture;focusRender(renderer,writeBuffer,readBuffer,...args);};composer.addPass(focus);focus.enabled=true;
    bloom=new UnrealBloomPass(new THREE.Vector2(32,32),.28,.55,1.04);bloom.highPassUniforms.smoothWidth.value=.16;
    // A malformed material pixel must never poison the whole blur pyramid.
    // Keep normal HDR highlights while rejecting NaN and unbounded radiance.
    bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',`vec4 texel = texture2D( tDiffuse, vUv );
      texel.rgb=vec3(texel.r>=0.?min(texel.r,64.):0.,texel.g>=0.?min(texel.g,64.):0.,texel.b>=0.?min(texel.b,64.):0.);`);
    const nativeBloomResize=bloom.setSize.bind(bloom);bloom.setSize=(w,h)=>{const scale=Math.min(.7,1280/Math.max(w,1));nativeBloomResize(Math.max(32,Math.round(w*scale)),Math.max(32,Math.round(h*scale)));};composer.addPass(bloom);
    grade=new ShaderPass(gradeShader);grade.material.toneMapped=false;composer.addPass(grade);
  }
  const output=new OutputPass();composer.addPass(output);
  const fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);
  if(!mobile){film=new ShaderPass(filmShader);film.material.toneMapped=false;composer.addPass(film);}

  const lensDust=mobile?null:createLensDustTexture();let dustEnabled=true;
  if(film){film.uniforms.lensDirt.value=lensDust;film.uniforms.lightBloom.value=bloom.renderTargetsHorizontal[0].texture;}
  let time = 0, initialized = false, enabled = true;
  let photoActive=false,motionValid=false,motionAmount=0;const previousViewProjection=new THREE.Matrix4(),viewProjection=new THREE.Matrix4(),lastCameraPosition=new THREE.Vector3();
  let current = deriveFilmSettings({}, mobile);
  function update(dt, weather = {}, motion = {}) {
    const seconds = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .25) : 0;
    time += seconds;motionAmount=seconds>0&&!motion.reset&&!photoActive?THREE.MathUtils.smoothstep(Math.abs(motion.speed||0),1,20)*.65:0;
    if(motion.reset)motionValid=false;
    const target = deriveFilmSettings(weather, mobile);
    const blend = initialized ? 1 - Math.exp(-seconds / 2.5) : 1;
    for (const key of Object.keys(current)) current[key] += (target[key] - current[key]) * blend;
    initialized = true;
    const frame=Math.floor(time*24)%65536;
    if(focus){focus.uniforms.dustClock.value=Number.isFinite(weather.elapsed)?weather.elapsed:time;focus.uniforms.dustTextureAmount.value=dustEnabled?1:0;}
    if(film)film.uniforms.dirtAmount.value=dustEnabled?(1-THREE.MathUtils.smoothstep(weather.daylight??1,.08,.5))*.18:0;
    if(mobile){for(const key of ['saturation','exposure','mood','shadowTint','warmth','grain','vignette','bloomStrength','mist'])mobileFilm.uniforms[key].value=current[key];mobileFilm.uniforms.grainFrame.value=frame;}
    else{bloom.strength=current.bloomStrength;bloom.radius=current.bloomRadius;bloom.threshold=current.bloomThreshold;for(const key of ['saturation','exposure','mood','shadowTint','warmth','contrast'])grade.uniforms[key].value=current[key];film.uniforms.halation.value=current.halation;film.uniforms.chromatic.value=current.chromatic;film.uniforms.grain.value=current.grain;film.uniforms.vignette.value=current.vignette;film.uniforms.grainFrame.value=frame;}
  }
  function resize(w, h) {
    motionValid=false;
    width = Math.max(1, w); height = Math.max(1, h);
    const ratio = renderer.getPixelRatio(); composer.setPixelRatio(ratio); composer.setSize(width, height);
    fxaa.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio));
    if(mobile)mobileFilm.uniforms.resolution.value.set(width*ratio,height*ratio);
    else{film.uniforms.resolution.value.set(width*ratio,height*ratio);focus.uniforms.resolution.value.set(width*ratio,height*ratio);}
  }
  function setEnabled(value) {
    enabled = !!value;
    if(mobile)mobileFilm.enabled=enabled;else{focus.enabled=enabled&&!photoActive;bloom.enabled=grade.enabled=film.enabled=enabled;}
  }
  function setPhoto(settings=null){
    if(settings&&!photoActive)composer.passes.splice(1,0,photoOptics);
    if(!settings&&photoActive)composer.removePass(photoOptics);
    motionValid=false;photoActive=!!settings;photoOptics.enabled=photoActive;
    if(focus)focus.enabled=enabled&&!photoActive;
    if(!settings)return;
    for(const key of ['focusDistance','focalLength','fStop','finder'])if(settings[key]!==undefined)photoOptics.uniforms[key].value=settings[key];
    photoOptics.uniforms.near.value=camera.near;photoOptics.uniforms.far.value=camera.far;
    if(settings.frame){const r=settings.frame;photoOptics.uniforms.frame.value.set(r.x,r.y,r.width,r.height);}
  }
  resize(width, height);
  return {
    composer, ao, bloom, update, resize, setEnabled,setPhoto,
    resetMotion(){motionValid=false;motionAmount=0;},
    render(dt = 0) {
      camera.updateMatrixWorld();viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(focus){focus.uniforms.eye.value.copy(camera.position);focus.uniforms.inverseViewProjection.value.copy(viewProjection).invert();focus.uniforms.previousViewProjection.value.copy(motionValid?previousViewProjection:viewProjection);focus.uniforms.motionAmount.value=motionValid&&dt>0&&camera.position.distanceTo(lastCameraPosition)<8?motionAmount:0;}
      composer.render(dt);previousViewProjection.copy(viewProjection);lastCameraPosition.copy(camera.position);motionValid=true;
    },
    setLightDust(value){dustEnabled=!!value;if(focus)focus.uniforms.dustTextureAmount.value=dustEnabled?1:0;if(film&&!dustEnabled)film.uniforms.dirtAmount.value=0;},
    setBeacon(atmosphere){if(!focus)return;focus.uniforms.beaconOrigin.value.copy(atmosphere.origin);focus.uniforms.beaconDirection.value.copy(atmosphere.direction);focus.uniforms.beaconStrength.value=atmosphere.strength;},
    setHeadlamp(origin,direction,strength){if(!focus)return;focus.uniforms.beamOrigin.value.copy(origin);focus.uniforms.beamDirection.value.copy(direction);focus.uniforms.eye.value.copy(camera.position);focus.uniforms.beamStrength.value=strength;},
    get state() {
      return { enabled, ...current, grainFrame: (mobile?mobileFilm:film).uniforms.grainFrame.value,
        bloomResolution: mobile?[0,0]:[bloom.renderTargetBright.width,bloom.renderTargetBright.height],
        lightDust:{enabled:dustEnabled,lensAmount:film?.uniforms.dirtAmount.value||0,extraPasses:0,worldSpaceBeams:true},
        beaconScatter:{samplesPerInterval:4,extraPasses:0,strength:focus?.uniforms.beaconStrength.value||0,depthClipped:true},
        headlampScatter:{samples:4,extraPasses:0,strength:focus?.uniforms.beamStrength.value||0},
        motionBlur:{enabled:!!focus?.enabled&&!photoActive,amount:focus?.uniforms.motionAmount.value||0,maxPixels:3.2},
        ao: ao.enabled, pixelRatio: renderer.getPixelRatio(),
        depthOfField:{enabled:photoActive||enabled,photo:photoActive,focusDistance:photoOptics.uniforms.focusDistance.value,startsAt:mobile?100:90,fullAt:260},
        order: mobile?['scene','mobile-atmosphere','aces-srgb','fxaa']:['scene', 'focus-motion', 'hdr-bloom', 'linear-grade', 'aces-srgb', 'fxaa', 'halation-fringe-grain'] };
    },
    dispose() {lensDust?.dispose();
      if(!photoActive)photoOptics.dispose();
      for (const pass of composer.passes) pass.dispose?.();
      composer.dispose();
    },
  };
}
