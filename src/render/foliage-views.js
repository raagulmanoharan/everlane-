// Layer 1 is the driver's head. Keep trees, grass and distant detail separate
// so small mirror views can use the already-resident, matching forest cards.
export const NATIVE_TREE_LAYER=2;
export function detailedFoliageView(camera){camera.layers.enable(NATIVE_TREE_LAYER);}
export function foliageShadowView(camera){camera.layers.enable(1);camera.layers.enable(NATIVE_TREE_LAYER);}
export function proxyFoliageView(camera){camera.layers.disable(NATIVE_TREE_LAYER);camera.userData.foliageProxy=true;}
