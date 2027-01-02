// QA only. Freeze a real replay first. Visibility isolation and reversible
// height tuning never change roots, geometry, weather, time or streaming.
const sessions=new WeakMap();
export const GROUNDCOVER_REVIEW_LAYERS=Object.freeze(['base','near','native-grass','native-fern','native-shrub']);

export function groundcoverReviewLayer(node){
 if(!node.isMesh)return null;
 if(node.name?.startsWith('Ground cover individual blades '))return 'near';
 if(node.userData.grassPoolCapacity||[].concat(node.material||[]).some(m=>m.name==='Ground cover stand-in'))return 'base';
 if(node.userData.botanicalPlant){const match=/^EZ understory (grass|fern|shrub):/.exec(node.name);if(match)return 'native-'+match[1];}
 return null;
}
function effectiveVisibility(node){for(let n=node;n;n=n.parent)if(!n.visible)return false;return true;}
function restore(session,{finish=false}={}){
 for(const record of session.records){
  record.node.visible=record.visible;
  if(record.matrices){record.node.instanceMatrix.array.set(record.matrices);record.node.instanceMatrix.needsUpdate=true;record.node.boundingSphere=record.boundsObject;if(record.bounds)record.node.boundingSphere.copy(record.bounds);}
 }
 if(session.baseUniform)session.baseUniform.value=.75;
 if(finish)for(const saved of session.materials||[])saved.uniform.value=saved.value;
}
function installBaseTuning(session){
 if(session.baseUniform)return;
 session.materials=[];
 const materials=new Set(session.records.filter(r=>r.layer==='base').flatMap(r=>[].concat(r.node.material||[])));
 for(const material of materials){
  const uniform=material.userData.grassBaseNear;if(!uniform)throw Error('Native grass height control is unavailable');
  session.materials.push({uniform,value:uniform.value});
 }
 session.baseUniform={get value(){return session.materials[0]?.uniform.value??.75;},set value(v){for(const {uniform}of session.materials)uniform.value=v;}};

}

/** Lazy main hook:
 * groundcoverLayers: async options => {
 *   const {reviewGroundcoverLayers}=await import('./qa-groundcover-layers.js');
 *   return reviewGroundcoverLayers(scene,post,options);
 * }
 * After each replay: {reset:true}. Each {hide:['base']} restores the original
 * state before removing only that layer. Finish with {restore:true}.
 */
export function reviewGroundcoverLayers(scene,post,{hide=[],reset=false,restore:finish=false,baseNear,nearHeight}={}){
 if(!Array.isArray(hide)||hide.some(name=>!GROUNDCOVER_REVIEW_LAYERS.includes(name)))throw Error('Unknown ground-cover review layer');
 if(baseNear!==undefined&&(!Number.isFinite(baseNear)||baseNear<.1||baseNear>1))throw Error('QA base near scale must be in .1–1');
 if(nearHeight!==undefined&&(!Number.isFinite(nearHeight)||nearHeight<.5||nearHeight>3))throw Error('QA near blade scale must be in .5–3');
 let session=sessions.get(scene);
 if(reset&&session){restore(session,{finish:true});sessions.delete(scene);session=null;}
 if(!session){
  const records=[];
  scene.traverse(node=>{const layer=groundcoverReviewLayer(node);if(layer)records.push({node,layer,visible:node.visible,effectivelyVisible:effectiveVisibility(node),...(layer==='near'?{matrices:node.instanceMatrix.array.slice(),bounds:node.boundingSphere?.clone(),boundsObject:node.boundingSphere}:{} )});});
  session={records};sessions.set(scene,session);
 }
 restore(session,{finish});
 if(!finish){
  for(const record of session.records){
   if(hide.includes(record.layer))record.node.visible=false;
   if(record.matrices&&nearHeight!==undefined){
    // Scaling the actual instance Y axis feeds the production inverse-transpose
    // lighting/snow normal transform too. Roots and XZ axes remain unchanged.
    const array=record.node.instanceMatrix.array;
    for(let i=0;i<record.node.count;i++)for(let k=4;k<7;k++)array[i*16+k]=record.matrices[i*16+k]*nearHeight;
    record.node.instanceMatrix.needsUpdate=true;record.node.computeBoundingSphere();
   }
  }
  if(baseNear!==undefined){installBaseTuning(session);session.baseUniform.value=baseNear;}
 }
 // Intentionally no world update, clock advancement, exposure or light override.
 post.render(0);
 const categories=Object.fromEntries(GROUNDCOVER_REVIEW_LAYERS.map(layer=>[layer,{meshes:0,originalVisibleMeshes:0,visibleMeshes:0,originalInstances:0,visibleInstances:0}]));
 const nodes=session.records.map(({node,layer,visible,effectivelyVisible})=>{
  const shown=effectiveVisibility(node),instances=node.isInstancedMesh?node.count:1,c=categories[layer];
  c.meshes++;if(effectivelyVisible){c.originalVisibleMeshes++;c.originalInstances+=instances;}if(shown){c.visibleMeshes++;c.visibleInstances+=instances;}
  return {layer,name:node.name,materials:[].concat(node.material||[]).map(m=>m.name),instances,originalVisible:visible,originalEffectiveVisible:effectivelyVisible,visible:node.visible,effectiveVisible:shown};
 });
 if(finish)sessions.delete(scene);
 return {kind:'Actual-scene vegetation isolation/tuning; diagnostic only',hidden:finish?[]:hide,restored:finish,tuning:{baseNear:finish?.75:baseNear??.75,nearHeight:finish?1:nearHeight??1},categories,nodes,limitations:'Counts are scene visibility, not camera-frustum or opaque-pixel coverage. Parameter controls are diagnostic, not production acceptance frames.'};
}
