import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRegions } from '../src/regions.js';
import { createRoute } from '../src/route.js';
import { createSettlementLots } from '../src/settlements.js';
import { BuildingKit } from '../src/buildings.js';

const seed = 12041981, route = createRoute(seed), regions = createRegions(seed);
const villages = regions.villageCentersNear(-50000, 50000);
assert(villages.length > 8);
let lotsTested = 0, minimumClearance = Infinity, minimumLotGap = Infinity;
const types = new Set(), variants = new Set(), floors = new Set();
const corners = (lot, box) => {
  const [cx, cy, cz] = box.center, [hx, hy, hz] = box.halfExtents;
  const c = Math.cos(lot.angle), s = Math.sin(lot.angle), result = [];
  for (const x of [cx - hx, cx + hx]) for (const z of [cz - hz, cz + hz]) result.push({ x: lot.x + x * c + z * s, z: lot.z - x * s + z * c });
  return result;
};
for (const village of villages) {
  const lots = createSettlementLots(village, seed, route.center, route.height);
  assert(lots.length >= 10 && lots.length <= (lots[0].fogTown?16:20));assert(lots.filter(l=>l.residentialRow).length<=8);
  assert.deepEqual(lots, createSettlementLots(village, seed, route.center, route.height));
  assert.equal(lots.filter(l => l.type === 'shop').length, 1);
  assert.equal(lots.filter(l => l.type === 'hall').length, 1, 'each village has a civic landmark');
  const hall=lots.find(l=>l.type==='hall'),shop=lots.find(l=>l.type==='shop');assert(hall.commons,'hall must front a shared public space');assert.equal(hall.side,shop.side);assert(Math.abs(hall.routeZ-shop.routeZ)<40);assert(hall.offset-hall.depth/2>hall.commons.far);assert(lots.filter(l=>l.side!==hall.side&&Math.abs(l.routeZ-village.z)<25).length>=2,'opposing frontage encloses the center');
  assert(hall.commons.far+1<=32,'the grass exclusion broad phase must include the entire civic forecourt');
  assert.equal(new Set(lots.map(l => l.id)).size, lots.length);
  for (const lot of lots) {
    types.add(lot.type); variants.add(lot.variant); floors.add(lot.floors); lotsTested++;
    assert.equal(lot.y, route.height(lot.routeZ) + .12);
    assert(Math.abs(lot.routeZ - village.z) < village.radius);
    assert(lot.far > lot.near && lot.offset > 10 && lot.accessHalfWidth >= 2.8);
    assert(lot.colliders.length >= 2);
    for (const box of lot.colliders) for (const p of corners(lot, box)) {
      const clearance = Math.abs(p.x - route.center(p.z));
      minimumClearance = Math.min(minimumClearance, clearance);
      assert(clearance > 8.1, 'village structure must clear the 16.2 m carriageway');
    }
    // Foundation/paving lots, tested in road-progress intervals on each side.
    for (const other of lots) if (other.id !== lot.id && other.side === lot.side && (other.residentialRow||0)===(lot.residentialRow||0)) {
      const gap = Math.abs(other.routeZ - lot.routeZ) - lot.lotHalfWidth - other.lotHalfWidth;
      minimumLotGap = Math.min(minimumLotGap, gap);
      assert(gap > (lot.fogTown?1.5:8), 'plots must retain a clear gap');
    }
  }
}
assert.deepEqual([...types].sort(), ['barn', 'cottage', 'hall', 'shop']);
assert.equal(variants.size, 3);assert(floors.has(1)&&floors.has(3)&&floors.has(6)&&Math.max(...floors)>=9,'skyline must range from homes to tall town anchors');
assert(Math.max(...floors)<=11,'town height budget must remain bounded');
assert.notDeepEqual(createSettlementLots(villages[0], seed, route.center, route.height), createSettlementLots(villages[0], seed + 1, route.center, route.height));

// Geometry construction is independent of WebGL. A canvas stub is enough to
// exercise all building variants and validate their buffers and resource owners.
const noop = () => {}, context = new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => context }) };
const stone = new THREE.Texture(), asphalt = new THREE.Texture(), kit = new BuildingKit({ stoneTexture: stone, asphaltTexture: asphalt });
let meshesTested = 0, maxDraws = 0;
for (const village of villages.slice(0, 5)) for (const lot of createSettlementLots(village, seed, route.center, route.height)) {
  const group = kit.create(lot); maxDraws = Math.max(maxDraws, group.children.length);
  assert(group.children.length <= 16, 'each lot should use a bounded shared material palette');
  assert.equal(group.userData.colliderBoxes, lot.colliders);
  for (const geometry of group.userData.ownedGeometries) {
    assert(geometry.index && geometry.index.count > 0);
    assert([...geometry.attributes.position.array].every(Number.isFinite));
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    assert(max.y < lot.height + 3);
    if(min.y<-.25){
      // The old limit predates the lower sill and damp decal planes. Only
      // those two known batches may extend below the standard footing.
      const material=group.children.find(o=>o.geometry===geometry)?.material;
      assert(lot.fogTown);
      if(material===kit.townDamp)assert(Math.abs(min.y+.71)<1e-6);
      else assert(kit.townWalls.includes(material)&&Math.abs(min.y+.285)<1e-6);
    }
    geometry.dispose(); meshesTested++;
  }
}
let borrowedDisposed = false; stone.addEventListener('dispose', () => { borrowedDisposed = true; });
kit.dispose(); assert(!borrowedDisposed, 'shared ground textures must not be disposed by buildings');
console.log(JSON.stringify({ passed: true, villages: villages.length, lotsTested, types: [...types], minimumClearance, minimumLotGap, meshesTested, maxDraws }, null, 2));
