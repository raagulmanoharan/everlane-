import * as THREE from 'three';

/** Reuse the scanned asphalt/soil maps and weather uniforms. One extra shared
 * material only for worn road tails and muddy pull-offs, no texture generation. */
export function createRoadFinishMaterial(world){
 const source=world.branchMaterial||world.roadMaterial||world.pavements.asphalt,material=source.clone();
 material.userData.roadFinish=true;
 return material;
}

/** Ground-following irregular fan; the outside ring fades into existing soil.
 * Bounds fit the existing pull-off reservation and retain its driving access. */
export function createMuddyPullOff(world,x,z,width,depth,ox=0,oz=0,angle=0){
 const positions=[],uv=[],finish=[],indices=[],segments=24,rings=4;
 const push=(px,pz,coverage)=>{positions.push(px-ox,world.groundHeightAt(px,pz)+.025,pz-oz);uv.push(px/3.8,pz/3.8);finish.push(1,coverage);};
 push(x,z,1);
 for(let ring=1;ring<=rings;ring++)for(let i=0;i<segments;i++){
  const a=i/segments*Math.PI*2,t=ring/rings,r=(.91+.05*Math.sin(a*3+x*.07)+.04*Math.sin(a*7+z*.09))*t;
  const dx=Math.cos(a)*width/2*r,dz=Math.sin(a)*depth/2*r;
  push(x+dx*Math.cos(angle)+dz*Math.sin(angle),z-dx*Math.sin(angle)+dz*Math.cos(angle),ring===rings?0:ring===rings-1?.85:1);
 }
 for(let i=0;i<segments;i++)indices.push(0,1+(i+1)%segments,1+i);
 for(let ring=1;ring<rings;ring++)for(let i=0;i<segments;i++){
  const a=1+(ring-1)*segments+i,b=1+(ring-1)*segments+(i+1)%segments,c=a+segments,d=b+segments;
  indices.push(a,b,c,b,d,c);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('roadFinish',new THREE.Float32BufferAttribute(finish,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
