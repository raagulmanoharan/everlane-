// The static county heightfield moves in 32 m increments. Keep only the
// previously published 33x33 lattice. A one-cell advance needs 264 new
// heights instead of querying all 1,089 terrain vertices again.
export function* buildCollisionHeights(terrain,x,z,vertices,previous){
  const heights=terrain.county?new Float32Array(33*33):null;
  const reuse=heights&&previous?.atlas===terrain.county&&previous.seed===terrain.seed;
  const dx=reuse?(x-previous.x)/4:Infinity,dz=reuse?(z-previous.z)/4:Infinity;
  const aligned=Number.isInteger(dx)&&Number.isInteger(dz);
  for(let j=0;j<=32;j++)for(let i=0;i<=32;i++){
    const px=x-64+i*4,pz=z-64+j*4,a=i+dx,b=j+dz,k=j*33+i;
    const y=aligned&&a>=0&&a<33&&b>=0&&b<33?previous.heights[b*33+a]:terrain.heightAt(px,pz);
    vertices.push(px,y,pz);
    if(heights)heights[k]=y;
    if(k%8===7)yield;
  }
  return heights?{x,z,heights,atlas:terrain.county,seed:terrain.seed}:null;
}
