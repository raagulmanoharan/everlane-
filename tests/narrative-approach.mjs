// Continuous sampling of the real station chart, without a renderer, a body
// or a passenger model. This checks eligibility, not braking or sight lines.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {routePoints, parentDrive} from '../tools/world/drive-path.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {createDirector} from '../src/narrative/director.js';
import {brakingDistance, roadStation} from '../src/narrative/turnouts.js';

const county = readAtlas();
const world = Object.assign(Object.create(World.prototype), {
  county, size: 64, seed: county.manifest.seedNumber, route: createCountyRoute(county)
});
const coast = parentDrive(county, world, 'greywater-coast');
// A saved drive may resume anywhere down the approach, including just
// before a turnout. Also check the road behind the start after a U-turn.
{
  const places = createPlaces({world});
  let checks = 0;
  for (const [from, to, direction] of [[776, 72, -1], [590, 875, 1]]) {
    for (const speed of [2, 12, 18, 23]) {
      for (let i = from; i !== to + direction; i += direction) {
        const position = roadStation(county, 'coast-feeder-88', i, direction, 1.7);
        const frame = {dt:.25, position, heading:position.yaw, speed};
        const {firstBay} = places.update(frame);
        assert.ok(firstBay?.roles.includes('photographer'), 'no safe bay at ' + i + ', ' + speed);
        assert.ok(firstBay.distance > brakingDistance(speed) && firstBay.ahead > 0);
        assert.equal(firstBay.direction, direction);
        checks++;
      }
    }
  }
  console.log('Headland station and speed checks', checks);
  places.dispose();
}
for (const fork of [1, 0]) {
  const path = [
    ...routePoints(county, world, 'coast-feeder-88', true).slice(-777),
    ...routePoints(county, world, `coast:88/turn-${fork}-2`, true),
    ...(fork ? coast.slice(coast.findIndex(p => p.id === 'greywater-coast/part-88-2'))
      : coast.slice(0, coast.findLastIndex(p => p.id === 'greywater-coast/part-87-1') + 1).reverse())
  ];

  for (const speed of [12, 18, 23]) {
    let now = 0, lowered, revealed, offered, candidate, first;
    const lines = [];
    const places = createPlaces({world});
    const director = createDirector({
      sound: {say: line => lines.push(line.id), cancel() {}},
      passenger: {update(frame) {
        if (!frame.offer) return {phase: 'idle'};
        const {id, site} = frame.offer;
        assert.equal(id, 'photographer');
        // Simulate unavailable models along Headland Approach. An unseen
        // offer must leave both the coastal window and later bays intact.
        if (site.road === 'coast-feeder-88') {
          if (!first) {
            assert.deepEqual(lines, []);
            assert.deepEqual(director.roadsideHint, {x: site.x, z: site.z});
            first = {id: site.id, distance: site.distance, time: now};
          }
          return {phase: 'missed'};
        }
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
    assert.ok(first && first.time >= 45 && first.time < 45.1);
    assert.equal(first.id, 'headland-' + ({12:691,18:656,23:627})[speed]);
    assert.ok(first.distance > Math.max(118, 3 * speed + speed * speed / 9));
    assert.deepEqual(lines, ['W01', 'W02']);
    assert.ok(lowered + 3 < revealed, 'window finishes opening before the approach ends');
    assert.ok(offered && offered.time >= 360 && offered.time >= lowered + 240);
    assert.equal(offered.id, candidate, 'first quiet eligible bay');
    assert.equal(offered.id, (fork ? {12:'black-rock',18:'north-inlet',23:'west-point'}
      : {12:'tideline',18:'ebb',23:'afterglow'})[speed]);
    assert.ok(offered.time < lowered + 280, 'no long stretch of empty bays after the window');
    assert.ok(offered.distance > Math.max(118, 3 * speed + speed * speed / 9));
    console.log('Chart sample', {fork, speed, first, lowered, revealed, offered});
    director.dispose();
    places.dispose();
  }
}
