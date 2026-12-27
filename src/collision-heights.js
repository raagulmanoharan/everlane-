import {roadOnly,specialGround} from './road-corridor.js';

// Collision uses the same four-metre terrain samples and diagonals as before.
// Only cells reachable from a road need triangles. Keep two extra lattice
// intervals for the shoulder, body overhang and a full physics step.
const N=32,STEP=4,HALF=64,PAD=8;
export function collisionFootprint(world,x,z){
  if(!roadOnly(world)||specialGround(world,x,z,96))return null;
  const rows=new Uint32Array(N);
  let used=false;
  function mark(left,north,right,south){
    const i=Math.max(0,Math.floor((left-x+HALF-PAD)/STEP));
    const j=Math.max(0,Math.floor((north-z+HALF-PAD)/STEP));
    const u=Math.min(N-1,Math.floor((right-x+HALF+PAD)/STEP));
    const v=Math.min(N-1,Math.floor((south-z+HALF+PAD)/STEP));
    if(i>u||j>v)return;
    const bits=(-1<<i)&(0xffffffff>>>(N-1-u));
    for(let r=j;r<=v;r++)rows[r]|=bits;
    used=true;
  }
  // The north-south spine is stored separately from the county roads.
  for(let q=z-HALF-PAD;q<=z+HALF+PAD;q+=STEP){
    if(!world.highwayActive(q))continue;
    const a=world.county.trunkAt(q);
    mark(a.x-a.halfWidth-3,q,a.x+a.halfWidth+3,q);
  }
  return {
    add(cell){
      let l=Infinity,r=-Infinity,n=Infinity,s=-Infinity;
      for(const [u,,v] of cell.points){l=Math.min(l,u);r=Math.max(r,u);n=Math.min(n,v);s=Math.max(s,v);}
      if(cell.arrival)for(const [u,,v] of cell.arrival.points){
        l=Math.min(l,u);r=Math.max(r,u);n=Math.min(n,v);s=Math.max(s,v);
      }
      mark(l,n,r,s);
    },
    get active(){return used;},
    has(i,j){return i>=0&&i<N&&j>=0&&j<N&&!!(rows[j]&(1<<i));},
    // Exclude complete, inaccessible rock tiles before they can trigger
    // construction of a neighbouring forest just for root-stone collisions.
    touches(cx,cz,margin){
      if(!used)return true;
      const a=Math.max(0,Math.floor((cx-margin-x+HALF)/STEP)),b=Math.min(N-1,Math.floor((cx+margin-x+HALF)/STEP));
      if(a>b)return false;
      const mask=(-1<<a)&(0xffffffff>>>(N-1-b));
      const start=Math.max(0,Math.floor((cz-margin-z+HALF)/STEP)),end=Math.min(N-1,Math.floor((cz+margin-z+HALF)/STEP));
      for(let j=start;j<=end;j++)if(rows[j]&mask)return true;
      return false;
    }
  };
}

// Only a published grid is reusable. Missing samples in a sparse predecessor
// must be evaluated on a turn, never read as a zero-height trench.
export function* buildCollisionHeights(terrain,x,z,vertices,previous,footprint=null,faces=null){
  const heights=terrain.county?new Float32Array(33*33):null;
  const reuse=heights&&previous?.atlas===terrain.county&&previous.seed===terrain.seed;
  const dx=reuse?(x-previous.x)/4:Infinity,dz=reuse?(z-previous.z)/4:Infinity;
  const aligned=Number.isInteger(dx)&&Number.isInteger(dz);
  const sparse=footprint?.active;
  if(sparse)heights.fill(NaN);
  const indices=sparse?new Uint16Array(33*33):null;
  let samples=0;
  for(let j=0;j<=32;j++)for(let i=0;i<=32;i++){
    const k=j*33+i;
    if(sparse){
      // A vertex is needed if any of its four adjacent squares is present.
      if(!(i<32&&(footprint.has(i,j)||footprint.has(i,j-1)))&&
         !(i>0&&(footprint.has(i-1,j)||footprint.has(i-1,j-1))))continue;
      indices[k]=vertices.length/3;
    }
    const px=x-64+i*4,pz=z-64+j*4,a=i+dx,b=j+dz;
    let y=aligned&&a>=0&&a<33&&b>=0&&b<33?previous.heights[b*33+a]:NaN;
    if(!Number.isFinite(y)){y=terrain.heightAt(px,pz);samples++;}
    vertices.push(px,y,pz);
    if(heights)heights[k]=y;
    if((vertices.length/3)%8===0)yield;
  }
  if(faces)for(let j=0;j<32;j++)for(let i=0;i<32;i++){
    if(sparse&&!footprint.has(i,j))continue;
    const a=j*33+i,b=a+33;
    if(indices)faces.push(indices[a],indices[b],indices[a+1],indices[b],indices[b+1],indices[a+1]);
    else faces.push(a,b,a+1,b,b+1,a+1);
  }
  return heights?{x,z,heights,atlas:terrain.county,seed:terrain.seed,samples,triangles:(faces?.length||0)/3}:null;
}
