import { COUNTY } from "./county-config.js";
import "./county-map.css";
export function createCountyMap({ world, host, position, discovered }) {
  const atlas = world.county,
    root = document.createElement("details");
  root.className = "county-map";
  root.innerHTML =
    '<summary>County map</summary><p>Mere County · 64 × 80 km</p><canvas width="920" height="1100" aria-label="Mere County: cities, villages, forests, countryside, lakes, desert, highways and dirt tracks. Roadworks, your position and discovered places are marked." role="img"></canvas><p class="county-map-key">Gold: highway · Solid: paved road · Dashed: off-road · Orange: roadworks</p>';
  host.append(root);
  const routes = document.createElement("p");
  routes.textContent =
    "Scenic drives: Bracken Lakeside · Mere Reservoir Shore · Black Fell Ridge · Old Quarry";
  root.append(routes);
  const canvas = root.querySelector("canvas"),
    c = canvas.getContext("2d"),
    b = COUNTY.bounds;
  const project = (x, z) => [
    35 + ((x - b.minX) / (b.maxX - b.minX)) * 850,
    35 + ((b.maxZ - z) / (b.maxZ - b.minZ)) * 1030,
  ];
  function draw() {
    c.fillStyle = "#172024";
    c.fillRect(0, 0, 920, 1100);
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const d of atlas.manifest.districts || []) {
      const [x, z] = project(d.x, d.z);
      c.fillStyle = {
        city: "#3d3d40",
        village: "#39413b",
        forest: "#203a31",
        countryside: "#303d30",
        desert: "#464138",
        lakeside: "#24343e",
      }[d.kind];
      c.beginPath();
      c.ellipse(
        x,
        z,
        (d.rx / 64000) * 850,
        (d.rz / 80000) * 1030,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    c.strokeStyle = "#334148";
    c.lineWidth = 1;
    for (let x = -24000; x <= 24000; x += 8000) {
      const [px] = project(x, 0);
      c.beginPath();
      c.moveTo(px, 35);
      c.lineTo(px, 1065);
      c.stroke();
    }
    for (const l of atlas.manifest.lakes) {
      const [x, z] = project(l.x, l.z);
      c.fillStyle = "#283d49";
      c.beginPath();
      c.ellipse(
        x,
        z,
        (l.rx / 64000) * 850,
        (l.rz / 80000) * 1030,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    for (const r of atlas.manifest.roads) {
      c.setLineDash(r.surface && r.surface !== "asphalt" ? [5, 5] : []);
      c.strokeStyle = r.kind === "detour" ? "#697774" : "#a8aba0";
      c.lineWidth = r.kind === "highway" ? 3.2 : 1.8;
      c.beginPath();
      for (
        let i = 0;
        i < r.count;
        i += Math.max(1, Math.floor(r.count / 180))
      ) {
        const a = (r.start + i) * 8,
          [x, z] = project(atlas.points[a], atlas.points[a + 2]);
        i ? c.lineTo(x, z) : c.moveTo(x, z);
      }
      const a = (r.start + r.count - 1) * 8;
      c.lineTo(...project(atlas.points[a], atlas.points[a + 2]));
      c.stroke();
    }
    c.setLineDash([]);
    c.strokeStyle = "#d2b77c";
    c.lineWidth = 3;
    c.beginPath();
    for (let z = COUNTY.trunk.minZ; z <= COUNTY.trunk.maxZ; z += 64) {
      const p = project(world.roadCenter(z), z);
      z === COUNTY.trunk.minZ ? c.moveTo(...p) : c.lineTo(...p);
    }
    c.stroke();
    c.font = "16px sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#c9c9b7";
    for (const d of atlas.manifest.districts || []) {
      const [x, z] = project(d.x, d.z);
      c.fillText(d.name, x, z - 12);
      if (["city", "village"].includes(d.kind)) {
        c.beginPath();
        c.arc(x, z, d.kind === "city" ? 5 : 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    for (const w of atlas.manifest.roadworks || []) {
      const p = w.path[Math.floor(w.path.length / 2)],
        [x, z] = project(p.x, p.z);
      c.fillStyle = "#d49a5c";
      c.beginPath();
      c.moveTo(x, z - 7);
      c.lineTo(x + 6, z + 5);
      c.lineTo(x - 6, z + 5);
      c.closePath();
      c.fill();
    }
    c.font = "19px sans-serif";
    c.textAlign = "left";
    for (const id of discovered()) {
      const p = world.authored().plan(id);
      if (!p) continue;
      const [x, z] = project(p.x, p.z);
      c.fillStyle = "#d6ccab";
      c.beginPath();
      c.arc(x, z, 5, 0, Math.PI * 2);
      c.fill();
      c.fillText(p.mapCode, x + 10, z + 6);
    }
    const [x, z] = project(position.x, position.z);
    c.fillStyle = "#f3eee1";
    c.beginPath();
    c.arc(x, z, 7, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#cba465";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, z, 12, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#b6c0bc";
    c.font = "21px sans-serif";
    c.fillText("N", 38, 25);
    c.font = "18px sans-serif";
    c.fillText("10 km", 740, 1090);
    c.fillRect(740, 1067, 132, 3);
  }
  root.addEventListener("toggle", () => {
    if (root.open) draw();
  });
  const observer = new MutationObserver(() => {
    if (root.open) draw();
  });
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-ui-state"],
  });
  return {
    draw,
    dispose() {
      observer.disconnect();
      root.remove();
    },
  };
}
