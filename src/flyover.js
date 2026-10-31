/** Shared world-space deck cells for rendering and physics. The surface is
 * independent of the terrain, so traffic can pass both over and underneath. */
export function flyoverCells(world,start,end){
 const cells=[];
 for(let z0=Math.floor(start/2)*2;z0<end;z0+=2){
  const z1=z0+2,a=world.branchAt(z0),b=world.branchAt(z1),m=world.branchAt(z0+1);
  if(!a||!b||!m||a.id!==b.id)continue;
  function edge(p,z){
   const center=world.roadCenter(z)+p.signedOffset,half=p.halfWidth,main=world.roadHalfWidth(z),road=world.roadCenter(z);
   let lo=center-half,hi=center+half;
   // At ground-level joins, do not cover the main road with a second surface.
   const atJoin=p.join && Math.abs(p.signedOffset)<main+half;
   if(atJoin){if(p.signedOffset>=0)lo=Math.max(lo,road+main);else hi=Math.min(hi,road-main);}
   if(lo>hi){const join=p.signedOffset>=0?road+main:road-main;lo=hi=join;}
   // A road is a designed surface. Never pull individual deck vertices up to
   // raw hillside height, or switch to a full-width deck at a rise threshold.
   const height=x=>world.roadHeight(z)+p.rise+.06+(1-Math.min(1,p.rise))*.018*Math.sin(x*.35+z*.035)*Math.sin(z*.10);
   return {lo,hi,yl:height(lo),yr:height(hi),mid:(lo+hi)/2,ym:height((lo+hi)/2)};
  }
  const u=edge(a,z0),v=edge(b,z1);
  if(u.hi-u.lo<.001&&v.hi-v.lo<.001)continue;
  cells.push({id:m.id,z0,z1,a,b,m,points:[[u.lo,u.yl,z0],[u.hi,u.yr,z0],[v.lo,v.yl,z1],[v.hi,v.yr,z1],[u.mid,u.ym,z0],[v.mid,v.ym,z1]]});
 }
 return cells;
}

/** Two advance/decision signs per travel direction, tied to the real joins. */
const approachCache=new WeakMap();
export function flyoverApproaches(plan){
 if(approachCache.has(plan))return approachCache.get(plan);
 const result=[-1,1].flatMap(travel=>{
  const edge=travel<0?plan.end:plan.start,side=travel<0?-plan.side:plan.side;
  return [{id:`${plan.id}:advance:${travel}`,z:edge-travel*90,side,travel,decision:false},
   {id:`${plan.id}:entry:${travel}`,z:edge+travel*64,side,travel,decision:true}];
 });
 approachCache.set(plan,result);return result;
}

/** Concrete piers only where they clear the road below. */
export function flyoverSupports(world,start,end){
 const supports=[];
 for(const cell of flyoverCells(world,start,end)){
  if(cell.z0%32!==0||cell.m.rise<3)continue;
  for(const i of [0,1]){
   const [x,y,z]=cell.points[i],road=world.roadCenter(z);
   if(Math.abs(x-road)<world.roadHalfWidth(z)+2.5)continue;
   const ground=world.groundHeightAt(x,z),top=y-.48,height=top-ground;
   if(height<1.2)continue;
   supports.push({x,y:ground+height/2,z,height});
  }
 }
 return supports;
}
