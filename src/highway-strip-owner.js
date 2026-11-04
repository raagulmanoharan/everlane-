/** One resident owner for an entire longitudinal highway strip. County roads
 * move laterally, so the legacy fixed x=0 owner leaves detailed asphalt absent.
 * Geometry may extend outside its owner's tile; its own bounds handle culling. */
export function highwayStripOwner(world, z, size = world.size || 64) {
  let low = Infinity, high = -Infinity;
  for (const fraction of [-.5, -.25, 0, .25, .5]) {
    const station = z + size * fraction;
    if (!world.highwayActive(station)) continue;
    const x = world.roadCenter(station);
    low = Math.min(low, x); high = Math.max(high, x);
  }
  return low === Infinity ? null : Math.floor(((low + high) * .5 + size * .5) / size);
}
