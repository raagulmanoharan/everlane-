import assert from "node:assert/strict";
import fs from "node:fs";
import { connectedDrive, parentDrive } from "../tools/world/drive-path.mjs";
import { COUNTY } from "../src/county-config.js";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createPhysics } from "../src/physics.js";
import { readAtlas } from "../tools/world/read-atlas.mjs";
const atlas = readAtlas(),
  world = Object.assign(Object.create(World.prototype), {
    county: atlas,
    seed: atlas.manifest.seedNumber,
    route: createCountyRoute(atlas),
    size: 64,
  });
const config = JSON.parse(
  fs.readFileSync("public/assets/uploaded-car-surfaces.json"),
).vehicleConfig;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function edge(id, reverse = false) {
  const r = atlas.roads.get(id),
    p = [];
  for (let i = r.start; i < r.start + r.count; i++) {
    const a = i * 8;
    p.push({
      x: atlas.points[a],
      y: atlas.points[a + 1] + 0.055,
      z: atlas.points[a + 2],
      width: r.width,
      id,
    });
  }
  return reverse ? p.reverse() : p;
}
async function drive(name, path, targetSpeed = 5) {
  let length = 0;
  path = path
    .filter(
      (p, i, a) => !i || Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) > 0.03,
    )
    .map((p, i, a) => ({
      ...p,
      s: i ? (length += Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z)) : 0,
    }));
  const first = path[0],
    next = path[1],
    yaw = Math.atan2(-(next.x - first.x), -(next.z - first.z)),
    car = await createPhysics(world, first.x, first.z, config, {
      deferRecovery: true,
    });
  const report = {
    name,
    length,
    completed: false,
    maxError: 0,
    recoveries: 0,
    trace: [],
  };
  try {
    car.body.setTranslation({ x: first.x, y: first.y + 1.2, z: first.z }, true);
    car.body.setRotation(
      { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
      true,
    );
    for (let i = 0; i < 120; i++) car.step(1 / 60, new Set());
    car.collisionStreaming.maxSliceMs = 0;
    car.collisionStreaming.emergencyBuilds = 0;
    let progress = 0,
      lastAdvance = 0,
      farthest = 0,
      index = 1;
    for (let step = 0; step < (length / 4) * 60 * 2 + 1200; step++) {
      const p = car.body.translation();
      while (index < path.length - 1 && path[index].s < progress - 10) index++;
      let near = null;
      for (
        let i = index;
        i < path.length && path[i - 1].s < progress + 35;
        i++
      ) {
        const a = path[i - 1],
          b = path[i],
          dx = b.x - a.x,
          dz = b.z - a.z,
          t = clamp(
            ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz),
            0,
            1,
          ),
          x = a.x + dx * t,
          z = a.z + dz * t,
          d = Math.hypot(p.x - x, p.z - z);
        if (!near || d < near.d)
          near = {
            d,
            s: a.s + (b.s - a.s) * t,
            y: a.y + (b.y - a.y) * t,
            width: Math.min(a.width, b.width),
          };
      }
      assert(near, `${name} lost path`);
      progress = near.s;
      report.maxError = Math.max(report.maxError, near.d);
      if (step % 60 === 0)
        report.trace.push({
          step,
          p: { ...p },
          progress,
          error: near.d,
          speed: car.speed(),
          q: { ...car.body.rotation() },
        });
      if (progress > farthest + 0.25) {
        farthest = progress;
        lastAdvance = step;
      }
      assert(
        !car.recovery.pending && car.recovery.count === 0,
        `${name} reset at ${progress}: ${car.recovery.reason}`,
      );
      assert(
        near.d < near.width / 2 - 0.6,
        `${name} left road at ${progress}: ${near.d}`,
      );
      assert(
        p.y - near.y > 0.25 && p.y - near.y < 2.2,
        `${name} wrong road height at ${progress}: ${p.y - near.y}`,
      );
      assert(step - lastAdvance < 1000, `${name} stalled at ${progress}`);
      if (progress > length - 4) {
        report.completed = true;
        break;
      }
      const speed = Math.abs(car.speed()),
        look = 5.5 + speed * 0.4,
        targetS = progress + look;
      let aim = path.find((v) => v.s >= targetS) || path.at(-1),
        a = path[Math.max(0, path.indexOf(aim) - 1)],
        t = clamp((targetS - a.s) / (aim.s - a.s || 1), 0, 1);
      aim = { x: a.x + (aim.x - a.x) * t, z: a.z + (aim.z - a.z) * t };
      const q = car.body.rotation(),
        actual = Math.atan2(
          2 * (q.w * q.y + q.x * q.z),
          1 - 2 * (q.y * q.y + q.x * q.x),
        ),
        desired = Math.atan2(-(aim.x - p.x), -(aim.z - p.z)),
        turn = Math.atan2(
          Math.sin(desired - actual),
          Math.cos(desired - actual),
        ),
        limit = Math.min(
          1,
          Math.atan((2.91 * 6.8) / Math.max(1, speed * speed)) / 0.58,
        ),
        wheelbase = Math.abs(config.wheels[0].z - config.wheels[2].z);
      car.step(1 / 60, {
        gas: clamp((targetSpeed - speed) * 0.8 + 0.15, 0, 1),
        brake: clamp((speed - targetSpeed - 0.2) * 0.4, 0, 1),
        reverse: 0,
        handbrake: 0,
        steering: clamp(
          -Math.atan((2 * wheelbase * Math.sin(turn)) / look) / (0.58 * limit),
          -1,
          1,
        ),
      });
    }
    assert(report.completed, `${name} incomplete`);
    assert.equal(
      car.collisionStreaming.emergencyBuilds,
      0,
      "continuous travel must use staged collision updates",
    );
    report.collision = { ...car.collisionStreaming };
  } finally {
    fs.mkdirSync("artifacts/county", { recursive: true });
    fs.writeFileSync(
      "artifacts/county/drive-trace.json",
      JSON.stringify(report),
    );
    car.dispose();
  }
  console.log(JSON.stringify({ ...report, trace: undefined }));
  return report;
}
const crossing = atlas.roads.get("cross-1-3"),
  start = atlas.roads.get("ramp-1--1-1").connections[0].node,
  end = atlas.roads.get("ramp-1-1--1").connections[0].node;
const route = [
  ...connectedDrive(atlas, world, start, crossing.connections[0].node, {
    allowTrunk: false,
  }),
  ...edge("cross-1-3"),
  ...connectedDrive(atlas, world, crossing.connections.at(-1).node, end, {
    allowTrunk: false,
  }),
];
const results = [];
results.push(
  await drive(
    "curved interchange: entrance, bridge, exit at 40 km/h",
    route,
    40 / 3.6,
  ),
);
results.push(
  await drive(
    "curved interchange: return journey at 40 km/h",
    [...route].reverse(),
    40 / 3.6,
  ),
);
const remote = parentDrive(atlas, world, "belt--8-3"),
  middle = Math.floor(remote.length / 2);
results.push(
  await drive(
    "regional bends at 72 km/h",
    remote.slice(middle - 200, middle + 200),
    20,
  ),
);
for (const [name, endpoint, direction, row, side] of [
  ["north", COUNTY.trunk.maxZ, 1, 0, -1],
  ["south", COUNTY.trunk.minZ, -1, 5, 1],
]) {
  const trunk = [];
  for (let distance = 200; distance >= 0; distance -= 4) {
    const z = endpoint - direction * distance;
    trunk.push({
      x: world.roadCenter(z),
      y: world.roadHeight(z) + 0.055,
      z,
      width: world.roadHalfWidth(z) * 2,
      id: "trunk",
    });
  }
  const turn = connectedDrive(
    atlas,
    world,
    `terminal-${row}`,
    `j${row}:${side * 8}`,
    { allowTrunk: false },
  );
  results.push(
    await drive(
      `${name} terminal sweeping fork`,
      [...trunk, ...turn.slice(0, 125)],
      9,
    ),
  );
}
for (const [name, parent, x, z] of [
  ["Bracken inlet bridge", "belt--24-2", -22101, -12600],
  ["Black Fell viaduct", "belt-24-3", 25350, -27000],
  ["reservoir shore route", "detour-4-1", 16300, -49968],
]) {
  const all = parentDrive(atlas, world, parent);
  let closest = 0,
    best = Infinity;
  all.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) {
      best = d;
      closest = i;
    }
  });
  results.push(
    await drive(
      name,
      all.slice(
        Math.max(0, closest - 150),
        Math.min(all.length, closest + 150),
      ),
      10,
    ),
  );
}
const countryApproach = parentDrive(atlas, world, "detour-2--1").slice(-80);
const countryTurn = connectedDrive(
  atlas,
  world,
  "bracken-country-fork/arm-2",
  "bracken-country-fork/arm-1",
  { allowTrunk: false },
);
const onward = atlas.manifest.roads.filter(
  (r) =>
    r.parent === "belt--24-2" &&
    r.connections.some((n) => n.node === "bracken-country-fork/arm-1"),
);
const incoming = countryTurn.at(-1),
  previous = countryTurn.at(-2);
const countryExit = onward
  .map((r) =>
    edge(r.id, r.connections[0].node !== "bracken-country-fork/arm-1"),
  )
  .find(
    (p) =>
      (p[1].x - p[0].x) * (incoming.x - previous.x) +
        (p[1].z - p[0].z) * (incoming.z - previous.z) >
      0,
  )
  .slice(0, 80);
results.push(
  await drive(
    "countryside Y fork through the turn",
    [...countryApproach, ...countryTurn, ...countryExit],
    10,
  ),
);
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/driving.json",
  JSON.stringify({ passed: true, results }, null, 2),
);
