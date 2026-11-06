// Inspect explicit native graph bindings without pretending to compile a shader.
// Builder-dependent Fn branches still require the real WebGPU browser gates.
export function materialNodes(material){
 const seen=new Set();
 function visit(node){if(!node?.isNode||seen.has(node))return;seen.add(node);for(const child of node.getChildren())visit(child);}
 for(const value of Object.values(material))visit(value);
 return [...seen];
}
export const usesReference=(material,object)=>materialNodes(material).some(node=>node.object===object);
export const nodeTextures=material=>new Set(materialNodes(material).map(n=>n.value).filter(t=>t?.isTexture));
