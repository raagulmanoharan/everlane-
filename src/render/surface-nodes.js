import {drainageMap,WATER_GRID} from '../street-drainage.js';
import {Fn, vec2, vec3, vec4, float, fract, floor, mix, smoothstep, dot, sin, cos, abs, max, min, length, exp, sign, normalize, cross, dFdx, dFdy, select, reference, uniformArray, uniformTexture, texture, positionWorld, positionLocal, positionView, normalWorldGeometry, normalViewGeometry} from 'three/tsl';
import {sourceColor as materialColor,sourceOpacity as materialOpacity,sourceRoughness as materialRoughness,sourceMetalness as materialMetalness,sourceNormal as materialNormal,sourceClearcoat as materialClearcoat,sourceClearcoatRoughness as materialClearcoatRoughness,sourceClearcoatNormal as materialClearcoatNormal,sourceReference as materialReference} from './material-inputs.js';

export const live=(shared,type='float')=>{
  if(Array.isArray(shared.value)||ArrayBuffer.isView(shared.value))return uniformArray(shared.value,shared.value[0]?.isColor?'color':type);
  return reference('value',shared.value?.isColor?'color':type,shared);
};
export function sampleLive(shared,coords){
  // Cache publication changes the texture object, not just a scalar uniform.
  // TextureNode must own that reference; ReferenceNode has no sampler API.
  // Both cloud inputs initially hold the same texture. A mergeable texture()
  // aliases their GPU binding at compile time, defeating every later crossfade
  // and flashing when a complete panorama swaps in. Dynamic slots stay unique.
  const node=uniformTexture(shared.value).onRenderUpdate(function(){this.value=shared.value;});
  // TextureNode also keys render-update deduplication by its current texture.
  // Distinct mutable slots need their own update identity even while equal.
  node.onReference(function(){return this;});
  return node.sample(coords);
}
// A material can sample the same value-noise function dozens of times.
// Emit a single typed shader function instead of rebuilding every hash
// for each sample in JS and passing the expanded graph to the driver.
export const noiseHash = Fn(([p]) => {
  const q = fract(vec3(p.xyx).mul(.1031)).toVar();
  q.addAssign(dot(q, q.yzx.add(33.33)));
  return fract(q.x.add(q.y).mul(q.z));
},{p:'vec2',return:'float'});
export const noise2 = Fn(([p]) => {
  const i=floor(p),f=fract(p),s=f.mul(f).mul(float(3).sub(f.mul(2)));
  // Evaluate the four lattice corners together. Each corner hashes
  // (x,y,x), so only two distinct x and two y products are needed.
  const pair=fract(vec4(i,i.add(1)).mul(.1031)).toVar();
  const x=pair.xzxz,y=pair.yyww;
  const a=x.add(33.33),b=y.add(33.33);
  const h=x.mul(b).add(y.mul(a)).add(x.mul(a)).toVar();
  const u=x.add(h).toVar(),v=y.add(h);
  const q=fract(u.add(v).mul(u)).toVar();
  const row=mix(q.xz,q.yw,s.x);
  return mix(row.x,row.y,s.y);
},{p:'vec2',return:'float'});
export function footprint(p) { return max(length(dFdx(p)),length(dFdy(p))); }
export function detailFade(p, near=.012, far=.07) { return float(1).sub(smoothstep(near,far,footprint(p))); }
// Shared leaf reflectance for geometry, photographed stand-ins and turf. Keep
// the texture's variation, restoring muted olive greens before wetness/snow.
// Do not recolour the atmosphere or compensate by lifting global saturation.
export const foliageReflectance=Fn(([color])=>{
  const luma=dot(color,vec3(.2126,.7152,.0722));
  // Apply the same weathered olive response to native leaves, backup
  // crowns and the soil tint so the colour stays consistent at a handoff.
  return mix(vec3(luma),color,.94).mul(vec3(.96,.97,.68));
});
export function projectedUV(p=positionWorld,n=normalWorldGeometry) {
  const a=abs(n);
  return select(a.y.greaterThan(max(a.x,a.z)),p.xz,select(a.x.greaterThan(a.z),p.zy,p.xy));
}
export const reliefNormal=Fn(([n,height])=>{
  const dx=dFdx(positionView),dy=dFdy(positionView),r1=cross(dy,n),r2=cross(n,dx),det=dot(dx,r1);
  const changed=abs(det).mul(n).sub(sign(det).mul(dFdx(height).mul(r1).add(dFdy(height).mul(r2))));
  return select(dot(changed,changed).greaterThan(1e-12),normalize(changed),n);
});

/** Two reads per channel. Advance through offsets on the scale of the scan,
 * even on a long flat wall. A noise-only phase used to stall for many tiles.
 * The outgoing sample has zero weight when its index changes. Take gradients
 * before the jump so the mip level stays continuous at a handoff. */
export function finishSampler(coords,rotate=false){
  const drift=noise2(coords.mul(.73).add(vec2(9.7,15.2))).sub(.5);
  const phase=dot(coords,vec2(1.27,-.91)).add(drift.mul(3.2));
  const cell=floor(phase),blend=smoothstep(.11,.89,fract(phase));
  const uv=coords.add(drift.mul(vec2(.079,.11))),dx=dFdx(uv),dy=dFdy(uv);
  function patch(i){
    const offset=fract(sin(vec2(3.17,7.43).mul(i).add(vec2(1,2))).mul(13.7));
    if(!rotate)return source=>texture(source,uv.add(offset)).grad(dx,dy);
    // Asphalt has long, nearly parallel cracks. Change their bearing with
    // each patch and take the tangent-space normal back into the road frame.
    const a=i.mul(2.4),c=cos(a),s=sin(a);
    const turn=v=>v.mul(c).add(v.yx.mul(vec2(s.negate(),s)));
    const q=turn(uv).add(offset),gx=turn(dx),gy=turn(dy);
    return (source,normal)=>{
      const texel=texture(source,q).grad(gx,gy);
      if(!normal)return texel;
      const slope=texel.xy.sub(.5);
      return vec4(slope.mul(c).add(slope.yx.mul(vec2(s,s.negate()))).add(.5),texel.zw);
    };
  }
  const a=patch(cell),b=patch(cell.add(1));
  return (source,normal=false)=>mix(a(source,normal),b(source,normal),blend);
}

export function surfaceSampler(p=positionWorld,scale=3.2,n=normalWorldGeometry,rotate=false){
  return finishSampler(projectedUV(p,n).div(scale),rotate);
}

/** Reconstruct a normal in the projected plane, rather than using mesh UV tangents. */
export const projectedNormal=Fn(([encoded,p,n,strength])=>{
  const map=encoded.mul(2).sub(1).mul(vec3(strength,strength,1));
  const coords=projectedUV(p,n),dx=dFdx(positionView),dy=dFdy(positionView),du=dFdx(coords),dv=dFdy(coords);
  const tangent=dy.cross(normalViewGeometry).mul(du.x).add(normalViewGeometry.cross(dx).mul(dv.x));
  const bitangent=dy.cross(normalViewGeometry).mul(du.y).add(normalViewGeometry.cross(dx).mul(dv.y));
  const inv=max(dot(tangent,tangent),dot(bitangent,bitangent)).max(1e-12).sqrt().reciprocal();
  return normalize(tangent.mul(map.x).add(bitangent.mul(map.y)).mul(inv).add(normalViewGeometry.mul(map.z)));
});

const stacks=new WeakMap();
function cloneLayeredMaterial(){
  const clone=new this.constructor().copy(this),state=stacks.get(this);
  if(state){stacks.set(clone,{base:{...state.base},layers:new Map(state.layers)});clone.clone=cloneLayeredMaterial;}
  return clone;
}
/** Explicit, ordered material composition; no global shader mutation or per-frame allocation. */
export function surfaceLayer(material,id,order,apply){
  let state=stacks.get(material);
  if(!state){
    const color=material.colorNode?vec4(material.colorNode):vec4(materialColor);
    state={base:{color:color.rgb,alpha:color.a,opacity:material.opacityNode||materialOpacity,
      roughness:material.roughnessNode||materialRoughness,metalness:material.metalnessNode||materialMetalness,
      normal:material.normalNode||materialNormal,
      clearcoat:material.clearcoatNode||materialClearcoat,clearcoatRoughness:material.clearcoatRoughnessNode||materialClearcoatRoughness,
      clearcoatNormal:material.clearcoatNormalNode||materialClearcoatNormal},layers:new Map()};
    stacks.set(material,state);
    // NodeMaterial.copy retains the graph; retain its composition recipe too.
    // Otherwise configuring snow on a clone wraps the already-snowy graph.
    material.clone=cloneLayeredMaterial;
  }
  state.layers.set(id,{order,apply});
  let channels={...state.base};
  for(const layer of [...state.layers.values()].sort((a,b)=>a.order-b.order))channels={...channels,...layer.apply(channels)};
  material.colorNode=vec4(channels.color,channels.alpha);
  material.opacityNode=channels.opacity;material.normalNode=channels.normal;
  material.roughnessNode=channels.roughness;material.metalnessNode=channels.metalness;
  if(material.isMeshPhysicalNodeMaterial){material.clearcoatNode=channels.clearcoat;material.clearcoatRoughnessNode=channels.clearcoatRoughness;material.clearcoatNormalNode=channels.clearcoatNormal;}
  material.userData.surfaceLayers=[...state.layers.keys()];
  material.needsUpdate=true;return material;
}


export function applySnow(material,shared,{hold=float(1),color=vec3(.82,.86,.86)}={}){
  const p=positionWorld,n=normalWorldGeometry;
  const patch=sin(p.x.mul(2.4).add(sin(p.z.mul(2.1)))).mul(sin(p.z.mul(3.7))).mul(.12).add(.88);
  const amount=live(shared).mul(smoothstep(.34,.82,n.y)).mul(patch).mul(hold);
  return surfaceLayer(material,'snow',100,s=>({color:mix(s.color,color,amount),roughness:mix(s.roughness,.96,amount),clearcoat:s.clearcoat.mul(float(1).sub(amount))}));
}

export function applyStructuralSampling(material,{metresPerTile=3.2,read=surfaceSampler(positionWorld,metresPerTile)}={}){
  const color=material.map&&read(material.map);
  return surfaceLayer(material,'structural-mapping',0,s=>({
    color:color?color.rgb.mul(materialReference('color','color')):s.color,
    alpha:color?color.a:s.alpha,
    roughness:material.roughnessMap?read(material.roughnessMap).g.mul(materialReference('roughness','float')):s.roughness,
    normal:material.normalMap?projectedNormal(read(material.normalMap,true).rgb,positionWorld,normalWorldGeometry,material.normalScale?.x??1):material.bumpMap?reliefNormal(s.normal,read(material.bumpMap).r.mul(material.bumpScale??1)):s.normal,
  }));
}

/** Architectural courses follow each building's local metre frame, including
 * instance transforms. Derivatives select the actual face after batching;
 * no arbitrary box UVs or random shifts through brick courses/timber grain. */
export function applyArchitecturalSampling(material,{metresPerTile,normalStrength,stochastic,packedSurface,colorSaturation=1,albedoGain=1}){
  const p=positionLocal,n=normalize(cross(dFdx(p),dFdy(p)));
  const coords=projectedUV(p,n).div(metresPerTile);
  const read=stochastic?surfaceSampler(p,metresPerTile,n):source=>texture(source,coords).grad(dFdx(coords),dFdy(coords));
  const color=read(material.map),normal=read(material.normalMap),rough=read(material.roughnessMap);
  const metal=material.metalnessMap?(material.metalnessMap===material.roughnessMap?rough:read(material.metalnessMap)).b:float(0);
  // Cavity occlusion affects indirect illumination only. Do not paint dark
  // shadows into the albedo or reuse the AO channel as a roughness map.
  material.aoNode=packedSurface?mix(1,rough.r,.45):null;
  return surfaceLayer(material,'architectural-mapping',1,()=>({
    alpha:color.a,
    color:mix(vec3(dot(color.rgb,vec3(.2126,.7152,.0722))),color.rgb,colorSaturation).mul(albedoGain).mul(materialReference('color','color')).min(.9),
    roughness:rough.g.mul(materialReference('roughness','float')),
    metalness:metal.mul(materialReference('metalness','float')),
    normal:projectedNormal(normal.rgb,p,n,normalStrength),
  }));
}

export const reliefProfiles=Object.freeze({
  plaster:{grain:.0020,pit:.0035,stain:.16},masonry:{grain:.0038,pit:.009,stain:.19},
  wood:{grain:.0020,pit:.003,stain:.14,wood:true},metal:{grain:.0003,pit:.0007,stain:.07,metal:true},
  print:{grain:.00045,pit:.0007,stain:.06,print:true},
});
export function applyRelief(material,kind,wetness){
  const profile=reliefProfiles[kind];if(!profile)throw Error('Unknown relief profile: '+kind);
  const p=projectedUV(),wall=float(1).sub(abs(normalWorldGeometry.y)),fineAA=detailFade(p),mesoAA=detailFade(p,.05,.26);
  const grain=noise2(p.mul(37.3).add(17.2)),pits=noise2(p.mul(8.7).add(5.4)),blotch=noise2(p.mul(.43).add(31.6));
  const exposure=noise2(p.mul(.057).add(vec2(7.1,49.3))),runoff=noise2(vec2(p.x.mul(1.27).add(exposure.mul(.6)),p.y.mul(.071)).add(vec2(23,61)));
  const stain=smoothstep(.43,.79,runoff).mul(wall).mul(exposure.mul(.7).add(.3));
  const damp=float(1).sub(smoothstep(.12,exposure.mul(1.75).add(.55),max(0,positionLocal.y))).mul(wall).mul(smoothstep(.27,.72,exposure));
  const loss=smoothstep(.56,.78,blotch).mul(smoothstep(.58,.82,pits)).mul(mesoAA);
  const fibres=profile.wood?noise2(vec2(p.x.mul(58).add(sin(p.y.mul(2.1)).mul(.6)),p.y.mul(2.3))):float(0);
  const height=grain.sub(.5).mul(profile.grain).mul(fineAA).sub(smoothstep(.55,.83,pits).mul(profile.pit).mul(mesoAA)).add(profile.wood?fibres.sub(.5).mul(.004).mul(fineAA):0).mul(blotch.mul(.55).add(.45));
  const wet=live(wetness);
  return surfaceLayer(material,'relief',30,s=>{
    let color=s.color.mul(grain.sub(.5).mul(profile.print?.04:.12).mul(fineAA).add(1).add(blotch.sub(.5).mul(.08)).sub(stain.mul(profile.stain)));
    if(!profile.print)color=color.mul(exposure.sub(.5).mul(.26).add(.98).sub(stain.mul(.10)).sub(damp.mul(.19)));
    if(profile.print)color=mix(color,vec3(.34,.32,.27),loss.mul(.14));
    // Rain carries oxide down from failed galvanising. Reuse the same
    // stains for the dark mineral runs and damp mortar on old walls.
    const corrosion=profile.metal?loss.mul(.75).add(stain.mul(.32)).clamp():float(0);
    if(profile.metal)color=mix(color,vec3(.18,.064,.022),corrosion);
    if(kind==='masonry'||kind==='plaster'){
      const tide=damp.mul(.42).add(stain.mul(.29)).add(loss.mul(.28)).clamp();
      color=mix(color,color.mul(vec3(.39,.44,.28)),tide);
      color=color.mul(mix(vec3(.87,.84,.79),vec3(1.10,1.06,1.01),blotch));
    }
    if(profile.wood)color=color.mul(fibres.sub(.5).mul(.18).mul(fineAA).add(.96));
    return {color:color.mul(float(1).sub(wet.mul(profile.metal||profile.print?.035:.10).mul(blotch.mul(.5).add(.5)))),
      metalness:profile.metal?s.metalness.mul(float(1).sub(corrosion)):s.metalness,
      roughness:s.roughness.add(corrosion.mul(.38)).add(pits.sub(.5).mul(.17).mul(mesoAA)).add(loss.mul(.12)).sub(wet.mul(.07)).add(exposure.sub(.5).mul(.08)).clamp(.22,1),normal:reliefNormal(s.normal,height)};
  });
}

// A second, finer cut into the waterline. Fade it before subpixel
// changes can sparkle. The road already reads this grain for tar cracks.
export const roadGrain=Fn(([p])=>noise2(p.mul(13.9)).sub(.5));
export const pooledWater=Fn(([p,wetness,snow,grain,dist])=>{
  const q=p.add(vec2(noise2(p.mul(.19)),noise2(p.mul(.17).add(19))).mul(1.3));
  // Broad connected basins with smaller irregular rims, shared by asphalt,
  // markings and SSR. No second independently tuned reflection puddle field.
  // Deform the waterline with the short-scale field instead of stamping
  // isolated bright spots on top of the larger basins.
  const close=float(1).sub(smoothstep(5.,14.,dist));
  const rim=noise2(q.mul(3.7).add(7)).sub(.5).mul(.085).add(grain.mul(.085).mul(close));
  const depression=noise2(q.mul(vec2(.21,.15))).mul(.61)
    .add(noise2(q.mul(.54).add(31)).mul(.39)).add(rim);
  const fill=smoothstep(.30,.95,wetness);
  const grid=WATER_GRID;
  const sample=p.sub(vec2(grid.x,grid.z)).div(vec2(grid.width,grid.height*.5));
  const retention=texture(drainageMap,sample).level(0).r.sub(128/255).mul(.56);
  // Leave exposed aggregate between basins even at full saturation.
  return smoothstep(float(.75).sub(fill.mul(.176)),float(.96).sub(fill.mul(.190)).sub(close.mul(.012)),depression.add(retention)).mul(fill).mul(float(1).sub(snow));
});
export const roadRepair=Fn(([p])=>{
  const q=p.div(vec2(5.7,8.3)),cell=floor(q),seed=noiseHash(cell.add(71));
  const f=fract(q).sub(.5).sub(vec2(noiseHash(cell.add(13)),noiseHash(cell.add(29))).mul(.20).sub(.10));
  const extent=vec2(seed.mul(.16).add(.13),noiseHash(cell.add(57)).mul(.20).add(.10)),d=abs(f).sub(extent);
  const edge=length(max(d,0)).add(min(max(d.x,d.y),0)),jagged=noise2(p.mul(5.3)).sub(.5).mul(.027);
  return float(1).sub(smoothstep(-.018,.018,edge.add(jagged))).mul(select(seed.greaterThanEqual(.935),1,0));
});
export const rainRipple=Fn(([p,seconds])=>{
  const q=p.mul(3.85),cell=floor(q),seed=noiseHash(cell),age=fract(seconds.mul(seed.mul(.78).add(1.35)).add(seed.mul(17)));
  const f=fract(q).sub(.5).sub(vec2(noiseHash(cell.add(9)),noiseHash(cell.add(37))).mul(.32).sub(.16));
  const r=length(f),ring=r.sub(age.mul(.43)),fade=float(1).sub(smoothstep(.65,1,age)).mul(float(1).sub(smoothstep(.32,.48,r)));
  // Twin capillary rings, then decay. Keep the trough in the same
  // physical puddle as the reflected sky.
  return sin(ring.mul(62)).mul(exp(abs(ring).mul(-16))).mul(fade).mul(.00072);
});

export const authoredProfiles=Object.freeze({
  concrete:{stone:1,metal:0,paint:0,grain:.0021},plaster:{stone:1,metal:0,paint:0,grain:.0014},
  steel:{stone:0,metal:1,paint:0,grain:.0011},galvanized:{stone:0,metal:1,paint:0,grain:.0008},
  copper:{stone:0,metal:1,paint:0,grain:.0009},dark:{stone:0,metal:.45,paint:0,grain:.0008},
  paint:{stone:0,metal:1,paint:1,grain:.0011},gravel:{stone:.7,metal:0,paint:0,grain:.0015},
});
export function applyAuthoredWeathering(material,kind,wetness={value:0}){
  const profile=authoredProfiles[kind];if(!profile)throw Error('Unknown authored weathering profile: '+kind);
  const face=abs(cross(dFdx(positionLocal),dFdy(positionLocal))),wall=float(1).sub(face.y.div(max(length(face),1e-8)));
  const u=dot(positionLocal.xz,vec2(.8137,.5812)),p=mix(positionLocal.xz,vec2(u,positionLocal.y),wall);
  const chipAA=detailFade(p,.08,.38),grainAA=detailFade(p,.014,.065);
  const blotch=noise2(p.mul(.23).add(vec2(13.7,41.1))),exposure=noise2(positionWorld.xz.add(positionWorld.y.mul(vec2(.71,.49))).mul(.052).add(vec2(61,17)));
  const chips=noise2(p.mul(4.1).add(vec2(23.9,7.4))),grain=noise2(p.mul(28.3).add(vec2(7.2,53.6)));
  const runoff=noise2(vec2(u.mul(3.2),positionLocal.y.mul(.075)).add(vec2(51.8,9.3)));
  const drip=smoothstep(.43,.78,runoff).mul(wall).mul(exposure.mul(.7).add(.3));
  const damp=float(1).sub(smoothstep(.20,2.4,positionLocal.y)).mul(wall).mul(blotch.mul(.5).add(.5));
  const pit=smoothstep(.63,.86,chips).mul(chipAA),rust=smoothstep(.57,.81,runoff.mul(.8).add(blotch.mul(.2))).mul(profile.metal);
  const paintLoss=smoothstep(.73,.89,chips).mul(smoothstep(.42,.72,blotch)).mul(chipAA).mul(profile.paint);
  const spall=smoothstep(.59,.80,blotch.mul(.5).add(chips.mul(.5))).mul(chipAA).mul(profile.stone);
  const age=blotch.sub(.5).mul(.15).add(exposure.sub(.5).mul(.23)).add(.93).sub(drip.mul(.29)).sub(damp.mul(.15)).sub(spall.mul(.16));
  const chalk=smoothstep(.67,.88,blotch).mul(float(1).sub(drip)).mul(profile.stone);
  const height=grain.sub(.5).mul(profile.grain).mul(grainAA).sub(pit.mul(.0012)).sub(spall.mul(.0022)).add(paintLoss.mul(.0015));
  return surfaceLayer(material,'authored-weathering',20,s=>{
    let color=mix(s.color,materialReference('color','color'),material.userData.architecturalPBR?0:.48).mul(age.add(grain.sub(.5).mul(.12).mul(grainAA)));
    color=mix(color,color.mul(vec3(.67,.76,.61)),damp.mul(.32*profile.stone));
    color=mix(color,vec3(.12,.057,.026),min(.86,rust.mul(material.userData.architecturalPBR?.family==='metal'?.22:.72).add(paintLoss.mul(.46))));
    color=mix(color,vec3(.42,.41,.35),chalk.mul(.14));
    color=mix(color,color.mul(vec3(.89,.91,.87)),live(wetness).mul(.14).mul(damp.add(.35)));
    return {color,roughness:s.roughness.add(blotch.sub(.5).mul(.16)).add(pit.mul(.13)).add(rust.mul(.25)).add(paintLoss.mul(.14)).add(spall.mul(.12)).clamp(material.userData.architecturalPBR?.family==='metal'?.22:.48,1),
      metalness:s.metalness.mul(float(1).sub(min(.88,rust.mul(.78).add(paintLoss.mul(.62))))),normal:reliefNormal(s.normal,height)};
  });
}
