import Alea from 'alea';
import {TreePreset} from './vendor/ez-tree/presets/index.js';

export const TREE_PRESETS=Object.keys(TreePreset).filter(p=>/^(Ash|Aspen|Oak|Pine) /.test(p));
export const BUSH_PRESETS=['Bush 1','Bush 2','Bush 3'];
export function botanicalAppearance(t,worldSeed){
 const id=t.id??`${t.wx},${t.wz}`,r=Alea('ez-botany-v3',String(worldSeed),id);
 const conifer=r()<(t.conifers??(.25+(t.forest??0)*.4));
 const generatedSpecies=conifer?'Pine':['Oak','Ash','Aspen'][Math.floor(r()*3)];
 const age=['Small','Medium','Large'][Math.floor(r()*3)],preset=TREE_PRESETS.includes(t.preset)?t.preset:generatedSpecies+' '+age,seed=Math.floor(r()*0x7fffffff),species=preset.split(' ')[0];
 const generatedHeight=(generatedSpecies==='Aspen'?10.8:generatedSpecies==='Pine'?10.2:9.5)*t.scale*({Small:.71,Medium:.92,Large:1.13}[age])*(.88+r()*.24),height=t.height??generatedHeight;
 // Dense mature stands may overlap their existing crowns a little more.
 // Placement supplies the bounded spread; consume the same random sequence
 // so genome, height, lean and colour identities never change.
 const p={id,preset,species,evergreen:species==='Pine',seed,height,width:(.86+r()*.25)*(t.canopySpread??1),lean:(r()-.5)*.05,tint:.82+r()*.34};
 // Keep street and landmark plantings intact. In the wild, associate a
 // crown habit with the root, including while only its atlas is resident.
 if(!t.streetTree&&(t.passTree||/^(near|far)-grove:/.test(id))){
   const form=(seed>>>7)%5,coast=t.wx<-24500;
   p.sweep=([.012,-.070,.163,.050,.102][form]+(r()-.5)*.059)*(coast?1:.62);
   p.width*=[1.06,.84,1.04,1.14,.97][form];
   p.tint*=.91+r()*.18;
 }
 return p;
}
export function botanicalPlan(t,worldSeed){
 const p=botanicalAppearance(t,worldSeed),options=variation(p.preset,p.seed);
 if(p.sweep!==undefined){
   const {branch}=options,k=(p.seed>>>7)%5,a=t.rotation||0;
   // Rotate the prevailing onshore wind into the tree's local frame.
   options.habit={sweep:p.sweep,dx:(Math.cos(a)-.39*Math.sin(a))/p.width,
     dz:(Math.sin(a)+.39*Math.cos(a))/p.width,crook:(p.seed%97-48)*.00125};
   branch.radius[0]*=[1,.78,1.03,.88,.82][k];
   if(p.evergreen){
     branch.angle[1]=[93,73,99,111,86][k]+(p.seed%25-12);
     branch.start[1]=Math.max(.17,Math.min(.62,branch.start[1]+[.07,-.06,.16,.01,.095][k]));
     branch.length[1]*=[.96,1,1.13,.95,1.06][k];
     branch.gnarliness[1]*=1.22;
     options.leaves.size*=.96;
   }
 }
 if(String(p.id).startsWith('hollow_grove:forest:')){
   // Keep the grove's surveyed root, clearances and height. Let trees
   // competing for light fork at different heights and carry lighter tips.
   const {branch,leaves}=options;
   branch.radius[0]*=.71+(p.seed%19)*.011;
   branch.start[1]=Math.min(.72,branch.start[1]+.02+(p.seed%23)*.0035);
   branch.angle[1]+=(p.seed%17)-8;
   branch.length[1]*=.88+(p.seed%13)*.015;
   leaves.size*=.82+(p.seed%11)*.015;
 }
 if(t.vergeTree){
  // Preserve overhead canopy without growing the first bough at cabin level.
  const {branch}=options;
  branch.start[1]=Math.max(branch.start[1],.18+3.6/p.height);
 }
 if(t.passTree){
   // Preserve the trunk rings, forks and projected coverage. Small, mostly
   // occluded branches do not need the trunk's radial or longitudinal detail.
   const {branch,leaves}=options;
   for(let i=1;i<=3;i++){
     branch.sections[i]=Math.min(branch.sections[i],i===1?5:3);
     branch.segments[i]=Math.min(branch.segments[i],i===1?4:3);
   }
   const sprays=Math.ceil(leaves.count*.68);
   leaves.size*=Math.sqrt(leaves.count/sprays);
   leaves.count=sprays;
 }
 if(t.streetTree){
   // Retain the preset forks and smaller leaf sprays. Only lift the crown
   // as much as the planted height needs for vehicle clearance.
   const {branch,leaves}=options;
   // Grow a clear trunk with EZ Tree's native parameters. The shorter
   // street trees need a larger share of their height below the first fork.
   const column=p.species==='Aspen',young=p.preset==='Oak Medium';
   branch.start[1]=(young?.61:column?.48:.53)+1.48/p.height+(p.seed%17-8)*.006;
   branch.length[0]*=Math.max(1.22,1.97-(p.height-10)*.18);
   // Older survivors spread sideways into the light above the avenue.
   // Vary the lateral growth without adding forks, leaves or trunks.
   const mature=column||young?0:Math.min(1,Math.max(0,(p.height-12.5)/2.4))*(.52+(p.seed%13)*.04);
   branch.start[1]+=.088*mature;
   branch.force.strength=.10-.027*mature;
   branch.force.direction.x*=.4;
   branch.force.direction.z*=.4;
   p.lean=(p.seed%23-11)*.0035;
   branch.radius[0]*=.50+(p.seed%12)*.009;
   branch.gnarliness[0]=.05+(p.seed%11)*.004;
   branch.children[0]=Math.max(6,branch.children[0]-1+p.seed%3);
   branch.twist[0]+=(p.seed%17-8)*.045;
   branch.length[1]*=1.08+.19*mature;
   branch.angle[1]=(column?27:41)+p.seed%21+9*mature;
   branch.angle[2]*=.83;
   leaves.size*=column?1.04:.98;
   leaves.sizeVariance=.66;
 }
 return {...p,options};
}
export function variation(preset,seed){
 const o=structuredClone(TreePreset[preset]),r=Alea('ez-genetics-v3',String(seed));o.seed=seed;
 // Retain the original recursive branching/leaf density and all native textures.
 for(const level of Object.keys(o.branch.length))o.branch.length[level]*=.82+r()*.36;
 for(const level of Object.keys(o.branch.angle))o.branch.angle[level]*=.80+r()*.38;
 for(const level of Object.keys(o.branch.gnarliness))o.branch.gnarliness[level]*=.75+r()*.50;
 for(const level of Object.keys(o.branch.children))o.branch.children[level]=Math.max(2,Math.round(o.branch.children[level]*(.92+r()*.16)));
 // Fuller overlapping sprays without adding vertices or changing the native
 // branching/leaf count. Do not widen the demo's leaf-size variance further:
 // that was producing extra tiny, barely visible clusters inside the crown.
 const tree=!preset.startsWith('Bush');
 // Change the crown's architecture, not its triangle budget: where lateral
 // branches emerge, their curl and the spread of terminal sprays.
 if(tree){
  for(const level of Object.keys(o.branch.start))o.branch.start[level]=Math.max(.12,Math.min(.72,o.branch.start[level]+(r()-.5)*.16));
  for(const level of Object.keys(o.branch.twist))o.branch.twist[level]+=(r()-.5)*.11;
  o.leaves.angle*=.78+r()*.44;
 }
 o.leaves.size*=(tree?1.02:.9)+r()*.16;o.leaves.sizeVariance=Math.min(.8,o.leaves.sizeVariance+(tree?0:.05));
 o.branch.force.direction.x=(r()-.5)*.30;o.branch.force.direction.z=(r()-.5)*.30;
 o.leaves.roundedNormals=true;o.bark.flatShading=false;o.bark.textured=true;
 return o;
}
