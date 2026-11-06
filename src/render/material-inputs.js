import {Fn,materialReference,texture,vec3,vec4,float,normalView,normalMap,bumpMap} from 'three/tsl';

// r187's shadow override evaluates colorNode alpha with a generic NodeMaterial.
// MaterialReferenceNode otherwise reads that override's nonexistent paint/map.
// This adapter is deliberately isolated and revision-pinned; it also preserves
// per-object material clones instead of closing over their original material.
export function sourceReference(property,type){
  const node=materialReference(property,type);
  node.updateReference=state=>node.reference=state.renderer._currentSourceMaterial||state.material;
  return node;
}
export const sourceMaterial=builder=>builder.renderer._currentSourceMaterial||builder.context.material||builder.material;
export const sourceColor=Fn((_,builder)=>{
  const m=sourceMaterial(builder),color=m.color?sourceReference('color','color'):vec3(1);
  return m.map?vec4(color,1).mul(texture(m.map)):vec4(color,1);
})();
export const sourceOpacity=Fn((_,builder)=>{const m=sourceMaterial(builder);return sourceReference('opacity','float').mul(m.alphaMap?texture(m.alphaMap).g:1);})();
export const sourceRoughness=Fn((_,builder)=>{const m=sourceMaterial(builder);return m.roughness===undefined?float(1):sourceReference('roughness','float').mul(m.roughnessMap?texture(m.roughnessMap).g:1);})();
export const sourceMetalness=Fn((_,builder)=>{const m=sourceMaterial(builder);return m.metalness===undefined?float(0):sourceReference('metalness','float').mul(m.metalnessMap?texture(m.metalnessMap).b:1);})();
export const sourceNormal=Fn((_,builder)=>{const m=sourceMaterial(builder);return m.normalMap?normalMap(texture(m.normalMap),sourceReference('normalScale','vec2')):m.bumpMap?bumpMap(texture(m.bumpMap).r,sourceReference('bumpScale','float')):normalView;})();
export const sourceClearcoat=Fn((_,builder)=>{const m=sourceMaterial(builder);return m.clearcoat===undefined?float(0):sourceReference('clearcoat','float').mul(m.clearcoatMap?texture(m.clearcoatMap).r:1);})();
export const sourceClearcoatRoughness=Fn((_,builder)=>{const m=sourceMaterial(builder);return m.clearcoatRoughness===undefined?float(0):sourceReference('clearcoatRoughness','float').mul(m.clearcoatRoughnessMap?texture(m.clearcoatRoughnessMap).g:1);})();
export const sourceClearcoatNormal=Fn((_,builder)=>{const m=sourceMaterial(builder);return m.clearcoatNormalMap?normalMap(texture(m.clearcoatNormalMap),sourceReference('clearcoatNormalScale','vec2')):normalView;})();
