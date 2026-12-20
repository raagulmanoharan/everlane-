// Continuous sampling of the real station chart, without a renderer, a body
// or a passenger model. This checks eligibility, not braking or sight lines.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {routePoints, parentDrive} from '../tools/world/drive-path.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {createDirector} from '../src/narrative/director.js';

const county = readAtlas();
const world = Object.assign(Object.create(World.prototype), {
  county, size: 64, seed: county.manifest.seedNumber, route: createCountyRoute(county)
});
const coast = parentDrive(county, world, 'greywater-coast');
for (const fork of [1, 0]) {
  const path = [
    ...routePoints(county, world, 'coast-feeder-88', true).slice(-777),
    ...routePoints(county, world, `coast:88/turn-${fork}-2`, true),
    ...(fork ? coast.slice(coast.findIndex(p => p.id === 'greywater-coast/part-88-2'))
      : coast.slice(0, coast.findLastIndex(p => p.id === 'greywater-coast/part-87-1') + 1).reverse())
  ];

  for (const speed of [12, 18, 23]) {
    let now = 0, lowered, revealed, offered, candidate;
    const lines = [];
    const places = createPlaces({world});
    const director = createDirector({
      sound: {say: line => lines.push(line.id), cancel() {}},
      passenger: {update(frame) {
        if (!frame.offer) return {phase: 'idle'};
        const {id, site} = frame.offer;
        assert.equal(id, 'photographer');
        offered ??= {id: site.id, distance: site.distance, time: now};
        return {phase: 'waiting'};
      }},
      onEvent(type, data) {
        assert.equal(type, 'window');
        assert.equal(data.approach, 'coast-feeder-88');
        assert.equal(data.direction, -1);
        assert.equal(lowered, undefined);
        lowered = now;
      }
    });
    for (let i = 1; i < path.length && !offered && now < 1300; i++) {
      const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z;
      const distance = Math.hypot(dx, dz);
      if (!distance) continue;
      assert.ok(distance < 11, 'gap in simulated drive at '+a.id+' to '+b.id);
      const count = Math.ceil(distance / speed * 10), dt = distance / speed / count;
      for (let j = 0; j < count; j++) {
        const position = {x: a.x + j * dx / count, y: a.y + .9, z: a.z + j * dz / count};
        const frame = {dt, position, heading: Math.atan2(-dx, -dz), speed, active: true, input: true};
        frame.places = places.update(frame);
        if (lowered && !frame.places.seaApproach) revealed ??= now;
        if (lowered && now > lowered + 240 && frame.places.site) candidate ??= frame.places.site.id;
        director.update(frame);
        now += dt;
      }
    }
    assert.deepEqual(lines, ['W01', 'W02']);
    assert.ok(lowered + 3 < revealed, 'window finishes opening before the approach ends');
    assert.ok(offered && offered.time >= 360 && offered.time >= lowered + 240);
    assert.equal(offered.id, candidate, 'first quiet eligible bay');
    assert.equal(offered.id, (fork ? {12:'black-rock',18:'north-inlet',23:'west-point'}
      : {12:'tideline',18:'ebb',23:'afterglow'})[speed]);
    assert.ok(offered.time < lowered + 280, 'no long stretch of empty bays after the window');
    assert.ok(offered.distance > Math.max(118, 3 * speed + speed * speed / 9));
    console.log('Chart sample', {fork, speed, lowered, revealed, offered});
    director.dispose();
    places.dispose();
  }
}
