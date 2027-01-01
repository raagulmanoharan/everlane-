// Kick off the engine's module graph alongside CSS, only on a supported
// client. The entry continuation shows the app before main measures it.
export let layoutReady;
export function prepareLayout(mobile){
 return layoutReady=Promise.all([import('../style.css'),mobile&&import('./phone-layout.css')]);
}
