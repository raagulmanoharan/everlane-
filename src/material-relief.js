import {applyRelief,reliefProfiles} from './render/surface-nodes.js';
export const MATERIAL_RELIEF_KINDS=Object.freeze(Object.keys(reliefProfiles));
export function configureMaterialRelief(material,kind,wetness={value:0}){
 if(material.userData.surfaceRelief)return material;
 applyRelief(material,kind,wetness);material.userData.surfaceRelief=kind;return material;
}
