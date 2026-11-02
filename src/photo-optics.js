import * as THREE from 'three';
import {softOcclusionGLSL} from './soft-occlusion.js';
import {volumeCompositeGLSL,volumeCompositeUniforms} from './volumetric-fog.js';
import {reflectionCompositeGLSL,reflectionUniforms} from './wet-reflections.js';

// CoC in sensor space (thin lens). 24 depth-aware disk taps only in photo mode;
// reuses the scene's existing depth attachment and requires no geometry pass.
export const photoOpticsShader={
  name:'WayfarerOptics',
  uniforms:{tAO:{value:null},aoSize:{value:new THREE.Vector2()},aoStrength:{value:0},tDiffuse:{value:null},tDepth:{value:null},near:{value:.045},far:{value:1900},focusDistance:{value:35},focalLength:{value:35},fStop:{value:5.6},frame:{value:new THREE.Vector4(0,0,1,1)},finder:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
    uniform sampler2D tDiffuse,tDepth;uniform float near,far,focusDistance,focalLength,fStop,finder;uniform vec4 frame;varying vec2 vUv;
    ${softOcclusionGLSL}
    ${reflectionCompositeGLSL}
    ${volumeCompositeGLSL}
    float depthAt(vec2 uv){float d=texture2D(tDepth,uv).r;return near*far/max(.000001,far-d*(far-near));}
    float coc(float z){float f=focalLength*.001;return clamp((f*f*(z-focusDistance))/(max(.001,fStop*z*(focusDistance-f))*.024),-.030,.030);}
    void main(){
      vec2 q=(vUv-frame.xy)/frame.zw-.5;float r2=dot(q,q);
      vec2 uv=vUv+q*r2*.005*frame.zw;
      float z=depthAt(uv),c=coc(z),radius=abs(c)*.5;
      vec3 sum=applyWetReflection(texture2D(tDiffuse,uv).rgb,uv,z);float total=1.;
      for(int i=0;i<24;i++){
        float fi=float(i),a=fi*2.39996323,rr=sqrt((fi+.5)/24.);
        vec2 offset=vec2(cos(a)*.75,sin(a))*rr*radius*frame.zw;
        vec2 sampleUV=clamp(uv+offset,vec2(.001),vec2(.999));float dz=depthAt(sampleUV),dc=coc(dz);
        // Avoid bleeding a sharply focused foreground edge into distant bokeh.
        float weight=dz<z*.92&&abs(dc)<radius*.7?.02:1.;
        sum+=applyWetReflection(texture2D(tDiffuse,sampleUV).rgb,sampleUV,dz)*weight;total+=weight;
      }
      vec3 color=applySoftOcclusion(sum/total,uv,z);
      float edge=smoothstep(.26,.51,max(abs(q.x),abs(q.y)));
      if(finder>.5){
        vec2 softness=frame.zw*.006*edge*edge;
        vec3 peripheral=(texture2D(tDiffuse,uv+vec2(softness.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(softness.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,softness.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,softness.y)).rgb)*.25;
        color=mix(color,peripheral,edge*.44);
      }
      vec2 fringe=q*r2*(.0015+finder*edge*.009)*frame.zw;
      color.r+=texture2D(tDiffuse,uv+fringe).r-texture2D(tDiffuse,uv).r;
      color.b+=texture2D(tDiffuse,uv-fringe).b-texture2D(tDiffuse,uv).b;
      color*=1.-.18*smoothstep(.08,.56,r2);
      // A faint coated-glass edge reflection belongs to the finder, not the print.
      color+=finder*vec3(.005,.012,.014)*pow(clamp(r2*1.8,0.,1.),3.);
      color=applyVolume(color,uv,z);
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
    }`,
};
Object.assign(photoOpticsShader.uniforms,volumeCompositeUniforms());
Object.assign(photoOpticsShader.uniforms,reflectionUniforms());

export const photoFov=(mm=35)=>THREE.MathUtils.radToDeg(2*Math.atan(24/(2*mm)));
export const finderFov=(mm=35)=>THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(photoFov(mm)/2))/.76));
export function captureSize(maxTextureSize=4096,maxRenderbufferSize=maxTextureSize){const width=Math.min(3840,maxTextureSize,maxRenderbufferSize);return{width:Math.floor(width/4)*4,height:Math.floor(width/4)*3};}
