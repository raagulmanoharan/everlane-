import {applyAuthoredWeathering} from './render/surface-nodes.js';
/** Port of the existing inspected campus treatment; no new visual asset. */
export function configureAuthoredWeathering(material,kind,wetness){
 if(material.userData.authoredWeathering){
  if(material.userData.authoredWeathering!==kind)throw Error('Authored weathering profile already configured');
  return;
 }
 applyAuthoredWeathering(material,kind,wetness);material.userData.authoredWeathering=kind;
}
