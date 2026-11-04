import fs from "node:fs";
import { readAtlas } from "./world/read-atlas.mjs";
const a = readAtlas(),
  m = a.manifest;
const city = m.roads.filter((r) => r.parent === "mere-city-crosstown-flyover"),
  road = city[0],
  last = city.at(-1),
  p = road.start * 8,
  q = (last.start + last.count - 1) * 8;
const forest = m.nodes.find((n) => n.id === "valley--24-3");
const panels = [
  {
    title: "Crosstown avenue and flyover",
    x: (a.points[p] + a.points[q]) / 2,
    z: (a.points[p + 2] + a.points[q + 2]) / 2,
    span: 4300,
    hot: (r) => r.parent === "mere-city-crosstown-flyover",
  },
  {
    title: "Highway interchange and slip lanes",
    x: a.trunkAt(m.interchanges[0]).x,
    z: m.interchanges[0],
    span: 2200,
    hot: (r) => r.parent.startsWith("ramp-1-"),
  },
  {
    title: "Forest detour · rounded access",
    x: forest.x,
    z: forest.z,
    span: 1500,
    hot: (r) => r.accessTransition && r.junction === "valley--24-3",
  },
];
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="680" viewBox="0 0 1800 680"><rect width="1800" height="680" fill="#151c20"/><style>text{font-family:Arial,sans-serif;fill:#d2d8d4} .note{fill:#9da9ac}</style>';
for (const [i, panel] of panels.entries()) {
  const x = i * 600 + 20,
    y = 65,
    w = 560,
    h = 535,
    s = w / panel.span,
    to = (wx, wz) => [
      (x + w / 2 + (wx - panel.x) * s).toFixed(2),
      (y + h / 2 + (wz - panel.z) * s).toFixed(2),
    ];
  svg += `<defs><clipPath id="c${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath></defs><text x="${x}" y="35" font-size="21">${panel.title}</text><g clip-path="url(#c${i})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#222d31"/>`;
  for (const r of m.roads) {
    let near = false;
    for (
      let k = r.start;
      k < r.start + r.count;
      k += Math.max(1, Math.floor(r.count / 12))
    )
      if (
        Math.abs(a.points[k * 8] - panel.x) < panel.span * 0.6 &&
        Math.abs(a.points[k * 8 + 2] - panel.z) < panel.span * 0.6
      ) {
        near = true;
        break;
      }
    if (!near) continue;
    const ps = [];
    for (let k = r.start; k < r.start + r.count; k++)
      ps.push(to(a.points[k * 8], a.points[k * 8 + 2]).join(","));
    svg += `<polyline points="${ps.join(" ")}" fill="none" stroke="${panel.hot(r) ? "#d2ab70" : r.surface === "dirt" || r.surface === "gravel" ? "#899479" : "#779399"}" stroke-width="${Math.max(panel.hot(r) ? 2.8 : 1.3, r.width * s).toFixed(2)}"/>`;
  }
  const trunk = [];
  for (let z = panel.z - panel.span; z < panel.z + panel.span; z += 8) {
    const t = a.trunkAt(z);
    if (Math.abs(t.x - panel.x) < panel.span) trunk.push(to(t.x, z).join(","));
  }
  if (trunk.length)
    svg += `<polyline points="${trunk.join(" ")}" fill="none" stroke="#9eaeb2" stroke-width="3"/>`;
  svg += `</g><text x="${x}" y="628" font-size="16" class="note">Actual baked road geometry · ${panel.span / 1000} km across</text>`;
}
svg +=
  '<text x="20" y="666" font-size="15" class="note">Highlighted: flyover / highway slips / forest access. Upper crossings do not join the streets below.</text></svg>';
fs.writeFileSync("public/review/road-engineering/layout.svg", svg);
