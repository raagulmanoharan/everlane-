import {applyStructuralSampling} from './render/surface-nodes.js';
/** Coherent world-metre mapping for homogeneous concrete/plaster only. */
export function configureStructuralSampling(material,options={}){
 if(material.userData.structuralSampling)return material;
 applyStructuralSampling(material,options);material.userData.structuralSampling={metresPerTile:options.metresPerTile??3.2};return material;
}
