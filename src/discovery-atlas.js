import * as THREE from 'three';
export const ATLAS_COLUMNS=4,ATLAS_ROWS=6,ATLAS_TILES=24;
// Inset by more than the printed dividers to keep neighboring panels out of mips.
export function posterGeometry(width,height,index){
 const tile=((Math.floor(index)%24)+24)%24,column=tile%4,row=Math.floor(tile/4),pad=.003;
 const geometry=new THREE.PlaneGeometry(width,height),uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,column/4+pad+uv.getX(i)*(1/4-2*pad),1-(row+1)/6+pad+uv.getY(i)*(1/6-2*pad));
 return geometry;
}
export function createDiscoveryArt(texture){
 texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.colorSpace=THREE.SRGBColorSpace;
 return new THREE.MeshStandardMaterial({map:texture,roughness:.94,metalness:0,color:0xbfc4b4,side:THREE.DoubleSide});
}
