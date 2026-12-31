import {Fn,vec2,vec3,float,positionWorld,positionLocal,positionGeometry,normalWorldGeometry,uv,attribute,cameraPosition,materialEmissive,texture,normalize,abs,max,min,length,dot,fract,floor,sin,cos,mix,smoothstep,select,step} from 'three/tsl';
import {surfaceLayer, live, noise2, footprint} from './surface-nodes.js';
import {surfaceNoise,wetStoneRoughness} from './terrain-sampling.js';
import {sourceReference} from './material-inputs.js';

// Existing small surface interventions, kept as explicit composable nodes.
// No new geometry, textures, frame callbacks or material copies are created.
export function yardFeather(m){surfaceLayer(m,'yard-feather',60,s=>({alpha:s.alpha.mul(smoothstep(0,.65,attribute('patchOpacity','float'))).mul(.85)}));}
export function landmarkRunoff(m){
 const p=positionWorld,runoff=sin(p.x.mul(2.31).add(p.z.mul(1.63))).mul(.5).add(.5).pow(7).mul(sin(p.y.mul(.35)).mul(.5).add(.5)),base=float(1).sub(smoothstep(0,2,p.y.mod(3.1)));
 surfaceLayer(m,'landmark-runoff',21,s=>({color:s.color.mul(float(1).sub(runoff.mul(.19)).sub(base.mul(.035)))}));
}
export function quayTide(m,level){
 // positionLocal includes the native instance transform, before the site root.
 const p=positionLocal,stain=sin(p.x.mul(.71).add(sin(p.z.mul(.43)))).mul(.17).add(sin(p.z.mul(2.7)).mul(.055)),tide=float(1).sub(smoothstep(level-.15,level+1.15,p.y.add(stain)));
 surfaceLayer(m,'quay-tide',21,s=>({color:s.color.mul(mix(vec3(1),vec3(.48,.53,.47),tide)),roughness:mix(s.roughness,.38,tide.mul(.65))}));
}
export function posterWear(m,columns,rows){
 const p=fract(uv().mul(vec2(columns,rows))),edge=min(min(p.x,float(1).sub(p.x)),min(p.y,float(1).sub(p.y))),noise=surfaceNoise(p.mul(vec2(91,73))).mul(.7).add(surfaceNoise(p.mul(vec2(287,203))).mul(.3));
 const chips=float(1).sub(smoothstep(.025,.085,edge)).mul(smoothstep(.48,.67,noise)),scuff=float(1).sub(smoothstep(.04,.10,edge)).mul(smoothstep(.62,.77,noise));
 surfaceLayer(m,'poster-wear',21,s=>({color:mix(mix(s.color,vec3(.32,.25,.15),chips.mul(.56)),vec3(.59,.54,.39),scuff.mul(.48))}));
}
export function neonEmission(m,clock,strength){
 const seed=attribute('neonSeed','float'),time=live(clock),p=time.add(seed.mul(17)).mod(float(23).add(seed.mod(7))),power=select(p.lessThan(.34),.16,select(p.greaterThan(.76).and(p.lessThan(1.02)),.3,1)).mul(sin(time.mul(11).add(seed)).mul(.025).add(.97));
 m.emissiveNode=materialEmissive.mul(live(strength)).mul(power);
}
export function smallStone(m,uniforms){
 const p=positionWorld,local=positionGeometry,moss=smoothstep(.10,.5,local.y).mul(sin(local.x.mul(4).add(local.z.mul(5))).mul(.3).add(.4));
 surfaceLayer(m,'detail-rock',21,()=>{
  const stone=texture(m.map,p.xz.mul(.45).add(p.yy.mul(.3))).rgb;
  const wet=live(uniforms.surfaceWetness),snow=live(uniforms.surfaceSnow).mul(smoothstep(.1,.5,local.y));
  const color=mix(stone,stone.mul(vec3(.58,.76,.39)),moss).mul(smoothstep(-.4,.35,local.y).mul(.3).add(.7)).mul(float(1).sub(wet.mul(.2)));
  // Loose stones use the existing colour sample for a cheap wet/dry breakup.
  const raised=smoothstep(.06,.29,stone.g);
  const rough=wetStoneRoughness(sourceReference('roughness','float'),wet,raised,float(1).sub(raised));
  return {color:sourceReference('color','color').mul(mix(color,vec3(.66,.70,.69),snow)),roughness:mix(rough,.94,max(moss,snow))};
 });
}
export function puddleEdge(m,uniforms){surfaceLayer(m,'puddle-edge',60,s=>({alpha:s.alpha.mul(float(1).sub(smoothstep(.63,1,length(uv().sub(.5)).mul(2)))).mul(live(uniforms.surfaceWetness)).mul(float(1).sub(live(uniforms.surfaceSnow)))}));}
export function sadHillTones(m,kind,wetness){
 const p=positionGeometry.xz,luma=s=>dot(s.color,vec3(.2126,.7152,.0722));
 surfaceLayer(m,'sad-hill-'+kind,21,s=>{
  if(kind==='limestone')return {color:mix(s.color,vec3(luma(s)).mul(vec3(1.07,1.06,1.02)),.82).mul(1.28)};
  if(kind==='wood')return {color:mix(s.color,vec3(luma(s)),.5)};
  if(kind==='tribute')return {color:mix(s.color,vec3(luma(s)),.65).mul(2.45).add(.016).clamp(0,.72)};
  if(kind==='soil')return {color:mix(s.color,vec3(luma(s)).mul(vec3(1,1.04,.96)),.8).mul(1.55).add(vec3(.016,.018,.013)).mul(float(1).sub(smoothstep(13.5,15.5,length(p)).mul(.27)))};
  const patch=sin(p.x.mul(.65).add(sin(p.y.mul(.37)))).mul(cos(p.y.mul(.47).sub(p.x.mul(.15)))).mul(.5).add(.5),moss=smoothstep(.53,.84,patch).mul(smoothstep(7,15,length(p)).mul(.75).add(.25));
  const reclaim=smoothstep(11.8,15.4,length(p).add(patch.sub(.5).mul(1.6))),wet=live(wetness).clamp();
  const stone=luma(s).mul(.90).add(.18).clamp(.20,.52).mul(vec3(1.02,1.01,.98)).mul(mix(1,.8,wet));
  return {color:mix(stone,stone.mul(vec3(.52,.62,.42)),moss.mul(.55)).mul(mix(vec3(1),vec3(.55,.58,.50),reclaim.mul(.78))),roughness:s.roughness.mul(mix(1,.79,wet))};
 });
}
export function reclaimedSurface(m,wetness){
 const p=positionGeometry,kind=attribute('reclaimSurface','float'),leaf=float(1).sub(step(.5,kind)),soil=step(1.5,kind).mul(float(1).sub(step(2.5,kind))),aa=float(1).sub(smoothstep(.008,.05,footprint(p))),grain=noise2(p.xz.add(p.y.mul(.37)).mul(113)).sub(.5).mul(2);
 const vein=float(1).sub(smoothstep(.015,.048,abs(uv().x.sub(.5)))).mul(.13).add(max(0,sin(uv().y.mul(51).add(abs(uv().x.sub(.5)).mul(31)))).pow(14).mul(.055));
 surfaceLayer(m,'reclaimed-leaf-soil',21,s=>({color:s.color.mul(mix(1,noise2(p.xz.mul(21).add(vec2(13,47))).mul(.30).add(.85),soil)).mul(float(1).add(aa.mul(grain.mul(mix(.12,.22,soil)).sub(vein.mul(leaf))))),roughness:mix(.79,.67,leaf).sub(live(wetness).mul(mix(.06,.17,leaf))).add(grain.mul(.06).mul(aa)).clamp(.43,.94)}));
 return leaf;
}
export const boundaryNoise=Fn(([p])=>{
 const i=floor(p),f=fract(p),s=f.mul(f).mul(float(3).sub(f.mul(2))),h=q=>fract(sin(dot(q,vec3(127.1,311.7,74.7))).mul(43758.5453));
 return mix(mix(mix(h(i),h(i.add(vec3(1,0,0))),s.x),mix(h(i.add(vec3(0,1,0))),h(i.add(vec3(1,1,0))),s.x),s.y),mix(mix(h(i.add(vec3(0,0,1))),h(i.add(vec3(1,0,1))),s.x),mix(h(i.add(vec3(0,1,1))),h(i.add(1)),s.x),s.y),s.z);
});
export function boundaryWeather(m,u,metal=false){
 const p=positionWorld,wet=live(u.surfaceWetness),zinc=boundaryNoise(p.mul(37)),patina=boundaryNoise(p.mul(vec3(1.1,8,.7))),snow=live(u.surfaceSnow).mul(smoothstep(metal?.40:.34,metal?.86:.83,normalize(normalWorldGeometry).y)).mul((metal?zinc:boundaryNoise(p.mul(9))).mul(.23).add(.77));
 surfaceLayer(m,'boundary-weather',105,s=>{
  let color=s.color;if(metal){color=color.mul(zinc.mul(.12).add(patina.mul(.14)).add(.84));color=mix(color,color.mul(vec3(.82,.75,.63)),smoothstep(.72,.92,patina).mul(.22));}
  color=mix(color.mul(float(1).sub(wet.mul(metal?.10:.24))),vec3(.78,.82,.81),snow);
  return {color,roughness:mix(metal?s.roughness.add(float(1).sub(zinc).mul(.15)).sub(wet.mul(.1)).clamp(.27,.76):max(.58,s.roughness.sub(wet.mul(.17))),metal?.91:.96,snow),metalness:metal?s.metalness.mul(float(1).sub(snow)):s.metalness};
 });
}
export function silhouetteFade(m,start,end){
 const d=length(positionWorld.sub(cameraPosition));m.maskNode=(m.maskNode||float(1).greaterThan(0)).and(d.lessThan(end));
 surfaceLayer(m,'silhouette-range',120,s=>({alpha:s.alpha.mul(float(1).sub(smoothstep(start,end,d)))}));
}

// Resolve the rhythm of the near elevations without drawing individual
// panes at skyline range. Integrate towards the average glazing fraction
// below one pixel per floor, so distant rows do not shimmer on the move.
export function skylineWindows(m){
 const bay=uv(),width=footprint(bay),cell=fract(bay).sub(vec2(.5,.55)).abs();
 const edge=max(cell.x.sub(.217),cell.y.sub(.275)),aa=width.mul(.48).max(.035);
 const pane=float(1).sub(smoothstep(aa.negate(),aa,edge));
 const glass=mix(pane,.24,smoothstep(.32,.93,width));
 const base=smoothstep(0,1.25,bay.y).mul(.15).add(.85);
 const upright=float(1).sub(smoothstep(.05,.3,normalWorldGeometry.y.abs()));
 surfaceLayer(m,'skyline-bays',75,s=>({
   color:mix(s.color,s.color.mul(base).mul(mix(vec3(1),vec3(.26,.34,.42),glass)),upright),
   roughness:mix(s.roughness,.37,glass.mul(upright))
 }));
}
