import {Box3} from 'three';

// Three's sphere can reach through the windscreen even when a wide, flat
// tile lies wholly behind it. Retain the sphere rejection, then test the
// tighter box before a draw enters any view's list (including mirrors).
export function fitStaticBounds(mesh,padding=1){
 const geometry=mesh.geometry;
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 const box=new Box3(),intersects=mesh.intersectsFrustum;
 mesh.intersectsFrustum=function(frustum){
  if(!intersects.call(this,frustum))return false;
  box.copy(this.geometry.boundingBox).applyMatrix4(this.matrixWorld);
  return frustum.intersectsBox(box.expandByScalar(padding));
 };
 return mesh;
}
