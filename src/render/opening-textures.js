/** Queue the shared opening textures while CPU terrain construction is still
 * running. initTexture only uploads/mipmaps; it never renders or switches the
 * active target. The normal completed-first-frame fence still gates entry. */
export async function warmOpeningTextures(renderer,world,{yieldTask=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))}={}){
 const textures=new Set([
  world.roadPBR?.color,world.roadPBR?.normal,world.roadPBR?.surface,
  world.grassTexture,world.asphaltTexture,world.forestTexture,
  world.botanicalSoilTexture,world.botanicalSoilNormal,
  world.rockTexture,world.stoneTexture,world.gravelTexture,world.grass?.material?.map,
 ]);
 let uploaded=0;
 for(const texture of textures){
  if(!texture?.isTexture)continue;
  renderer.initTexture(texture);uploaded++;
  await yieldTask();
 }
 return {uploaded};
}
