import {TextureLoader} from 'three';
import phoneTextures from './phone-textures.json' with {type:'json'};
import {createTextureDelivery} from './texture-delivery.js';

// Small, prefiltered levels from the same materials. Keep material-owned
// Texture identities intact and stream only the level the phone needs.
const levels = new Set(phoneTextures);
export function phoneTextureURL(url) {
  return levels.has(url) ? '/assets/phone/' + url.slice('/assets/'.length) + '.webp' : url;
}

export function createPhoneTextureDelivery(loader = new TextureLoader()) {
  return createTextureDelivery({
    concurrency: 4,
    anisotropyLimit: 4,
    async loadOriginal(url, signal) {
      const level = phoneTextureURL(url);
      try {
        return await loader.loadAsync(level);
      } catch (error) {
        // Older offline caches can be missing one level after an upgrade.
        if (level === url || signal.aborted) throw error;
        return loader.loadAsync(url);
      }
    }
  });
}
