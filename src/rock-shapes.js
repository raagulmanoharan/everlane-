import * as THREE from 'three';
// A small shared set of closed, faceted stones. Clipping coordinates preserves
// the original unit envelope and identical vertices along triangle boundaries.
export function createRockShape(index,subdivisions=1){
 const g=new THREE.IcosahedronGeometry(1,subdivisions),p=g.attributes.position;
 const forms=[[.85,.48,.92],[.65,.88,.76],[.96,.32,.65],[.74,.66,.98]],f=forms[index%forms.length];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const n=.90+.07*Math.sin(x*5+z*7+index*2)+.03*Math.sin(y*9-x*3);
  p.setXYZ(i,THREE.MathUtils.clamp(x*n,-f[0],f[0]),THREE.MathUtils.clamp(y*n,-.53,f[1])*.74,THREE.MathUtils.clamp(z*n,-f[2],f[2]));
 }
 g.computeVertexNormals();g.computeBoundingSphere();return g;
}
