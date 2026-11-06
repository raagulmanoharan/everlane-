import {posterWear} from './render/detail-nodes.js';
import {MeshStandardNodeMaterial} from './render/materials.js';

import {configureMaterialRelief} from './material-relief.js';
import * as THREE from 'three';
import {wornSignFace} from './sign-wear.js';
export const ATLAS_COLUMNS=4,ATLAS_ROWS=6,ATLAS_TILES=ATLAS_COLUMNS*ATLAS_ROWS;
// Inset by more than the printed dividers to keep neighboring panels out of mips.
export function posterGeometry(width,height,index){
 const tile=((Math.floor(index)%ATLAS_TILES)+ATLAS_TILES)%ATLAS_TILES,column=tile%ATLAS_COLUMNS,row=Math.floor(tile/ATLAS_COLUMNS),pad=.003;
 const geometry=wornSignFace(width,height,tile+17),uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,column/ATLAS_COLUMNS+pad+uv.getX(i)*(1/ATLAS_COLUMNS-2*pad),1-(row+1)/ATLAS_ROWS+pad+uv.getY(i)*(1/ATLAS_ROWS-2*pad));
 return geometry;
}
export function createDiscoveryArt(texture){
 texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.colorSpace=THREE.SRGBColorSpace;
 const material=new MeshStandardNodeMaterial({map:texture,roughness:.94,metalness:0,color:0xbfc4b4,side:THREE.DoubleSide});
 posterWear(material,ATLAS_COLUMNS,ATLAS_ROWS);
 configureMaterialRelief(material,'print');
 return material;
}
