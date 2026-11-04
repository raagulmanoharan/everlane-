import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Only resident street furniture is built. Materials and light pools are shared.
export function* buildCountyStreets(world, group, ox, oz) {
  const district = world.county?.districts;
  if (!district) return;
  const batches = new Map(),
    owns = (x, z) =>
      Math.floor((x + 32) / 64) === Math.round(ox / 64) &&
      Math.floor((z + 32) / 64) === Math.round(oz / 64);
  const add = (g, m) => {
    if (!m) {
      g.dispose();
      return;
    }
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(g);
  };
  const box = (x, y, z, w, h, d, angle, m) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(angle);
    g.translate(x - ox, y, z - oz);
    add(g, m);
  };
  for (const l of district.within(ox, oz, 45)) {
    if (!owns(l.x, l.z)) continue;
    yield;
    const c = Math.cos(l.angle),
      s = Math.sin(l.angle),
      front = -l.depth / 2 - 2.2,
      x = l.x + front * s,
      z = l.z + front * c;
    if (l.fogTown) {
      box(
        x,
        l.y - 0.04,
        z,
        l.width + 3,
        0.16,
        3.8,
        l.angle,
        world.pavements.concrete,
      );
      const curb = front - 1.85;
      box(
        l.x + curb * s,
        l.y + 0.04,
        l.z + curb * c,
        l.width + 3,
        0.24,
        0.18,
        l.angle,
        world.pavements.concrete,
      );
    }
    const number = Number(l.id.split(":").at(-1));
    if (number % 3) continue;
    const lx = l.x - l.width * 0.48 * c + (front - 0.7) * s,
      lz = l.z + l.width * 0.48 * s + (front - 0.7) * c,
      h = l.fogTown ? 7.2 : 5;
    box(lx, l.y + h / 2, lz, 0.13, h, 0.13, 0, world.roadsideMetal);
    box(
      lx - s * 0.45,
      l.y + h,
      lz - c * 0.45,
      0.12,
      0.12,
      1.1,
      l.angle,
      world.roadsideMetal,
    );
    box(
      lx - s * 0.9,
      l.y + h - 0.1,
      lz - c * 0.9,
      0.38,
      0.13,
      0.65,
      l.angle,
      world.roadsideLamp,
    );
    (group.userData.streetLamps ||= []).push({
      id: l.id + ":street",
      x: lx,
      z: lz,
      y: l.y,
      height: h,
      headX: lx - s * 0.9,
      headY: l.y + h - 0.1,
      headZ: lz - c * 0.9,
    });
  }
  for (const p of district.barriersNear(ox, oz, 48)) {
    if (!owns(p.x, p.z)) continue;
    yield;
    const shape = new THREE.Shape();
    shape.moveTo(-0.35, -0.44);
    for (const [x, y] of [
      [-0.35, -0.25],
      [-0.14, 0.2],
      [-0.14, 0.44],
      [0.14, 0.44],
      [0.14, 0.2],
      [0.35, -0.25],
      [0.35, -0.44],
    ])
      shape.lineTo(x, y);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 3.5,
      bevelEnabled: false,
      steps: 1,
    });
    g.translate(0, 0, -1.75);
    g.rotateY(p.rotationY);
    g.translate(p.x - ox, p.y, p.z - oz);
    add(g, p.orange ? world.buildingKit.fadedRed : world.pavements.concrete);
    box(p.x, p.y + 0.52, p.z, 0.12, 0.18, 0.12, 0, world.centerPaintMaterial);
  }
  for (const w of district.works)
    for (let i = 1; i < w.path.length; i++) {
      const a = w.path[i - 1],
        b = w.path[i];
      if (!owns((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
      // Yellow lines follow the usable shifted corridor and return gradually.
      for (const offset of [-2.65, 0, 2.65]) {
        if (offset === 0 && i % 4 > 1) continue;
        const points = [a, b].flatMap((p) =>
          [-0.055, 0.055].flatMap((d) => [
            p.x + p.tz * (offset + d) - ox,
            p.y + 0.08,
            p.z - p.tx * (offset + d) - oz,
          ]),
        );
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
        g.setAttribute(
          "uv",
          new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2),
        );
        g.setIndex([0, 2, 1, 2, 3, 1]);
        g.computeVertexNormals();
        add(g, world.centerPaintMaterial);
      }
    }
  for (const [m, geometries] of batches) {
    yield;
    const g = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = m !== world.centerPaintMaterial;
    mesh.receiveShadow = true;
    group.add(mesh);
    (group.userData.ownedGeometries ||= []).push(g);
  }
}
