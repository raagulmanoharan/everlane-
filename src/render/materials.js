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
