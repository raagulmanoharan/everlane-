import {standCover} from './peninsula-habitat.js';
import Alea from 'alea';
import {mountainWoodland,rootedOnPass} from './mountain-ecology.js';
import {botanicalAppearance} from './botanical-plan.js';
import {buildSadHillWoodlandWeight} from './sad-hill-woodland.js';

export const GROVES=Object.freeze({
 near:Object.freeze({step:32,radius:14,minTrees:16,maxTrees:24,spacing:3.8,link:9}),
 far:Object.freeze({step:56,radius:17,minTrees:5,maxTrees:9,spacing:5.8,link:12}),
 cacheLimit:4096,
});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

/** World-anchored stands, shared by all chunks; no load-order random state. */
function groveSite(gx,gz,seed,tier){
 const p=GROVES[tier],r=Alea('tree-groves-v1',String(seed),tier,String(gx),String(gz));
 const x=(gx+.5)*p.step+(r()-.5)*p.step*.14,z=(gz+.5)*p.step+(r()-.5)*p.step*.14;
 const probability=r(),habitatProbability=r(),angle=r()*Math.PI*2,rx=p.radius*(.82+r()*.18),rz=rx*(.65+r()*.35),count=p.minTrees+Math.floor(r()*(p.maxTrees-p.minTrees+1)),trees=[];
 // Skip Poisson placement for stands rejected by land use or habitat.
 // Keep the same seeded stream, including the two density draws.
 function populate(){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  for(let attempt=0;attempt<count*24&&trees.length<count;attempt++){
   const a=r()*Math.PI*2,d=trees.length?Math.sqrt(r()):0,u=Math.cos(a)*rx*d,v=Math.sin(a)*rz*d;
   const wx=x+u*cos-v*sin,wz=z+u*sin+v*cos;
   if(trees.some(t=>(t.wx-wx)**2+(t.wz-wz)**2<p.spacing*p.spacing)||trees.length&&!trees.some(t=>(t.wx-wx)**2+(t.wz-wz)**2<p.link*p.link))continue;
   trees.push({id:`${tier}-grove:${gx}:${gz}:${trees.length}`,wx,wz,scale:.95+r()*1.35,rotation:r()*Math.PI*2});
  }
 }
 return {x,z,probability,habitatProbability,trees,populate};
}

export function groveBlueprint(gx,gz,seed,tier='near'){
 const {populate,...grove}=groveSite(gx,gz,seed,tier);
 populate();
 return grove;
}

/** Prune isolated remnants only after terrain/access exclusions cut a grove. */
export function connectedTrees(trees,link=9,minimum=3,x='wx',z='wz'){
 const seen=new Set(),kept=new Set();
 for(let i=0;i<trees.length;i++){
  if(seen.has(i))continue;const component=[i];seen.add(i);
  for(let j=0;j<component.length;j++)for(let k=0;k<trees.length;k++){
   if(seen.has(k))continue;const a=trees[component[j]],b=trees[k];
   if((a[x]-b[x])**2+(a[z]-b[z])**2<=link*link){seen.add(k);component.push(k);}
  }
  if(component.length>=minimum)for(const k of component)kept.add(k);
 }
 return trees.filter((_,i)=>kept.has(i));
}

/** Validate the whole stand before assigning roots to chunks or reserve bounds. */
export function* buildNaturalGrove(world,gx,gz,tier='near'){
 const cache=tier==='near'?(world.groveCache ||= new Map()):(world.farGroveCache ||= new Map()),key=`${gx},${gz}`;
 if(cache.has(key)){const result=cache.get(key);cache.delete(key);cache.set(key,result);return result;}
 const grove=groveSite(gx,gz,world.seed,tier),region=world.regionAt(grove.z,grove.x),woodedHill=yield* buildSadHillWoodlandWeight(world,gx,gz,tier,GROVES[tier].step),forest=Math.max(world.forestAt(grove.x,grove.z),woodedHill*.90),far=tier==='far',trees=[];
 const bank=world.county?.passHabitat?.(grove.x,grove.z)??0,pass=Math.abs(bank);
 const {x:wx,z:wz}=grove;
 const peninsula=world.county?.manifest?.peninsula&&!pass&&!woodedHill&&region.landUse!=='city'&&region.landUse!=='village';
 const cover=peninsula?standCover(wx,wz,forest,region.grassland||0):forest;
 const coastal=peninsula&&wx<-24500;
 const inland=peninsula&&wx>3300&&wx<11100&&wz<-40900&&wz>-47700;
 const grass=coastal||inland?0:region.grassland||0;
 const density=(far?cover*.94:(peninsula?Math.min(.1,cover*.45):.10)+cover*.92)*(1-grass*(1-pass))**3;
 if(grove.probability<density&&(world.county?world.county.inside(grove.x,grove.z):Math.abs(world.boundary().offset(grove.x,grove.z))<2220)){
  grove.populate();
  // Leave the downhill sightline open, with small wind-shaped groups.
  const stems=pass&&!far ? Math.round(grove.trees.length*(1-pass*(bank<0?.27:.17))) : grove.trees.length;
  for(let i=0;i<stems;i++){
   const t=grove.trees[i];
   yield;
   const {wx:x,wz:z}=t,d=Math.abs(x-world.roadCenter(z)),place=world.regionAt(z,x);
   if(!coastal&&!inland&&(place.grassland||0)*(1-pass)>.85||!world.county&&d>2200||!world.county&&d<world.roadHalfWidth(z)+(far?14:5.4))continue;
   // These immutable county parcels exclude the root regardless of height or
   // signage. Reject them before terrain probes and cooperative street plans;
   // city reserves otherwise build sidewalks for trees that cannot exist.
   if(world.county&&(far?world.county.districts.influence(x,z):world.buildingInfluence(x,z)))continue;
   const y=(far?world.heightAt(x,z):world.groundHeightAt(x,z))-.06;if(y<1||y>1450||world.waterAt(x,z))continue;
   const upland=far?1:smooth(160,320,d),e=upland?28:3,l=world.heightAt(x-e,z),r=world.heightAt(x+e,z),b=world.heightAt(x,z-e),f=world.heightAt(x,z+e),slope=Math.hypot(r-l,f-b)/(2*e);
   const convexity=(y-(l+r+b+f)*.25)/e;
   // A centred difference can be zero on the very tip of a rock spur.
   // Reject those roots as well as both faces of a steep exposed slope.
   const exposure=Math.max(Math.abs(l-y),Math.abs(r-y),Math.abs(b-y),Math.abs(f-y))/e;
   if(slope>.76||exposure>.91||convexity>.17)continue;
   // Broad terrain probes miss the individual rock ledges at root scale.
   if(pass&&!rootedOnPass(world,x,z))continue;
   const relativeHeight=y-world.roadHeight(z);
   // Stand age varies coherently. A few dominant trees break the crown
   // line, with younger stems beneath, at the same geometry budget.
   const maturity=(.83+.38*grove.habitatProbability)*(bank<0?1-.14*pass:1);
   const stature=maturity*(.72+.43*smooth(1.12,2.24,t.scale));
   const scale=far?(t.scale*.76+.16)*(1-.30*smooth(350,1000,relativeHeight)):t.scale;
   const conifers=far?.65+place.weights.mountain*.3:place.conifers;
   const windward=coastal||inland;
   const candidate={...t,y:far?y-.44:y,forest:cover,conifers:windward?.80:conifers+pass*(.36+.45*grove.probability-conifers),scale:scale*stature*(coastal?.85:1)};
   const height=botanicalAppearance(candidate,world.seed).height;
   // Use the complete root-to-crown envelope. A bridge footprint alone does
   // not remove a fitting tree, but a canopy cannot intersect a low deck.
   const roadClearance=world.county?world.roadClearance(x,z,height):d-world.roadHalfWidth(z);
   if(world.county&&roadClearance<(far?14:5.4))continue;
   // Existing mature forest roots form overlapping crowns away from the
   // roadway. No extra trees, leaf geometry, worker requests or texture pages.
   candidate.canopySpread=1+smooth(.35,.86,cover)*smooth(10,24,roadClearance)*.16;
   if(upland){const habitat=Math.max(mountainWoodland(x,z,relativeHeight,slope,convexity,world.seed),woodedHill*.72*(1-smooth(.42,.78,slope)));
    // One ecological threshold per stand keeps treeline patches coherent.
    const forestEdge=Math.max(habitat,windward?cover*.95*(1-smooth(.35,.66,slope)):0,pass*.96*(1-smooth(.44,.78,slope))*(1-smooth(.045,.17,convexity)));
    if(grove.habitatProbability>1-upland+forestEdge*upland*(far?.82:1))continue;
   }
   if(far){
    if(world.surfaceContext?.()?.excludes(x,z,{height,margin:12})||world.authored?.().treeExcludes(x,z,8)||d<300&&(world.buildingInfluence(x,z)||world.branchExcludes(x,z,10)||world.liminalExcludes(x,z)))continue;
   }else{
    const site=world.siteAt(z);
    const discovery=world.county?world.authored().treeExcludes(x,z,2.8)||world.discoveryPlansNear(z,8).some(e=>Math.hypot(x-e.x,z-e.z)<e.radius+2.8):world.discoveryExcludes(x,z,2.8);
    if(discovery||world.neighborhoodLaneAt(x,z)||site.active&&Math.abs(z-site.z)<=25&&d<=38||!world.county&&world.buildingInfluence(x,z)||world.liminalExcludes(x,z)||world.branchExcludes(x,z,5)||world.flyoverSignExcludes(x,z))continue;
    if(world.buildSignTreeExcludes?yield* world.buildSignTreeExcludes(x,z,height):world.signTreeExcludes(x,z,height))continue;
   }
   trees.push(candidate);
  }
 }
 const result=connectedTrees(trees,GROVES[tier].link);
 if(cache.size>=GROVES.cacheLimit)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
}
