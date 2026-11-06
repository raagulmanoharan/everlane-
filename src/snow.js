import {applySnow} from './render/surface-nodes.js';
/** Shared seasonal cover applied after all weathering in the surface stack. */
export function configureSnowMaterial(material,snowUniform){
 if(!material||!snowUniform||material.userData.seasonalSnow)return;
 applySnow(material,snowUniform);material.userData.seasonalSnow=true;
}
