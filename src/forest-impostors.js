import * as THREE from 'three';
import {botanicalAppearance} from './botanical-plan.js';
import {GROVES,buildNaturalGrove} from './tree-groves.js';
import {FOREST_ATLAS,forestAtlasEntry} from './forest-atlas.js';

export const FOREST_LIMITS=Object.freeze({capacity:65536,radius:10,fadeStart:560,fadeEnd:650,handoffSeconds:.65});
/** A bounded reserve of four-view EZ Tree renders, sharing real tree identities. */
export function createForestImpostors(world){
 const {scene,vegetation}=world,readyIds=new Map(),buffers=[];let active=0,job=null,wanted=null,current='',rebuilds=0,maxSliceMs=0,disposed=false,retiring=null,handoffStart=0;
 const uniforms={...THREE.UniformsLib.fog,vegRetention:{value:1},...vegetation.uniforms,atlas:{value:null},forestTraits:{value:null},forestBlend:{value:1}};
 const material=new THREE.ShaderMaterial({uniforms,fog:true,defines:{PERSISTENT_SCENERY:1,SURFACE_FOG_CARD:1},side:THREE.DoubleSide,vertexShader:`
  #include <common>
  #include <fog_pars_vertex>
  attribute vec3 treeRoot;attribute vec4 treeShape;attribute float treeReady;attribute vec2 treeBorn;attribute float treeTint;attribute float treeTier;attribute float treeTransition;
  uniform vec3 vegAnchor;uniform float vegTime,vegWind;
  varying vec2 vTreeUv,vTreeBorn;varying float vTreeAngle,vTreeBase,vReady,vDistance,vTint,vTier,vForestTransition;
  void main(){
   // Retained cards are drawn only by the replacement buffer during handoff.
   if(treeTransition<-.5&&treeTransition> -1.5){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec2 facing=normalize(cameraPosition.xz-treeRoot.xz+vec2(.0001));vec3 right=vec3(facing.y,0.,-facing.x);
   float angle=atan(facing.x,facing.y)-treeShape.w;
   float stretch=length(vec2(cos(angle)*treeShape.y,sin(angle)/treeShape.y));
   float scale=treeShape.x/10.;vec3 p=treeRoot+right*position.x*12.*scale*stretch;
   p.y+=(position.y*12.+5.)*scale;
   float flex=pow(max(0.,position.y+.5),2.);p.xz+=vec2(.92,.39)*sin(vegTime*.92+treeRoot.x*.037+treeRoot.z*.029)*flex*vegWind*.4;
   vTreeUv=uv;vTreeBorn=treeBorn;vTreeAngle=mod((atan(facing.x,facing.y)-treeShape.w)/6.2831853*4.+8.,4.);vTreeBase=treeShape.z;vReady=treeReady;vTint=treeTint;vDistance=distance(treeRoot.xz,vegAnchor.xz);vTier=treeTier;vForestTransition=treeTransition;
   vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
   #include <fog_vertex>
  }`,fragmentShader:`
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D atlas,forestTraits;uniform vec2 vegLodRange,vegFadeRange;uniform float vegDaylight,vegWetness,vegSnow,vegAutumn,vegRetention,vegRevealTime,forestBlend;
  varying vec2 vTreeUv,vTreeBorn;varying float vTreeAngle,vTreeBase,vReady,vDistance,vTint,vTier,vForestTransition;
  float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec2 treeUv(float view){float base=floor(vTreeBase+.5),row=floor(base/2.),variant=mod(base,2.);vec2 tile=vec2(variant*4.+mod(view,4.),11.-row);return (tile+clamp(vTreeUv,.006,.994))/vec2(8.,12.);}
  void main(){
   if(forestBlend<1.){
    float transitionPixel=grain(gl_FragCoord.xy+vec2(79.,23.));
    if((vForestTransition>.5&&transitionPixel>=forestBlend)||(vForestTransition< -1.5&&transitionPixel<forestBlend))discard;
   }
   float nearWeight=1.-smoothstep(vegLodRange.x,vegLodRange.y,vDistance);
   float pixel=grain(gl_FragCoord.xy),rangePixel=grain(gl_FragCoord.yx+vec2(33.,17.));
   bool full=mod(vReady,2.)>.5,medium=vReady>1.5;
   float fullReveal=clamp((vegRevealTime-vTreeBorn.x)/.65,0.,1.),farReveal=clamp((vegRevealTime-vTreeBorn.y)/.65,0.,1.);
   float revealPixel=fullReveal>=1.&&farReveal>=1.?0.:grain(gl_FragCoord.xy+vec2(11.7,53.3));
   bool geometryVisible=((full&&pixel<nearWeight&&revealPixel<fullReveal)||(medium&&pixel>=nearWeight&&revealPixel<farReveal))&&rangePixel<1.-smoothstep(vegFadeRange.x,vegFadeRange.y,vDistance);
   float band=smoothstep(560.,650.,vDistance);
   float coverage=vTier>.5?band*(1.-smoothstep(1550.,1750.,vDistance)):1.-band;
   if((vTier<.5&&geometryVisible)||grain(gl_FragCoord.xy+19.)>=coverage)discard;
   vec2 uvA=treeUv(floor(vTreeAngle)),uvB=treeUv(floor(vTreeAngle)+1.);
   vec4 a=texture2D(atlas,uvA),b=texture2D(atlas,uvB);
   // Alpha-weighted view interpolation preserves the actual colour of leaves
   // at the silhouette. Mixing transparent black into RGB made edge sprays
   // darken/shrink at every 90-degree view handoff.
   float blend=fract(vTreeAngle),alpha=mix(a.a,b.a,blend);if(alpha<.34)discard;
   vec4 traitA=texture2D(forestTraits,uvA),traitB=texture2D(forestTraits,uvB);
   vec4 texel=vec4(mix(a.rgb*a.a,b.rgb*b.a,blend)/max(alpha,.001),alpha);
   vec3 traits=mix(traitA.rgb*a.a,traitB.rgb*b.a,blend)/max(alpha,.001);
   bool evergreen=vTreeBase>17.5;
   if(!evergreen&&traits.g>.5&&grain(floor(vTreeUv*vec2(31.,43.))+vTint*71.)>vegRetention)discard;
   vec3 color=texel.rgb;float luma=dot(color,vec3(.2126,.7152,.0722));
   if(!evergreen)color=mix(color,luma*vec3(1.35,.7,.22),vegAutumn*.85*traits.g);
   color*=1.-vegWetness*mix(.16,.26,traits.g)*(1.-vegSnow);
   // Traits are rendered from the very same leaf planes and crown exposure as
   // the native mesh. Trunks and sheltered/underside leaves stay dark.
   float snow=vegSnow*traits.r;color=mix(color,vec3(.96,1.,1.04)*traits.b,snow);
   color*=vTint*(.035+.965*vegDaylight);gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <fog_fragment>
  }`});
 function buffer(){
  const g=new THREE.InstancedBufferGeometry(),plane=new THREE.PlaneGeometry();g.index=plane.index.clone();for(const key of ['position','uv'])g.setAttribute(key,plane.attributes[key].clone());plane.dispose();
  for(const [name,size]of [['treeRoot',3],['treeShape',4],['treeReady',1],['treeBorn',2],['treeTint',1],['treeTier',1],['treeTransition',1]])g.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(FOREST_LIMITS.capacity*size),size).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount=0;const mesh=new THREE.Mesh(g,material);mesh.name='Instanced four-view forest';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);return {mesh,geometry:g,ids:new Map(),count:0};
 }
 buffers.push(buffer(),buffer());
 const loader=new THREE.TextureLoader();
 const ready=Promise.all([loader.loadAsync('/assets/forest-impostors.png'),loader.loadAsync('/assets/forest-impostor-traits.png')]).then(([color,traits])=>{color.colorSpace=THREE.SRGBColorSpace;traits.colorSpace=THREE.NoColorSpace;color.anisotropy=traits.anisotropy=4;uniforms.atlas.value=color;uniforms.forestTraits.value=traits;});
 function setReady(id,flags,fullBorn=-1000000,farBorn=-1000000){
  if(flags){const previous=readyIds.get(id);if(!previous||previous.flags!==flags||previous.fullBorn!==fullBorn||previous.farBorn!==farBorn)readyIds.set(id,{flags,fullBorn,farBorn});}
  else readyIds.delete(id);
  for(const b of buffers){const i=b.ids.get(id);if(i===undefined)continue;
   const a=b.geometry.attributes.treeReady,born=b.geometry.attributes.treeBorn;
   if(a.getX(i)!==flags){a.setX(i,flags);a.addUpdateRange(i,1);a.needsUpdate=true;}
   if(born.getX(i)!==Math.fround(fullBorn)||born.getY(i)!==Math.fround(farBorn)){born.setXY(i,fullBorn,farBorn);born.addUpdateRange(i*2,2);born.needsUpdate=true;}
  }
 }
 function* build(cx,cz,key){
  const b=buffers[1-active],previous=buffers[active];b.ids.clear();b.count=0;const a=b.geometry.attributes;let additions=0;
  const add=(t,tier)=>{const i=b.count;if(i>=FOREST_LIMITS.capacity)throw new Error('Forest impostor capacity exceeded');const p=botanicalAppearance(t,world.seed),ready=readyIds.get(t.id),isNew=!previous.ids.has(t.id);a.treeRoot.setXYZ(i,t.wx,t.y,t.wz);a.treeShape.setXYZW(i,p.height,p.width,forestAtlasEntry(p.preset,p.seed),t.rotation);a.treeTint.setX(i,p.tint);a.treeReady.setX(i,ready?.flags||0);a.treeBorn.setXY(i,ready?.fullBorn??-1000000,ready?.farBorn??-1000000);a.treeTier.setX(i,tier);a.treeTransition.setX(i,isNew?1:0);if(isNew)additions++;b.ids.set(t.id,i);b.count++;};
  for(let dz=-FOREST_LIMITS.radius;dz<=FOREST_LIMITS.radius;dz++)for(let dx=-FOREST_LIMITS.radius;dx<=FOREST_LIMITS.radius;dx++){
   const trees=yield* world.buildTreePlacements(cx+dx,cz+dz,false);
   for(const t of trees)add(t,0);
   yield;
  }
  // Distant stands use the same clustered layout, with coarser trees. Validate
  // complete groves before clipping the reserve, so loading cannot reseed them.
  const centerX=cx*64,centerZ=cz*64,{step,radius}=GROVES.far;
  for(let gz=Math.floor((centerZ-1850-radius)/step);gz<=Math.ceil((centerZ+1850+radius)/step);gz++)for(let gx=Math.floor((centerX-1850-radius)/step);gx<=Math.ceil((centerX+1850+radius)/step);gx++){
   yield;
   const distance=Math.hypot((gx+.5)*step-centerX,(gz+.5)*step-centerZ);
   if(distance<450-radius-step*.07||distance>1850+radius+step*.07)continue;
   const grove=yield* buildNaturalGrove(world,gx,gz,'far');
   for(const t of grove){const d=Math.hypot(t.wx-centerX,t.wz-centerZ);if(d>=450&&d<=1850)add(t,1);}
  }
  // Transition values: -1 hides an old retained card, -2 fades an old
  // departing card, 0 keeps a new retained card, and 1 reveals a new card.
  // Prepare the old mask without modifying its live GPU attribute, so a stale
  // or cancelled build cannot change the visible forest.
  const previousMask=new Float32Array(previous.count);let scanned=0,removals=0;
  for(const [id,index]of previous.ids){const retained=b.ids.has(id);previousMask[index]=retained?-1:-2;if(!retained)removals++;if(++scanned%256===0)yield;}
  return {b,key,previousMask,changed:!!(additions||removals)};
 }
 function update(position,immediate=false){
  if(disposed)return;const cx=Math.round(position.x/128)*2,cz=Math.round(position.z/128)*2,key=cx+':'+cz;
  if(key!==current){current=key;wanted={cx,cz,key};}
  const start=performance.now(),deadline=immediate?Infinity:start+.75;
  if(retiring){
   const progress=(start-handoffStart)/(FOREST_LIMITS.handoffSeconds*1000);
   if(immediate||progress>=1){retiring.mesh.visible=false;retiring=null;uniforms.forestBlend.value=1;}
   else{uniforms.forestBlend.value=Math.max(0,progress);return;}
  }
  do{if(!job){if(!wanted)break;job=build(wanted.cx,wanted.cz,wanted.key);wanted=null;}
   const result=job.next();if(result.done){job=null;const {b,key,previousMask,changed}=result.value;if(key===current){
    if(wanted?.key===key)wanted=null;
    for(const a of Object.values(b.geometry.attributes))if(a.isInstancedBufferAttribute){a.clearUpdateRanges();a.needsUpdate=true;}
    b.geometry.instanceCount=b.count;
    const old=buffers[active];active=1-active;b.mesh.visible=true;
    if(!immediate&&old.mesh.visible&&old.count&&changed){
     const transition=old.geometry.attributes.treeTransition;transition.array.set(previousMask);transition.clearUpdateRanges();transition.addUpdateRange(0,old.count);transition.needsUpdate=true;
     retiring=old;handoffStart=performance.now();uniforms.forestBlend.value=0;
    }else{old.mesh.visible=false;uniforms.forestBlend.value=1;}
    rebuilds++;
   }}
   if(retiring)break;
  }while(performance.now()<deadline);
  if(!immediate)maxSliceMs=Math.max(maxSliceMs,performance.now()-start);
 }
 return {ready,update,setReady,get state(){return {instances:buffers[active].count,capacity:FOREST_LIMITS.capacity,drawCalls:retiring?2:1,views:FOREST_ATLAS.views,variants:24,atlasSize:[FOREST_ATLAS.columns*FOREST_ATLAS.tileSize,FOREST_ATLAS.rows*FOREST_ATLAS.tileSize],textureSamples:4,rebuilds,pending:!!job||!!wanted,handoff:!!retiring,maxSliceMs,ready3D:readyIds.size};},dispose(){disposed=true;for(const b of buffers){scene.remove(b.mesh);b.geometry.dispose();}uniforms.atlas.value?.dispose();uniforms.forestTraits.value?.dispose();material.dispose();readyIds.clear();}};
}
