import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const reconstruct=`
 uniform sampler2D tDepth;
 uniform mat4 inverseProjection;
 vec3 positionAt(vec2 uv){
  float d=texture2D(tDepth,uv).r;
  vec4 p=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);
  return p.xyz/p.w;
 }
`;
const occlusionShader=`
 varying vec2 vUv;
 uniform vec2 sourceSize,targetSize;
 uniform float projectionScale,radius,worldRadius,fogDensity;
 ${reconstruct}
 void main(){
  vec3 p=positionAt(vUv);float z=-p.z;
  // Leave the cabin, sky and fog untouched. No long-distance depth noise.
  if(z<.8||z>180.){gl_FragColor=vec4(0.,min(z,60000.),0.,1.);return;}
  // Wider depth derivatives resist precision noise on distant roads and walls.
  vec2 pixel=max(2.,floor(z/30.))/sourceSize;
  vec3 left=positionAt(vUv-vec2(pixel.x,0.)),right=positionAt(vUv+vec2(pixel.x,0.));
  vec3 down=positionAt(vUv-vec2(0.,pixel.y)),up=positionAt(vUv+vec2(0.,pixel.y));
  // Choose the neighbour on the same surface at object silhouettes.
  vec3 dx=abs(p.z-left.z)<abs(right.z-p.z)?p-left:right-p;
  vec3 dy=abs(p.z-down.z)<abs(up.z-p.z)?p-down:up-p;
  vec3 n=cross(dx,dy);n*=inversesqrt(max(dot(n,n),1.e-12));
  if(dot(n,-p)<0.)n=-n;
  vec2 cell=floor(vUv*targetSize);
  float rotation=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453)*6.2831853;
  float contact=0.,shelter=0.;
  for(int i=0;i<12;i++){
   // Keep twelve taps: eight small contacts and four broader environmental
   // samples for foundations, tree clusters, verges and retaining walls.
   bool broad=i>=8;float f=float(broad?i-8:i)+.5;
   float span=broad?worldRadius:radius,angle=float(i)*2.39996323+rotation;
   float pixels=min(64.,span*projectionScale*targetSize.y/max(z,.8));
   vec2 uv=vUv+vec2(cos(angle),sin(angle))*sqrt(f/(broad?4.:8.))*pixels/targetSize;
   if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
   vec3 delta=positionAt(uv)-p;float d2=dot(delta,delta);
   float bias=(broad?.10:.035)+max(0.,z-30.)*.001;
   float horizon=max(dot(n,delta)-bias,0.)*inversesqrt(max(d2,.0001));
   float amount=horizon*(1.-smoothstep(span*.25,span,sqrt(d2)));
   if(broad)shelter+=amount;else contact+=amount;
  }
  float fade=smoothstep(.8,1.8,z)*(1.-smoothstep(65.,180.,z));
  // The whole scene participates, but fog conceals occlusion naturally.
  fade*=exp(-fogDensity*fogDensity*z*z);
  gl_FragColor=vec4(clamp(contact/8.*2.1+shelter/4.,0.,1.)*fade,z,0.,1.);
 }
`;
const blurShader=`
 varying vec2 vUv;uniform sampler2D tAO;uniform vec2 texel;
 void main(){
  vec2 center=texture2D(tAO,vUv).rg;float total=0.,sum=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 q=texture2D(tAO,vUv+vec2(float(x),float(y))*texel*1.5).rg;
   float spatial=(x==0?2.:1.)*(y==0?2.:1.);
   float w=spatial*exp(-abs(q.g-center.g)/(.06+center.g*.006));
   sum+=q.r*w;total+=w;
  }
  gl_FragColor=vec4(sum/max(total,.0001),center.g,0.,1.);
 }
`;
export const softOcclusionGLSL=`
 uniform sampler2D tAO;uniform vec2 aoSize;uniform float aoStrength;
 vec3 applySoftOcclusion(vec3 color,vec2 uv,float z){
  if(aoStrength<=0.||z<=.8||z>=180.)return color;
  float occlusion=0.,total=0.;vec2 p=uv*aoSize-.5,base=floor(p),f=fract(p);
  // Bilateral upsampling keeps dark foliage from outlining the sky/walls.
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){
   vec2 s=texture2D(tAO,(base+vec2(float(x),float(y))+.5)/aoSize).rg;
   float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y);
   w*=exp(-abs(s.g-z)/(.06+z*.006));occlusion+=s.r*w;total+=w;
  }
  occlusion/=max(total,.0001);
  // Screen-space approximation: protect emissive lamps and cap attenuation.
  float highlight=1.-smoothstep(.8,2.,max(color.r,max(color.g,color.b)));
  return color*(1.-min(.24,occlusion*aoStrength)*highlight);
 }
`;

/** Depth-only contact AO: two half-resolution draws; blend in existing optics.
 * No normal/geometry pass, temporal history, readback or per-frame allocation. */
export class SoftOcclusionPass extends Pass{
 constructor(camera){
  super();this.needsSwap=false;this.camera=camera;this.depthTexture=null;this.strength=.55;
  const options={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false};
  this.raw=new THREE.WebGLRenderTarget(1,1,options);this.filtered=this.raw.clone();
  const material=(name,fragmentShader,uniforms)=>new THREE.ShaderMaterial({name,vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
  const view={tDepth:{value:null},inverseProjection:{value:new THREE.Matrix4()}};
  this.occlusion=material('SoftContactOcclusion',occlusionShader,{...view,sourceSize:{value:new THREE.Vector2()},targetSize:{value:new THREE.Vector2()},projectionScale:{value:1},radius:{value:1.6},worldRadius:{value:4.8},fogDensity:{value:0}});
  this.blur=material('SoftContactDenoise',blurShader,{tAO:{value:this.raw.texture},texel:{value:new THREE.Vector2()}});
  this.quad=new FullScreenQuad(this.occlusion);
 }
 setSize(width,height){
  const scale=Math.min(.5,960/width,540/height),w=Math.max(1,Math.ceil(width*scale)),h=Math.max(1,Math.ceil(height*scale));
  this.raw.setSize(w,h);this.filtered.setSize(w,h);
  this.occlusion.uniforms.sourceSize.value.set(width,height);this.occlusion.uniforms.targetSize.value.set(w,h);
  this.blur.uniforms.texel.value.set(1/w,1/h);
 }
 render(renderer,writeBuffer,readBuffer){
  this.depthTexture=readBuffer.depthTexture;
  this.occlusion.uniforms.tDepth.value=this.depthTexture;
  this.occlusion.uniforms.inverseProjection.value.copy(this.camera.projectionMatrixInverse);
  this.occlusion.uniforms.projectionScale.value=this.camera.projectionMatrix.elements[5]*.5;
  this.quad.material=this.occlusion;renderer.setRenderTarget(this.raw);this.quad.render(renderer);
  this.quad.material=this.blur;renderer.setRenderTarget(this.filtered);this.quad.render(renderer);
 }
 get state(){return {enabled:this.enabled,resolution:[this.raw.width,this.raw.height],samples:12,contactSamples:8,worldSamples:4,radius:1.6,worldRadius:4.8,strength:this.strength,maxAttenuation:.24,fade:[65,180],fogDensity:this.occlusion.uniforms.fogDensity.value,scope:'all depth-writing scenery',draws:this.enabled?2:0,geometryPasses:0,targets:2,bytes:this.raw.width*this.raw.height*16};}
 dispose(){this.raw.dispose();this.filtered.dispose();this.occlusion.dispose();this.blur.dispose();this.quad.dispose();}
}
