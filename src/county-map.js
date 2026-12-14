import { COUNTY } from "./county-config.js";
import { coastlinePoints } from "./county-coast.js";
import { createMapRelief } from "./county-map-relief.js";
import {createRoutePlanner, traceRoute} from "./county-route-planner.js";
import "./county-map.css";

export function createCountyMap({ world, host, position, discovered }) {
  const atlas = world.county,
    b = COUNTY.bounds,
    root = document.createElement("details");
  root.className = "county-map";
  root.innerHTML = `<summary>County map</summary><p>Mere County · ${(b.maxX - b.minX) / 1000} × ${(b.maxZ - b.minZ) / 1000} km</p><div class="county-map-controls"><button type="button" data-map="out" aria-label="Zoom out">−</button><button type="button" data-map="in" aria-label="Zoom in">+</button><button type="button" data-map="home">Whole county</button><button type="button" data-map="car">Your location</button><button type="button" data-map="clear" hidden>Clear route</button></div><p class="route-status" role="status"></p><canvas width="920" height="1000" tabindex="0" aria-label="County map. Scroll to zoom, drag or use arrow keys to pan. Click a road or press Enter to plan a drive to the centre." role="img"></canvas><p>Click a road or press Enter at map centre to plan a drive · Scroll to zoom · Drag to explore</p><p class="county-map-key">Gold: highway · White: local roads · Dashed: dirt tracks · Orange: roadworks</p>`;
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
  const status = root.querySelector(".route-status");
  const clear = root.querySelector('[data-map="clear"]');
  let planner = null, destination = null, route = null, line = null;
  function routeTo(target) {
    destination = target;
    clear.hidden = !target;
    if (target) {
      prepareGeometry();
      planner ??= createRoutePlanner(atlas, paths);
    }
    route = target ? planner(position, target) : null;
    if (route) {
      line = new Path2D();
      traceRoute(line, route);
      const distance = route.metres < 1000
        ? Math.round(route.metres) + " m"
        : (route.metres / 1000).toFixed(1) + " km";
      status.textContent = distance + " to " + route.name;
    } else {
      line = null;
      status.textContent = target ? "No continuous route. Try another road." : "";
    }
    draw();
  }
  const project = (x, z) => [
    460 + (x - centerX) * base * zoom,
    500 - (z - centerZ) * base * zoom,
  ];
  let paths = null,
    land = null,
    trunk = null,
    relief = null;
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
    relief = createMapRelief(atlas, b);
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
    c.drawImage(relief, b.minX, -b.maxZ, b.maxX - b.minX, b.maxZ - b.minZ);
    for (const l of atlas.manifest.lakes) {
      c.fillStyle = "#193442";
      c.beginPath();
      c.ellipse(l.x, -l.z, l.rx, l.rz, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = "#6a7770";
    c.lineWidth = 1 / scale;
    c.stroke(land);
    c.strokeStyle = "#193442";
    c.lineCap = "round";
    for (const river of atlas.manifest.rivers || [])
      for (let i = 1; i < river.points.length; i++) {
        const a = river.points[i - 1],
          b = river.points[i];
        c.lineWidth = (a.width + b.width) / 2;
        c.beginPath();
        c.moveTo(a.x, -a.z);
        c.lineTo(b.x, -b.z);
        c.stroke();
      }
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
        r.kind === "highway"
          ? "#d0ae6d"
          : r.kind === "coast"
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
    c.strokeStyle = "#b9c9be";
    c.lineWidth = 1.8 / scale;
    c.stroke(trunk);
    if (line) {
      c.strokeStyle = "#213638";
      c.lineWidth = 8 / scale;
      c.stroke(line);
      c.strokeStyle = "#92e6d4";
      c.lineWidth = 4 / scale;
      c.stroke(line);
    }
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
    if (route) {
      const [x, y] = project(route.x, route.z);
      c.fillStyle = "#92e6d4";
      c.strokeStyle = "#142329";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.fill();
      c.stroke();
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
    if (e.button !== 0) return;
    drag = {point:coords(e), x:e.clientX, y:e.clientY, moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = coords(e);
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    centerX -= (p[0] - drag.point[0]) / (base * zoom);
    centerZ += (p[1] - drag.point[1]) / (base * zoom);
    drag.point = p;
    draw();
  });
  canvas.addEventListener("pointerup", e => {
    if (drag && !drag.moved) {
      const [x,y] = coords(e);
      if (y < 960) routeTo({x:centerX + (x-460)/(base*zoom), z:centerZ - (y-500)/(base*zoom)});
    }
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      routeTo({x:centerX, z:centerZ});
    } else if (["+", "=", "-"].includes(e.key)) {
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
    if (action === "clear") routeTo(null);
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
    if (root.open) routeTo(destination);
  });
  const observer = new MutationObserver(() => {
    // A details element retains its open state behind the game. Do not run a
    // graph search or redraw the chart on the frame that resumes driving.
    if (root.open && document.body.dataset.uiState === "paused") routeTo(destination);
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
