import {pressPlant} from './plant-clearance.js';
import {sourceReference as materialReference} from './material-inputs.js';
import {Fn,vec2,vec3,vec4,float,attribute,modelWorldMatrix,normalLocal,normalViewGeometry,positionGeometry,uv,instanceColor,varyingProperty,faceDirection,texture,fract,sin,dot,length,mix,smoothstep,abs,max,min,select,normalize} from 'three/tsl';
import {botanicalFrame,grassWind,transformedNormal} from './vegetation-nodes.js';
import {geometryAttribute} from './terrain-sampling.js';
import {live,surfaceLayer,foliageReflectance} from './surface-nodes.js';
import {GROUND_DETAIL,tuftProfile} from '../groundcover-profile.js';

export function configureGrassNodes(world,material,{detail=false,detailVariant=0,fade=[78,132]}={}){
  const u=material.userData.grassUniforms,weather=world.surfaceUniforms;
  const baseNear=material.userData.grassBaseNear||={value:.75};
  const height=varyingProperty('float'),up=varyingProperty('float'),distance=varyingProperty('float'),bladeUv=varyingProperty('vec2'),ecology=varyingProperty('vec3'),mapUv=varyingProperty('vec2');
  const spray=detail?null:varyingProperty('float');
  const snow=live(weather.surfaceSnow),wet=live(weather.surfaceWetness),autumn=live(weather.surfaceAutumn),summer=live(weather.surfaceSummer);
  const viewer=live(world.grassViewer,'vec3'),cemetery=live(world.grassCemetery,'vec3'),compression=detail?live({value:detailVariant===1?.20:detailVariant===2?.40:.30}):.30;
  material.positionNode=Fn((_inputs,builder)=>{
    const instance=botanicalFrame(),frame=modelWorldMatrix.mul(instance),root=frame.element(3).xyz,p=positionGeometry.toVar();
    const ribbonId=geometryAttribute('grassRibbonId','float',float(0)),offset=geometryAttribute('grassRibbonOffset','vec2',vec2(0));
    if(!detail){
      const ribbonHash=fract(vec3(root.xz,ribbonId.add(1)).mul(.1031)).toVar();ribbonHash.addAssign(dot(ribbonHash,ribbonHash.yzx.add(33.33)));
      const variation=fract(ribbonHash.xx.add(ribbonHash.yz).mul(ribbonHash.zy));
      // A cool, matted spray can share a root with a taller dry head.
      // Reuse the stable ribbon hash, independent of camera and draw order.
      spray.assign(variation.y);
      // The top quarter of the EZ atlas is empty. Trim 18% of the
      // projected area and keep a gutter for filtered mip levels.
      p.y.mulAssign(.82);
      mapUv.assign(vec2(select(variation.x.greaterThan(.5),float(1).sub(uv().x),uv().x),uv().y.mul(.82).add(.18)));
      const aspect=select(cemetery.z.greaterThan(0),float(1).sub(smoothstep(cemetery.z.sub(28),cemetery.z,length(root.xz.sub(cemetery.xy)))),0);
      p.xz.subAssign(offset.mul(aspect.mul(.22).add(mix(.04,.32,variation.x))));
      p.y.mulAssign(aspect.mul(.18).add(1).mul(mix(.53,1.03,variation.y)));
      // Keep the foot planted. Angle the tips of neighbouring sprays
      // differently without stretching the clump past its original width.
      p.xz.addAssign(offset.yx.mul(vec2(-1,1)).mul(variation.y.sub(.5)).mul(.42).mul(positionGeometry.y.clamp()));
    }
    const bent=grassWind(root,frame,p,attribute('normal','vec3'),live(u.windDirection,'vec2'),live(u.time),live(u.windStrength));
    p.addAssign(bent.offset);normalLocal.assign(transformedNormal(instance,bent.normal));
    height.assign(positionGeometry.y.mul(detail?1:.82).clamp());bladeUv.assign(uv());distance.assign(length(root.xz.sub(viewer.xz)));
    const surfaceNormal=detail?normalize(bent.normalFrame.mul(attribute('grassSnowNormal','vec3'))):bent.normal;
    up.assign(transformedNormal(frame,surfaceNormal).y);
    if(detail)mapUv.assign(uv());
    if(detail)p.y.mulAssign(float(1).sub(smoothstep(GROUND_DETAIL.full,GROUND_DETAIL.end,distance)));
    else p.y.mulAssign(mix(live(baseNear),1,smoothstep(GROUND_DETAIL.full,GROUND_DETAIL.end,distance)).mul(float(1).sub(smoothstep(fade[0],fade[1],distance))));
    if(!detail){
      const lod=tuftProfile(world);
      const thin=smoothstep(lod.start,lod.end,distance);
      // Beyond the mesh-blade ring, broaden the surviving photographs
      // as the others collapse to their roots. Wind must collapse too.
      const companion=ribbonId.greaterThanEqual(lod.indices/6);
      p.xz.addAssign(offset.mul(thin.mul(lod.indices===12?.55:.31)));
      p.mulAssign(select(companion,float(1).sub(thin),1));
    }
    p.y.mulAssign(float(1).sub(snow.mul(compression)));
    pressPlant(p,frame,root,world.vegetation?.uniforms);
    if(builder.object.instanceColor){ecology.assign(instanceColor);instanceColor.assign(vec3(1));}else ecology.assign(vec3(0));
    return instance.mul(vec4(p,1)).xyz;
  })();
  material.normalNode=normalViewGeometry;material.maskNode=distance.lessThanEqual(detail?GROUND_DETAIL.end:fade[1]);material.maskShadowNode=material.maskNode;
  // Map may arrive after configureGrassCover; defer its node creation until
  // build so the native glTF texture and alpha mask remain the authoritative asset.
  const texel=Fn((_inputs,builder)=>builder.material.map?texture(builder.material.map,mapUv):vec4(1))();
  surfaceLayer(material,'groundcover',50,()=>{
    let grass=mix(vec3(.18,.26,.095),vec3(.76,.95,.42),height),straw=mix(vec3(.24,.20,.10),vec3(.94,.73,.33),height),heath=mix(vec3(.19,.24,.13),vec3(.50,.64,.29),height);
    grass=mix(grass,straw,ecology.r.mul(.72));grass=mix(grass,heath,ecology.g.mul(.58));grass=mix(grass,grass.mul(vec3(.84,.98,.84)),ecology.b.mul(.40));
    // The photographic undergrowth already carries self-shadow.
    const pigment=detail?texel.rgb:texel.rgb.mul(.78).add(vec3(.14,.16,.12));
    let color=materialReference('color','color').mul(pigment).mul(grass).mul(detail?.39:.88).mul(float(1).sub(wet.mul(.23).mul(float(1).sub(snow))));
    // Root shadow and directional wet tips retain colour variation even
    // when the close ribbons hand over to the photographic stands.
    const lift=smoothstep(.06,.84,detail?bladeUv.y:height);
    color=foliageReflectance(color).mul(mix(vec3(.55,.62,.48),vec3(.96,1.04,.85),lift));
    // Straw and old seed heads persist through rain. The underlying ground
    // ecology provides continuous patches shared by the close and far tufts.
    const cured=ecology.r.mul(.56).add(ecology.g.mul(.19)).add(lift.mul(.14)).add(.035).sub(ecology.b.mul(.33)).clamp();
    color=mix(color,dot(color,vec3(.2126,.7152,.0722)).mul(vec3(1.31,1.01,.50)),cured);
    if(detail){const rib=max(0,float(1).sub(abs(bladeUv.x.mul(2).sub(1)))).pow(5),vein=sin(bladeUv.x.mul(36).add(bladeUv.y.mul(2))).mul(.11).add(.89);color=color.mul(mix(.74,1.12,bladeUv.y)).mul(vein).mul(rib.mul(.09).add(.91));}
    if(!detail)color=color.mul(mix(vec3(.65,.80,.65),vec3(.95,1.02,.80),spray));
    const dormant=snow.mul(.82).add(autumn.mul(.28)).add(summer.mul(.12));color=mix(color,vec3(.25,.245,.19),min(.83,dormant.mul(.78)));
    const ripple=sin(bladeUv.x.mul(9).add(bladeUv.y.mul(5))),crest=smoothstep(detail?.62:.40,detail?.92:.88,detail?bladeUv.y:height).mul(ripple.mul(ripple).mul(.35).add(.65));
    color=mix(color,vec3(.74,.79,.80),snow.mul(crest).mul(smoothstep(.12,.74,detail?up.mul(faceDirection):up)).mul(detail?.55:.68));
    return {color,alpha:texel.a,roughness:mix(.94,.84,wet.mul(float(1).sub(snow))).mul(float(1).sub(height.mul(.04)))};
  });
  material.botanicalLighting={woodSky:float(detail?.26:.43),baseOcclusion:mix(detail?.45:.70,1,smoothstep(.02,.49,height)),
    leafExposure:smoothstep(.1,.94,height),snow};
  material.userData.surfaceFamily=detail?'grass-blades':'grass-standin';
}
