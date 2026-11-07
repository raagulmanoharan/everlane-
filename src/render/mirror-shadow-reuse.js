/** Reuse current-pose shadows between mirror apertures, never across frames.
 * Native Three r187 checks LightShadow.autoUpdate/needsUpdate, not the legacy
 * renderer.shadowMap.autoUpdate flag. Each aperture has the same shadow layers.
 * The main camera keeps its ordinary update after this scope is restored.
 */
export function createMirrorShadowReuse(scene){
  const entries=[];
  // The game owns a fixed light pool; discover it once, outside the driving loop.
  scene.traverse(light=>{if(light.isLight&&light.shadow)entries.push({light,shadow:light.shadow,active:false,autoUpdate:false});});
  return {
    begin(){
      for(const entry of entries){
        entry.active=entry.light.castShadow;
        if(!entry.active)continue;
        const shadow=entry.shadow;entry.autoUpdate=shadow.autoUpdate;
        // A map left from the previous frame is not evidence that a light was
        // visible in this aperture. Leave its request pending until consumed.
        if(shadow.autoUpdate)shadow.needsUpdate=true;
      }
    },
    afterRender(){
      for(const {shadow,active}of entries){
        if(active&&shadow.map&&!shadow.needsUpdate)shadow.autoUpdate=false;
      }
    },
    end(){
      for(const entry of entries){
        if(entry.active)entry.shadow.autoUpdate=entry.autoUpdate;
        entry.active=false;
      }
    },
  };
}
