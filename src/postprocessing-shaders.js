import * as THREE from 'three';
import {softOcclusionGLSL} from './soft-occlusion.js';
import {beaconScatteringGLSL,dustDensityGLSL,headlampScatteringGLSL} from './light-scattering.js';
import {HEADLAMP_PROFILE} from './headlamps.js';
import {volumeCompositeGLSL,volumeCompositeUniforms} from './volumetric-fog.js';
import {reflectionCompositeGLSL,reflectionUniforms} from './wet-reflections.js';
const vertexShader = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// Depth-aware motion and light scattering share the existing scene depth buffer.
// Driving scenery stays sharp without distance-blur texture reads.
const focusShader = {
  name: 'EverwildDistantFocus',
  uniforms: {tAO:{value:null},aoSize:{value:new THREE.Vector2()},aoStrength:{value:0},dustClock:{value:0},dustTextureAmount:{value:1},beaconOrigin:{value:new THREE.Vector3()},beaconDirection:{value:new THREE.Vector3(1,0,0)},beaconStrength:{value:0},tDiffuse:{value:null},tDepth:{value:null},near:{value:.045},far:{value:1900},resolution:{value:new THREE.Vector2(1,1)},inverseViewProjection:{value:new THREE.Matrix4()},previousViewProjection:{value:new THREE.Matrix4()},motionAmount:{value:0},beamOrigin:{value:[new THREE.Vector3(),new THREE.Vector3()]},beamDirection:{value:[new THREE.Vector3(0,0,-1),new THREE.Vector3(0,0,-1)]},beamCosines:{value:new THREE.Vector2(Math.cos(HEADLAMP_PROFILE.coneAngle),Math.cos(HEADLAMP_PROFILE.coneAngle*(1-HEADLAMP_PROFILE.penumbra)))},beamRange:{value:HEADLAMP_PROFILE.range},eye:{value:new THREE.Vector3()},beamStrength:{value:0}},
  vertexShader,
  fragmentShader:`uniform mat4 inverseViewProjection,previousViewProjection;uniform float motionAmount;uniform vec3 eye;uniform sampler2D tDiffuse,tDepth;uniform float near,far;uniform vec2 resolution;varying vec2 vUv;
    ${softOcclusionGLSL}
    ${reflectionCompositeGLSL}
    ${dustDensityGLSL}
    ${headlampScatteringGLSL}
    ${beaconScatteringGLSL}
    ${volumeCompositeGLSL}
    void main(){
      vec4 center=texture2D(tDiffuse,vUv);float depth=texture2D(tDepth,vUv).x;
      float distance=(near*far)/max(.00001,far-depth*(far-near));
      vec3 color=applyWetReflection(center.rgb,vUv,distance);
      // Camera reprojection, only on scenery beyond the car. Three bounded taps
      // imitate a short shutter without history buffers or temporal ghost trails.
      if(motionAmount>0. && distance>10. && depth<.9999999){
        vec4 world=inverseViewProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);world/=world.w;
        vec4 prior=previousViewProjection*world;
        if(prior.w>0.){
          vec2 motion=(vUv-(prior.xy/prior.w*.5+.5))*resolution*.46;
          motion*=min(1.,4.2/max(length(motion),.0001));motion/=resolution;
          vec3 trail=color;float total=1.;
          for(int i=1;i<=3;i++){vec2 q=clamp(vUv-motion*float(i)/3.,vec2(.001),vec2(.999));float sd=texture2D(tDepth,q).x;float sl=(near*far)/max(.00001,far-sd*(far-near));float weight=step(abs(sl-distance),max(1.,distance*.15));trail+=texture2D(tDiffuse,q).rgb*weight;total+=weight;}
          color=mix(color,trail/total,motionAmount*smoothstep(10.,22.,distance));
        }
      }
      color=applySoftOcclusion(color,vUv,distance);
      // Each beam begins at its own fitted lens, including at close range.
      if(beamStrength>.001&&volumeEnabled<.5){
        vec4 hit=inverseViewProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);hit/=hit.w;
        vec3 viewRay=normalize(hit.xyz-eye);float span=min(length(hit.xyz-eye),beamRange);
        float glow=headlampCone(viewRay,span,beamOrigin[0],beamDirection[0])+headlampCone(viewRay,span,beamOrigin[1],beamDirection[1]);
        color+=vec3(1.,.78,.48)*glow*.0012*beamStrength;
      }
      if(beaconStrength>.001){
        vec4 hit=inverseViewProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);hit/=hit.w;
        vec3 ray=normalize(hit.xyz-eye);float end=min(length(hit.xyz-eye),1600.);
        float glow=beaconCone(ray,end,beaconDirection)+beaconCone(ray,end,-beaconDirection);
        color+=vec3(1.,.84,.62)*glow*beaconStrength*.012;
      }
      color=applyVolume(color,vUv,distance);
      gl_FragColor=vec4(color,center.a);
    }`,
};
Object.assign(focusShader.uniforms,volumeCompositeUniforms());
Object.assign(focusShader.uniforms,reflectionUniforms());

const gradeShader = {
  name: 'EverwildAtmosphericGrade',
  uniforms: { tDiffuse: { value: null }, saturation: { value: .84 }, exposure: { value: .96 }, mood: { value: .6 }, warmth: { value: .2 }, contrast:{value:1.08} },
  vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse;uniform float saturation,exposure,mood,warmth,contrast;varying vec2 vUv;
    void main(){
      vec4 sampleColor=texture2D(tDiffuse,vUv);vec3 color=max(sampleColor.rgb,vec3(0.));
      float luminance=dot(color,vec3(.2126,.7152,.0722));
      color=mix(vec3(luminance),color,saturation);
      float shadows=1.-smoothstep(.015,.38,luminance);
      float highlights=smoothstep(.55,2.,luminance);
      // A slight cool shadow bias and amber highlights, without flattening the scene.
      color*=mix(vec3(1.),vec3(.97,.995,1.025),shadows*mood);
      // Contrast acts on luminance, preserving neutral fog and material hues.
      // Protect the dark toe and HDR highlights: raising the curve must not
      // erase night foliage, clip lamp colour, or turn haze into a hard band.
      float curveLuma=dot(color,vec3(.2126,.7152,.0722));
      float curveWeight=smoothstep(.003,.035,curveLuma)*(1.-smoothstep(1.5,8.,curveLuma));
      float curveGain=pow(max(curveLuma,.00001)/.18,(contrast-1.)*curveWeight);
      color*=clamp(curveGain,.72,1.22);
      color*=mix(vec3(1.),vec3(1.035,1.01,.975),highlights*warmth*.25);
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


export {focusShader,gradeShader,filmShader};
