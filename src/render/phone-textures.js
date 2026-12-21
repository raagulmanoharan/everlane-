import {TextureLoader} from 'three';
import phoneTextures from './phone-textures.json' with {type:'json'};
import {createTextureDelivery} from './texture-delivery.js';

// Small, prefiltered levels from the same materials. Keep material-owned
// Texture identities intact and stream only the level the phone needs.
const levels = new Set(phoneTextures);
export function phoneTextureURL(url,compact=false,protectDetail=false) {
  if(!levels.has(url))return url;
  const file=url.slice('/assets/'.length);
  // Spend the extra texels where detail stays in view from the driver's
  // seat. The other materials retain compact assets even on a clean start.
  const priority=protectDetail&&/^(road-pbr\/drive\/(color|normal)\.webp|forest-impostors\.png|rock-face\.jpg)/.test(file);
  const small=compact&&!priority&&!/^(sky\/|mere-county)/.test(file);
  return '/assets/phone/'+(small?'compact/':'')+file+'.webp';
}

export function createPhoneTextureDelivery(loader = new TextureLoader(),compact=false,protectDetail=false) {
  return createTextureDelivery({
    concurrency: compact?2:4,
    anisotropyLimit: 4,
    async loadOriginal(url, signal) {
      const level = phoneTextureURL(url,compact,protectDetail);
      try {
        return await loader.loadAsync(level);
      } catch (error) {
        // Older offline caches can be missing one level after an upgrade.
        if (level === url || signal.aborted) throw error;
        const fallback=phoneTextureURL(url,compact);
        const normal=phoneTextureURL(url);
        return loader.loadAsync(level!==fallback?fallback:level===normal?url:normal);
      }
    }
  });
}
