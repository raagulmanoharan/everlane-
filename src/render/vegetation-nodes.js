import {pressPlant} from './plant-clearance.js';
import {RoughLandscapeLight} from './diffuse-sky.js';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {Fn, vec2, vec3, vec4, uv, mat3, mat4, float, int, ivec2, attribute, referenceAttribute, texture, textureSize, modelWorldMatrix, normalLocal, normalView, normalViewGeometry, positionGeometry, positionViewDirection, screenCoordinate, batchColor, batchIndirectIndex, varyingProperty, varying, faceDirection, diffuseColor, normalize, dot, length, max, abs, sin, pow, fract, floor, mix, smoothstep} from 'three/tsl';
import {live,surfaceLayer,foliageReflectance,noise2} from './surface-nodes.js';

/** Isolate the two existing transform representations from all wind graphs.
 * Native instance attributes bind per object; batch textures publish per object.
 * BatchedMesh remains the parity path until the meshlet pilot passes. */
export const botanicalFrame=Fn((_inputs,builder)=>{
  if(builder.object.isBatchedMesh){
    const matrices=texture(builder.object._matricesTexture).onObjectUpdate(function(frame){this.value=frame.object._matricesTexture;});
    const size=int(textureSize(matrices).x),j=int(batchIndirectIndex).mul(4),x=j.mod(size),y=j.div(size);
    return mat4(matrices.load(ivec2(x,y)),matrices.load(ivec2(x.add(1),y)),matrices.load(ivec2(x.add(2),y)),matrices.load(ivec2(x.add(3),y)));
  }
  if(builder.object.isInstancedMesh)return referenceAttribute('instanceMatrix','mat4');
  // TSL forwards numeric matrix arguments to Matrix4's 16-component
  // constructor. mat4(1) leaves 15 undefined values; mat4() is identity.
  return mat4();
});
export const vegetationHash=Fn(([p])=>fract(fract(dot(p,vec2(.06711056,.00583715))).mul(52.9829189)));
export const autumnHue=Fn(([seed])=>{
  const hue=mix(vec3(.62,.33,.045),vec3(.42,.105,.018),seed);
  return hue.div(dot(hue,vec3(.2126,.7152,.0722)));
});

/** Root-anchored arc with an inverse-transpose normal, copied from the
 * validated grass wind model. Changing strength never changes time's phase. */
export function grassWind(root,frame,p,n,direction,seconds,strength){
  const dir=direction.div(max(length(direction),.001)),acrossDir=vec2(dir.y.negate(),dir.x);
  const along=dot(root.xz,dir),across=dot(root.xz,acrossDir);
  const phase=along.mul(.12).sub(seconds.mul(.65)).add(sin(across.mul(.043).sub(seconds.mul(.17))).mul(.28));
  const gust=sin(phase).mul(.30).add(sin(along.mul(.23).add(across.mul(.04)).sub(seconds.mul(.37)).add(1.7)).mul(.18)).add(.52);
  const bend=strength.clamp(0,.85).mul(gust),axes=[frame.element(0).xyz,frame.element(1).xyz,frame.element(2).xyz];
  const scale=max(vec3(length(axes[0]),length(axes[1]),length(axes[2])),vec3(.001)),axisX=axes[0].div(scale.x),axisZ=axes[2].div(scale.z);
  const wind=vec3(dir.x,0,dir.y),local=vec3(dot(axisX,wind).div(scale.x),0,dot(axisZ,wind).div(scale.z)).mul(scale.y);
  const angle=bend.mul(length(vec2(dot(axisX,wind),dot(axisZ,wind)))),h=p.y.clamp(),h2=h.mul(h),a2=angle.mul(angle);
  const offset=local.mul(bend).mul(h2).mul(float(.5).sub(a2.mul(h2).div(24))).toVar();
  offset.y.assign(a2.mul(h).mul(h2).div(-6).add(a2.mul(a2).mul(h).mul(h2).mul(h2).div(120)));
  const derivative=local.mul(bend).mul(h).mul(float(1).sub(a2.mul(h2).div(6))).toVar();
  derivative.y.assign(float(1).sub(a2.mul(h2).div(2)).add(a2.mul(a2).mul(h2).mul(h2).div(24)));
  const flutter=sin(along.mul(.79).add(across.mul(.61)).sub(seconds.mul(1.7))).mul(strength).mul(.018);
  const side=vec3(acrossDir.x,0,acrossDir.y),localSide=vec3(dot(axisX,side).div(scale.x),0,dot(axisZ,side).div(scale.z)).mul(scale.y);
  offset.addAssign(localSide.mul(flutter).mul(h).mul(h2));derivative.addAssign(localSide.mul(flutter).mul(3).mul(h2));
  const vertical=max(.5,derivative.y),normalFrame=mat3(vec3(1,derivative.x.negate().div(vertical),0),vec3(0,float(1).div(vertical),0),vec3(0,derivative.z.negate().div(vertical),1));
  return {offset,normal:normalize(normalFrame.mul(n)),normalFrame};
}
export function transformedNormal(matrix,n){
  const frame=mat3(matrix),squares=vec3(dot(frame.element(0),frame.element(0)),dot(frame.element(1),frame.element(1)),dot(frame.element(2),frame.element(2)));
  return normalize(frame.mul(n.div(max(squares,vec3(.000001)))));
}

/** The tree displacement is deliberately position-only. Meshlet bound fitting
 * must never read canopy, reveal or snow attributes, which disable culling. */
export function botanicalTreeWind(local,frame,leaves,time,wind,p=local.toVar()){
  const root=frame.element(3).xyz;
      const phase=root.x.mul(.037).add(root.z.mul(.029)),gust=sin(time.mul(.43).sub(root.x.mul(.012)).sub(root.z.mul(.018))).mul(.36).add(.64);
      const flex=local.y.div(10).clamp().pow(2.1),wave=sin(time.mul(.92).add(phase)).mul(.65).add(sin(time.mul(1.63).add(local.y.mul(.77)).add(phase)).mul(.20)).add(.45);
      const windAxis=normalize(vec3(.92,0,.39)),across=vec3(windAxis.z,0,windAxis.x.negate()),x=frame.element(0).xyz,z=frame.element(2).xyz;
      const localWind=vec2(dot(windAxis,x).div(dot(x,x)),dot(windAxis,z).div(dot(z,z))),localAcross=vec2(dot(across,x).div(dot(x,x)),dot(across,z).div(dot(z,z)));
      const bend=flex.mul(wind).mul(gust).mul(.62);
      p.xz.addAssign(localWind.mul(wave).mul(bend).add(localAcross.mul(sin(time.mul(.71).add(phase.mul(.83)))).mul(bend).mul(.30)));
      if(leaves){const flutter=sin(time.mul(2.4).add(local.x.mul(2.1)).add(local.z.mul(1.3)).add(phase)).mul(sin(time.mul(1.6).add(local.y.mul(2.4))));p.xz.addAssign(localWind.mul(flutter).mul(wind).mul(flex).mul(.024));p.y.addAssign(flutter.mul(wind).mul(flex).mul(.008));}
  return p;
}

class BotanicalLightingModel extends RoughLandscapeLight{
  constructor(model){super();this.model=model;}
  direct(input,builder){
    super.direct(input,builder);
    // Thin-sheet scattering for the sun only. Use the shadowed irradiance
    // already provided by the physical lighting model. The broad lobe is
    // strongest when looking through a backlit blade towards the source.
    const m=this.model;
    if(!m?.leafExposure||!input.lightNode.light?.isDirectionalLight)return;
    const {lightDirection,lightColor,reflectedLight}=input;
    const back=dot(normalView,lightDirection).negate().add(.23).mul(.81).clamp();
    const alignment=dot(positionViewDirection,lightDirection).negate().clamp();
    const phase=alignment.mul(alignment).mul(.72).add(.28);
    const transmission=back.mul(phase).mul(m.leafExposure).mul(float(1).sub(m.snow))
      .mul(mix(.135,.060,m.needle??0));
    const filtered=diffuseColor.rgb.mul(vec3(1.08,1.12,.63)).mul(transmission);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(filtered));
  }
  indirect(builder){
    super.indirect(builder);const {reflectedLight,irradiance,iblIrradiance}=builder.context,m=this.model;if(!m)return;
    if(m.baseOcclusion)reflectedLight.indirectDiffuse.mulAssign(m.baseOcclusion);
    // Rough wet bark beneath a canopy reflects little of the open sky.
    // The environment lobe is independent of the sampled bark albedo.
    if(m.woodSky)reflectedLight.indirectSpecular.mulAssign(m.woodSky);
    if(m.canopy){
      reflectedLight.indirectDiffuse.mulAssign(mix(.34,1.62,pow(m.canopy,1.26)));reflectedLight.indirectSpecular.mulAssign(mix(.45,1,m.canopy));
      const through=float(1).sub(abs(dot(normalView,positionViewDirection))).mul(m.canopy);
      reflectedLight.indirectDiffuse.addAssign(irradiance.add(iblIrradiance).mul(diffuseColor.rgb).mul(vec3(.92,1,.52)).mul(through).mul(mix(.075,.027,m.needle)).mul(float(1).sub(m.snow)));
    }
  }
}
export class BotanicalMaterial extends MeshStandardNodeMaterial{
  setupEnvironment(){return null;}
  setupLightingModel(){return new BotanicalLightingModel(this.botanicalLighting);}
  copy(source){super.copy(source);this.botanicalLighting=source.botanicalLighting;return this;}
}

export function configureBotanicalMaterial(material,u,{leaves,high,evergreen=false,plant=false,plantHeight=1,species='',meshlet=false}){
  if(meshlet&&plant)throw Error('Meshlet understory is not qualified');
  const local=positionGeometry,time=live(u.vegTime),wind=live(u.vegWind),anchor=live(u.vegAnchor,'vec3');
  const root=modelWorldMatrix.element(3).xyz;
  const distance=meshlet?varying(length(root.xz.sub(anchor.xz))):varyingProperty('float');
  const seed=meshlet?varying(fract(sin(dot(root.xz,vec2(12.9898,78.233))).mul(43758.5453))):varyingProperty('float');
  // Use uniform species responses so swapping from broadleaf to evergreen
  // does not synchronously link a new program on a driving frame.
  const needle=live({value:evergreen?1:0}),aspen=live({value:species==='aspen'?.70:0});
  const paired=!plant&&!meshlet&&high===false;
  const successor=paired?varyingProperty('float'):null;
  const born=meshlet?attribute('botanicalBorn','float'):varyingProperty('float');
  const snowNormal=meshlet?varying(transformedNormal(modelWorldMatrix,attribute(leaves?'snowNormal':'normal','vec3'))):varyingProperty('vec3');
  const worldNormal=meshlet?varying(transformedNormal(modelWorldMatrix,attribute('normal','vec3'))):varyingProperty('vec3');
  material.positionNode=Fn((_inputs,builder)=>{
    // r187 fits deformation in a compute stage without an object/model matrix.
    // Give that fitter a conservative sphere envelope, not render-only world
    // references. Its tetrahedral normal probes turn this into a finite margin.
    // At strength <=1 and the adapter's minimum axis scale .4, local displacement
    // is bounded by (.62*(1.3+.3)+.024)/.4+.008 = 2.548, below this 2.6 margin.
    // Rendering still evaluates the complete root-phased wind below.
    if(meshlet&&builder.shaderStage==='compute')return local.add(normalLocal.mul(2.6));
    if(meshlet)return botanicalTreeWind(local,modelWorldMatrix,leaves,time,wind);
    const instance=botanicalFrame(),frame=modelWorldMatrix.mul(instance),root=frame.element(3).xyz,p=local.toVar();
    const originalNormal=attribute('normal','vec3'),rawSnow=leaves&&!plant?attribute('snowNormal','vec3'):originalNormal;
    let bentNormal=originalNormal;
    if(plant){
      const bent=grassWind(root,frame,local.div(plantHeight),originalNormal,vec2(.92,.39),time,wind.mul(.55));bentNormal=bent.normal;
      p.addAssign(bent.offset.mul(plantHeight));
      pressPlant(p,frame,root,u);
    }else{
      botanicalTreeWind(local,frame,leaves,time,wind,p);
      if(!leaves){
        // Sink the bottom of the bole into sloping ground. Work in the
        // ten-metre tree frame so lean, wind, branch joints and crown LODs
        // stay attached. The extra spread is limited to the first 11 cm.
        const rootWeight=float(1).sub(smoothstep(.01,.88,local.y));
        const r=length(local.xz);
        const flute=sin(local.x.mul(16).add(local.z.mul(23)).add(root.z.mul(.11)));
        const foot=rootWeight.mul(float(1).sub(smoothstep(.49,.82,r)));
        p.xz.addAssign(local.xz.mul(foot.mul(flute.mul(.12).add(.36)).mul(high?.23:.12).div(max(.22,r))));
        p.y.subAssign(foot.mul(r.mul(.72).add(.06)));
      }
    }
    normalLocal.assign(transformedNormal(instance,bentNormal));worldNormal.assign(transformedNormal(frame,bentNormal));snowNormal.assign(transformedNormal(frame,rawSnow));
    distance.assign(length(root.xz.sub(anchor.xz)));seed.assign(fract(sin(dot(root.xz,vec2(12.9898,78.233))).mul(43758.5453)));
    if(!plant&&builder.object.isBatchedMesh&&builder.object._colorsTexture){born.assign(batchColor.r);if(paired)successor.assign(batchColor.g);batchColor.assign(vec4(1));}else born.assign(-1000000);
    return instance.mul(vec4(p,1)).xyz;
  })();
  if(leaves)material.normalNode=normalViewGeometry;
  const lod=live(u.vegLodRange,'vec2'),range=live(u.vegFadeRange,'vec2'),nearWeight=float(1).sub(smoothstep(plant?22:lod.x,plant?38:lod.y,distance)),pixel=vegetationHash(screenCoordinate.xy);
  let mask=high===null?float(1).greaterThan(0):high?pixel.lessThan(nearWeight):pixel.greaterThanEqual(nearWeight);
  // Both tiers of the same plant use complementary tests on the exact
  // same screen-door value. Keep tier selection out of the pipeline key.
  if(plant&&high!==null)mask=live({value:high?1:0}).greaterThan(.5).equal(pixel.lessThan(nearWeight));
  if(!plant){
    const clock=live(u.vegRevealTime),test=vegetationHash(screenCoordinate.xy.add(vec2(11.7,53.3)));
    if(paired)mask=mask.or(test.greaterThanEqual(clock.sub(successor).div(.65).clamp()));
    mask=mask.and(test.lessThan(clock.sub(born).div(.65).clamp()));
  }
  mask=mask.and(vegetationHash(screenCoordinate.yx.add(vec2(33,17))).lessThan(float(1).sub(smoothstep(plant?95:range.x,plant?140:range.y,distance))));
  if(leaves)mask=mask.and(vegetationHash(floor(local.xz.mul(3)).add(floor(local.y.mul(5)).mul(vec2(13,7))).add(seed.mul(73))).lessThanEqual(max(needle,live(u.vegRetention))));
  material.maskNode=mask;
  // r187 copies maskNode into its alpha-tested shadow/occlusion materials.
  // Ordinary WebGPU shadow overrides still require the explicit shadow mask.
  material.maskShadowNode=meshlet?null:mask;
  const canopy=leaves&&!plant?attribute('canopy','float'):null,wet=live(u.vegWetness),snow=live(u.vegSnow),autumn=live(u.vegAutumn);
  const wood=!plant&&!leaves;
  const opening=wood?smoothstep(.10,6.2,local.y):null;
  let snowCover=snow.mul(leaves?smoothstep(.12,.70,normalize(leaves&&!plant?snowNormal:worldNormal).y.mul(faceDirection)):smoothstep(.18,.82,normalize(worldNormal).y));
  if(canopy)snowCover=snowCover.mul(mix(.18,1,canopy));
  snowCover=snowCover.mul(sin(local.x.mul(7.1).add(sin(local.z.mul(5.3)))).mul(sin(local.y.mul(9.2))).mul(.15).add(.85)).mul(leaves?(mix(.62,.96,needle)):.80);
  surfaceLayer(material,'botanical-weather',50,s=>{
    let color=s.color;
    // Aspen is a tint, not a shader variant. Reuse the broadleaf program
    // for new shrubs and trees as districts become visible.
    if(leaves)color=mix(color,dot(color,vec3(.2126,.7152,.0722)).mul(vec3(.74,1.06,.56)),aspen);
    if(leaves)color=foliageReflectance(color);
    else if(!plant){
      // Retain the photographed furrows. Damp moss hugs the shaded side
      // of the root flare and breaks up at a different height on each tree.
      const pores=dot(color,vec3(.26,.61,.13));
      const side=sin(local.x.mul(14).add(local.z.mul(9)).add(seed.mul(28)));
      const moss=smoothstep(.24,.72,side.mul(.39).add(pores.mul(1.9)).add(seed.mul(.35)))
        .mul(float(1).sub(smoothstep(.03,seed.mul(1.6).add(.52),local.y.add(pores.mul(1.1)))));
      // Broad vertical plates survive the fine bark scan's mip transition.
      // Use the mesh UV so scars bend and twist with the actual trunk.
      const plates=noise2(vec2(uv().x.mul(29),local.y.mul(8.4)).add(pores.mul(1.7)).add(seed.mul(36)));
      const detail=float(1).sub(smoothstep(36,85,distance));
      const fissure=mix(.53,smoothstep(.28,.60,plates),detail);
      const lichen=smoothstep(.65,.93,plates.mul(.77).add(pores.mul(1.85))).mul(detail);
      const umber=mix(vec3(.79,.57,.39),vec3(.52,.50,.43),seed);
      color=color.mul(mix(umber,vec3(.41,.53,.19),moss))
        .mul(mix(.91,1.09,opening)).mul(mix(.60,1.41,fissure));
      color=mix(color,vec3(.174,.186,.139).mul(pores.add(.45)),lichen.mul(.46));
    }
    color=color.mul(float(1).sub(wet.mul(leaves?.18:.20).mul(float(1).sub(snow))));
    if(leaves){
      // Cool dead shade underneath, yellow-green edges on exposed sprays.
      // Seed lives in the vertex stream, independent of the screen or wind.
      const hue=mix(vec3(.78,.94,.87),vec3(1.36,1.05,.71),seed);
      const light=plant?smoothstep(.04,.85,local.y.div(plantHeight)):canopy;
      // Wet streets and sheltered verges share fewer ochre tips than
      // the exposed dry grass. Preserve dry straw and the snow blend.
      if(plant)color=color.mul(mix(vec3(.59,.63,.40),vec3(1.02,.76,.47),seed))
        .mul(mix(vec3(1),vec3(.73,.93,.96),wet));
      const cluster=sin(local.x.mul(1.78).add(seed.mul(13))).mul(sin(local.z.mul(2.31).add(local.y.mul(1.6))));
      color=color.mul(hue).mul(mix(vec3(.56,.65,.68),vec3(1.29,1.24,.81),light))
        .mul(cluster.mul(.12).add(.98));
      if(!plant)color=color.mul(mix(vec3(.77,.83,.91),vec3(1.05,1.03,.98),light));
      // Dried clusters follow a limb in local space, including in the wind.
      {
        const dry=smoothstep(.36,.92,cluster.add(seed.mul(.36))).mul(light).mul(.65);
        color=mix(color,dot(color,vec3(.2126,.7152,.0722)).mul(vec3(1.44,.84,.38)),dry.mul(float(1).sub(needle)));
      }
    }
    if(leaves){
      const summer=color.mul(live(u.vegSeason,'color'));
      const seasonal=mix(summer,dot(summer,vec3(.2126,.7152,.0722)).mul(autumnHue(seed)),autumn);
      color=mix(seasonal,color,needle);
    }
    return {color:mix(color,vec3(.83,.87,.87),snowCover),roughness:wood?max(.84,s.roughness):mix(s.roughness,max(leaves?.66:.48,s.roughness.mul(.86)),wet.mul(float(1).sub(snow)))};
  });
  material.botanicalLighting={canopy,snow:snowCover,evergreen,needle,
    leafExposure:leaves?(plant?smoothstep(.08,.74,local.y.div(plantHeight)):canopy):null,
    woodSky:wood?mix(mix(.14,.48,opening),1,snowCover):null,
    baseOcclusion:wood?mix(.58,1,smoothstep(.04,2.2,local.y)):plant?mix(.36,1,smoothstep(.03,.65,local.y.div(plantHeight))):null};
  material.userData.surfaceFamily=plant?'understory':'ez-tree';
  return material;
}
