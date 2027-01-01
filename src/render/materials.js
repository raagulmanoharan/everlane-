import {RoughLandscapeLight} from './diffuse-sky.js';
import {MeshStandardNodeMaterial as Standard,MeshPhysicalNodeMaterial as Physical} from 'three/webgpu';
import {configureMaterialPatina} from '../material-patina.js';

/** Owned world materials carry the same low-cost wear as the legacy renderer.
 * Material definitions stay local; third-party shader code is never patched. */
export class MeshStandardNodeMaterial extends Standard{
 constructor(parameters){super(parameters);configureMaterialPatina(this);}
}
export class MeshPhysicalNodeMaterial extends Physical{
 constructor(parameters){super(parameters);configureMaterialPatina(this);}
}

// Preserve a distinct type and cache key for the fitted sky shader.
export class LandscapeMaterial extends MeshStandardNodeMaterial{
 static get type(){return 'LandscapeMaterial';}
 setupEnvironment(){return null;}
 setupLightingModel(){return new RoughLandscapeLight();}
}
