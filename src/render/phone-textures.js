import {TextureLoader} from 'three';
import {createTextureDelivery} from './texture-delivery.js';
import {loadPhoneScan} from './opening-scans.js';
import {phoneTextureURL} from './phone-levels.js';
export {phoneTextureURL};

export function createPhoneTextureDelivery(loader = new TextureLoader(),compact=false,protectDetail=false,desktop=false) {
  return createTextureDelivery({
    concurrency: compact?2:4,
    anisotropyLimit: 4,
    async loadOriginal(url, signal) {
      // The desktop fallback has fewer 3D trees. Forty-metre oaks
      // can fill the windshield at the first atlas handoff. Retain the
      // original 192px silhouettes there while keeping phone budgets.
      const native=desktop&&url==='/assets/forest-impostors.png';
      const level=native?url:phoneTextureURL(url,compact,protectDetail);
      try {
        return await loadPhoneScan(loader,level);
      } catch (error) {
        // Older offline caches can be missing one level after an upgrade.
        if ((!native&&level===url)||signal.aborted) throw error;
        const fallback=phoneTextureURL(url,compact);
        const normal=phoneTextureURL(url);
        return loader.loadAsync(level!==fallback?fallback:level===normal?url:normal);
      }
    }
  });
}
