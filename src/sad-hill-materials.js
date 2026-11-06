import {valleyTrack} from './render/track-nodes.js';

/** Alpha-cut loose margins retain the original physical route clearance. */
export function configureValleyTrack(material,wetness,options={}){
 material.defines={...material.defines,PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1};
 valleyTrack(material,wetness,options);
}
