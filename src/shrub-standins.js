import * as THREE from 'three';

/** Bent, crossed cards keep volume from every driving direction. The 3D shrub
 * and these pre-rendered views share the same seed, dimensions and root. */
export function createShrubStandin(entry){
 const positions=[],uv=[],normals=[],indices=[];
 for(let view=0;view<3;view++){
  const a=view*Math.PI/3,c=Math.cos(a),s=Math.sin(a),base=positions.length/3;
  for(let row=0;row<3;row++)for(const side of [-1,1]){
   const t=row/2,x=side*entry.width/2;
   positions.push(x*c,entry.bottom+t*entry.height,-x*s);
   // Rounded crown normals prevent crossed cards reading as three flat panels.
   const n=new THREE.Vector3(side*c,.6,-side*s).normalize();normals.push(...n.toArray());
   uv.push((view+(side<0?.004:.996))/3,(5-entry.variant+.004+t*.992)/6);
  }
  for(let row=0;row<2;row++){const i=base+row*2;indices.push(i,i+1,i+3,i,i+3,i+2);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();g.boundingSphere.radius+=.8;return g;
}
