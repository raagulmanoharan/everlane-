/** Compare effective caster membership, not just the cameras' layer numbers.
 * Group layer masks do not hide their children, but visibility does. Checking
 * all visible castShadow objects is conservative for non-renderable objects.
 */
export function shadowCasterLayersMatch(root,a,b){
  if(a===b)return true;
  function visit(object,autoLevel=false){
    if(object.visible===false&&!autoLevel)return true;
    if(object.castShadow&&!!(object.layers.mask&a)!==!!(object.layers.mask&b))return false;
    // Rendering the shadow camera may activate a level hidden by the last
    // mirror camera. Treat every automatic level as a possible caster; an
    // actually hidden LOD ancestor still excludes its complete subtree.
    const levels=object.isLOD&&object.autoUpdate?object.levels:null;
    for(const child of object.children)if(!visit(child,!!levels?.some(level=>level.object===child)))return false;
    return true;
  }
  return visit(root);
}
const effectiveMask=(shadow,camera)=>
  (shadow.camera.layers.mask&0xFFFFFFFE)===0?camera.layers.mask:shadow.camera.layers.mask;

/** Reuse current-pose shadows between view submissions, never across frames.
 * Native Three r187 checks LightShadow.autoUpdate/needsUpdate, not the legacy
 * renderer.shadowMap.autoUpdate flag. Each aperture has the same shadow layers.
 * Main-view reuse is explicitly scoped and requires the same visible casters.
 * An ordinary one-argument mirror update still restores before the main view.
 */
export function createMirrorShadowReuse(scene){
  const entries=[];let initialized=false;
  // The cockpit loads concurrently with the county. Its mirrors can exist
  // before Environment creates the sun. Discover the fixed pool at the first
  // rendered frame, after world initialization, not at cockpit construction.
  function initialize(){
    if(initialized)return;initialized=true;
    scene.traverse(light=>{if(light.isLight&&light.shadow)entries.push({light,shadow:light.shadow,active:false,autoUpdate:false,pending:false,consumed:false,mask:0});});
  }
  return {
    begin(){
      initialize();
      for(const entry of entries){
        entry.active=entry.light.castShadow;
        if(!entry.active)continue;
        const shadow=entry.shadow;entry.autoUpdate=shadow.autoUpdate;
        entry.pending=shadow.needsUpdate||shadow.autoUpdate;entry.consumed=false;
        // A map left from the previous frame is not evidence that a light was
        // visible in this aperture. Leave its request pending until consumed.
        if(shadow.autoUpdate)shadow.needsUpdate=true;
      }
    },
    afterRender(camera){
      for(const entry of entries){
        const {shadow,active}=entry;
        if(active&&shadow.map&&!shadow.needsUpdate){
          if(entry.pending){entry.pending=false;entry.consumed=true;entry.mask=camera?effectiveMask(shadow,camera):null;}
          shadow.autoUpdate=false;
        }
      }
    },
    beforeMain(camera){
      const matches=new Map();
      for(const entry of entries){
        if(!entry.active)continue;
        const {shadow}=entry;shadow.autoUpdate=entry.autoUpdate;
        if(!entry.autoUpdate||!entry.consumed||entry.mask===null)continue;
        const mainMask=effectiveMask(shadow,camera),key=entry.mask+':'+mainMask;
        if(!matches.has(key))matches.set(key,shadowCasterLayersMatch(scene,entry.mask,mainMask));
        if(matches.get(key))shadow.autoUpdate=false;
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
