import { COUNTY } from "./county-config.js";
import { coastlinePoints } from "./county-coast.js";
import "./county-map.css";

export function createCountyMap({ world, host, position, discovered }) {
  const atlas = world.county,
    b = COUNTY.bounds,
    root = document.createElement("details");
  root.className = "county-map";
  root.innerHTML = `<summary>County map</summary><p>Mere County · ${(b.maxX - b.minX) / 1000} × ${(b.maxZ - b.minZ) / 1000} km</p><div class="county-map-controls"><button type="button" data-map="out" aria-label="Zoom out">−</button><button type="button" data-map="in" aria-label="Zoom in">+</button><button type="button" data-map="home">Whole county</button><button type="button" data-map="car">Your location</button></div><canvas width="920" height="1000" tabindex="0" aria-label="County map. Scroll to zoom, drag or use arrow keys to pan. Cities, villages, coast, highways, local streets and discovered places." role="img"></canvas><p>Scroll to zoom · Drag to explore</p><p class="county-map-key">Gold: highway · White: local roads · Dashed: dirt tracks · Orange: roadworks</p>`;
  host.append(root);
  const canvas = root.querySelector("canvas"),
    c = canvas.getContext("2d"),
    cx = (b.minX + b.maxX) / 2,
    cz = (b.minZ + b.maxZ) / 2,
    base = Math.min(850 / (b.maxX - b.minX), 930 / (b.maxZ - b.minZ));
  let zoom = 1,
    centerX = cx,
    centerZ = cz,
    drag = null;
  const project = (x, z) => [
    460 + (x - centerX) * base * zoom,
    500 - (z - centerZ) * base * zoom,
  ];
  let paths = null,
    land = null,
    trunk = null;
  function prepareGeometry() {
    if (paths) return;
    paths = atlas.manifest.roads.map((r) => {
      const path = new Path2D(),
        bounds = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < r.count; i++) {
        const a = (r.start + i) * 8,
          x = atlas.points[a],
          z = atlas.points[a + 2];
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], z);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], z);
        i ? path.lineTo(x, -z) : path.moveTo(x, -z);
      }
      return { r, path, bounds };
    });
    land = landShape();
    trunk = new Path2D();
    for (let z = COUNTY.trunk.minZ; z <= COUNTY.trunk.maxZ; z += 64)
      z === COUNTY.trunk.minZ
        ? trunk.moveTo(world.roadCenter(z), -z)
        : trunk.lineTo(world.roadCenter(z), -z);
  }
  function landShape() {
    const path = new Path2D();
    path.moveTo(b.maxX, -b.maxZ);
    for (const [x, z] of coastlinePoints(b.minZ, b.maxZ, 128))
      path.lineTo(x, -z);
    path.lineTo(b.maxX, -b.minZ);
    path.closePath();
    return path;
  }
  const label = (text, x, z, color = "#d0d1c2", size = 15) => {
    const p = project(x, z);
    if (p[0] < 20 || p[0] > 900 || p[1] < 20 || p[1] > 980) return;
    c.font = `${size}px sans-serif`;
    c.textAlign = "center";
    c.lineWidth = 4;
    c.strokeStyle = "#182326";
    c.strokeText(text, ...p);
    c.fillStyle = color;
    c.fillText(text, ...p);
  };
  function draw() {
    // The map lives in the pause menu. Do not allocate half a million path
    // vertices during game startup, or repaint it while the player drives.
    if (!root.open) return;
    prepareGeometry();
    const scale = base * zoom;
    c.fillStyle = "#122733";
    c.fillRect(0, 0, 920, 1000);
    c.save();
    c.translate(460 - centerX * scale, 500 + centerZ * scale);
    c.scale(scale, scale);
    c.fillStyle = "#29352f";
    c.fill(land);
    c.save();
    c.clip(land);
    for (const [index, d] of (atlas.manifest.districts || []).entries()) {
      c.fillStyle = {
        city: "#41433e",
        village: "#394438",
        forest: "#20362c",
        countryside: "#35402f",
        desert: "#514b3d",
        lakeside: "#293b38",
      }[d.kind];
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const t = (i / 64) * Math.PI * 2,
          r =
            1 + 0.08 * Math.sin(t * 3 + index) + 0.05 * Math.cos(t * 7 - index),
          x = d.x + Math.cos(t) * d.rx * r,
          z = d.z + Math.sin(t) * d.rz * r;
        i ? c.lineTo(x, -z) : c.moveTo(x, -z);
      }
      c.fill();
    }
    c.restore();
    for (const l of atlas.manifest.lakes) {
      c.fillStyle = "#193442";
      c.beginPath();
      c.ellipse(l.x, -l.z, l.rx, l.rz, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = "#6a7770";
    c.lineWidth = 1 / scale;
    c.stroke(land);
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const { r, path, bounds: q } of paths) {
      if (
        q[2] < centerX - 470 / scale ||
        q[0] > centerX + 470 / scale ||
        q[3] < centerZ - 510 / scale ||
        q[1] > centerZ + 510 / scale
      )
        continue;
      const dirt = r.surface && r.surface !== "asphalt",
        local = r.urban;
      c.strokeStyle =
        r.kind === "coast"
          ? "#b9c9be"
          : local
            ? "#c3c5b7"
            : dirt
              ? "#88957b"
              : "#a1ada2";
      c.lineWidth =
        (local
          ? Math.min(1.7, 0.48 + zoom * 0.15)
          : r.kind === "highway"
            ? 2.5
            : r.kind === "coast"
              ? 1.8
              : 1.1) / scale;
      c.setLineDash(dirt ? [4 / scale, 4 / scale] : []);
      c.stroke(path);
    }
    c.setLineDash([]);
    c.strokeStyle = "#d0ae6d";
    c.lineWidth = 2.7 / scale;
    c.stroke(trunk);
    c.restore();
    label("GREYWATER SEA", -37500, -31000, "#809da9", 18);
    for (const d of atlas.manifest.districts || [])
      label(
        d.name,
        d.x,
        d.z + d.rz * 0.2,
        "#d4d3bd",
        ["city", "village"].includes(d.kind) ? 17 : 14,
      );
    for (const w of atlas.manifest.roadworks || []) {
      const p = w.path[Math.floor(w.path.length / 2)],
        [x, y] = project(p.x, p.z);
      c.fillStyle = "#d49a5c";
      c.beginPath();
      c.moveTo(x, y - 5);
      c.lineTo(x + 4, y + 4);
      c.lineTo(x - 4, y + 4);
      c.fill();
    }
    for (const id of discovered()) {
      const p = world.authored().plan(id);
      if (!p) continue;
      const [x, y] = project(p.x, p.z);
      c.fillStyle = "#e3c795";
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
      label(p.mapCode, p.x, p.z - 600 / zoom);
    }
    const [x, y] = project(position.x, position.z);
    c.fillStyle = "#fff5d7";
    c.strokeStyle = "#b38c50";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 6, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#142329";
    c.fillRect(0, 960, 920, 40);
    c.fillStyle = "#c2c7bd";
    c.font = "16px sans-serif";
    c.textAlign = "left";
    c.fillText("N ↑", 24, 985);
    const km = zoom < 2 ? 10 : zoom < 5 ? 5 : zoom < 12 ? 2 : 1,
      bar = km * 1000 * scale;
    c.fillRect(890 - bar, 977, bar, 2);
    c.textAlign = "right";
    c.fillText(`${km} km`, 890, 971);
  }
  function changeZoom(next, px = 460, py = 500) {
    const old = base * zoom,
      x = centerX + (px - 460) / old,
      z = centerZ - (py - 500) / old;
    zoom = Math.max(1, Math.min(24, next));
    centerX = x - (px - 460) / (base * zoom);
    centerZ = z + (py - 500) / (base * zoom);
    draw();
  }
  function coords(e) {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 920) / r.width,
      ((e.clientY - r.top) * 1000) / r.height,
    ];
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      changeZoom(zoom * Math.exp(-e.deltaY * 0.0015), ...coords(e));
    },
    { passive: false },
  );
  canvas.addEventListener("pointerdown", (e) => {
    drag = coords(e);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = coords(e);
    centerX -= (p[0] - drag[0]) / (base * zoom);
    centerZ += (p[1] - drag[1]) / (base * zoom);
    drag = p;
    draw();
  });
  canvas.addEventListener("pointerup", () => (drag = null));
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("keydown", (e) => {
    if (["+", "=", "-"].includes(e.key)) {
      e.preventDefault();
      changeZoom(zoom * (e.key === "-" ? 0.7 : 1.4));
    } else if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      centerX +=
        (({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0) * 90) / (base * zoom);
      centerZ +=
        (({ ArrowUp: 1, ArrowDown: -1 }[e.key] || 0) * 90) / (base * zoom);
      draw();
    }
  });
  root.querySelector(".county-map-controls").addEventListener("click", (e) => {
    const action = e.target.dataset.map;
    if (action === "in") changeZoom(zoom * 1.7);
    if (action === "out") changeZoom(zoom / 1.7);
    if (action === "home") {
      zoom = 1;
      centerX = cx;
      centerZ = cz;
      draw();
    }
    if (action === "car") {
      centerX = position.x;
      centerZ = position.z;
      zoom = 8;
      draw();
    }
  });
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
