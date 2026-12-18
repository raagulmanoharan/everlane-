import {REVISION} from 'three';
import {AttributeType} from 'three/src/renderers/common/Constants.js';

// Three r187 normally creates all vertex buffers in the first draw. Use the
// same cache and disposal listener to stage immutable, non-indexed skyline
// attributes as they are completed. No extra draw, GPU fence or second copy.
// Fall back to first-draw upload if the renderer contract changes.
export function createSceneryUpload(renderer){
 const cache=renderer?._geometries;
 if(REVISION!=='187'||!renderer?.backend?.isWebGPUBackend||
    typeof cache?.initGeometry!=='function'||typeof cache.has!=='function'||
    typeof cache.updateAttribute!=='function')return null;
 return (geometry,attribute)=>{
  if(!cache.has(geometry))cache.initGeometry(geometry);
  cache.updateAttribute(attribute,AttributeType.VERTEX);
 };
}
