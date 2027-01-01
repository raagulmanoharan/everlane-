// Single owner across the two dynamic imports. Empty on resumptions,
// story links, other cameras, unsupported devices and fallback launches.
export let firstBlock=null;
export function publishBlock(session){firstBlock=session;}
