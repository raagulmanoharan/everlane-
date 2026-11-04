import fs from "node:fs";
import { readAtlas } from "./world/read-atlas.mjs";
const a = readAtlas(),
  m = a.manifest;
const flyover = m.roads.filter(
  (r) => r.parent === "mere-city-crosstown-flyover",
);
const crossing = m.overpasses
  .filter((p) => p.parent === "mere-city-crosstown-flyover")
  .sort((a, b) => Math.abs(a.x + 8000) - Math.abs(b.x + 8000))[0];
let deck;
for (const r of flyover)
  for (let i = 0; i < r.count - 1; i++) {
    const p = (r.start + i) * 8,
      d = Math.hypot(a.points[p] - crossing.x, a.points[p + 2] - crossing.z);
    if (!deck || d < deck.d) deck = { id: r.id, station: i / (r.count - 1), d };
  }
const forest = m.roads
  .filter((r) => r.accessTransition && r.junction === "valley--24-3")
  .sort((a, b) => b.length - a.length)[0];
const apron = m.roads.find(
  (r) =>
    r.parent === "ramp-1-1-1" &&
    r.connections.some((c) => c.node.startsWith("slip-")),
);
function drivingView(
  road,
  station,
  { side = 12, back = 24, height = 9, ahead = 100 } = {},
) {
  const p = (road.start + Math.round((road.count - 1) * station)) * 8,
    tx = a.points[p + 4],
    tz = a.points[p + 5];
  return {
    x: tz * side - tx * back,
    y: height,
    z: -tx * side - tz * back,
    targetX: tx * ahead,
    targetY: 2,
    targetZ: tz * ahead,
  };
}
const shots = [
  {
    ...deck,
    name: "engineered-flyover",
    overview: { x: 38, y: 14, z: 45, targetX: 0, targetY: -4, targetZ: -20 },
  },
  {
    id: flyover[0].id,
    station: 0.2,
    name: "flyover-entrance",
    overview: drivingView(flyover[0], 0.2),
  },
  {
    id: forest.id,
    station: 0.12,
    name: "forest-turnoff",
    overview: drivingView(forest, 0.12, {
      side: 5,
      back: 26,
      height: 8,
      ahead: 85,
    }),
  },
  {
    id: apron.id,
    station: 0.85,
    name: "highway-slip-lane",
    overview: drivingView(apron, 0.85, {
      side: 0,
      back: 35,
      height: 8,
      ahead: 95,
    }),
  },
];
fs.mkdirSync("artifacts/county", { recursive: true });
fs.writeFileSync(
  "artifacts/county/road-engineering-captures.json",
  JSON.stringify(shots, null, 2),
);
console.log(shots);
