import { coastDistance } from "./county-coast.js";
import { districtWeight } from "./county-districts.js";

// Generated once when the paused map opens, using the same heightfield as the
// world. This is cartography of playable terrain, not decorative invented land.
export function createMapRelief(atlas, bounds) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 400;
  const context = canvas.getContext("2d"),
    pixels = context.createImageData(384, 400);
  const colors = {
    forest: [32, 55, 45],
    countryside: [67, 75, 51],
    desert: [100, 88, 65],
    lakeside: [47, 68, 61],
  };
  for (let y = 0; y < 400; y++)
    for (let x = 0; x < 384; x++) {
      const wx = bounds.minX + ((x + 0.5) / 384) * (bounds.maxX - bounds.minX),
        wz = bounds.maxZ - ((y + 0.5) / 400) * (bounds.maxZ - bounds.minZ),
        h = atlas.terrainAt(wx, wz),
        coast = coastDistance(wx, wz);
      let color = [54, 67, 54];
      for (const d of atlas.manifest.districts || []) {
        const target = colors[d.kind];
        if (!target) continue;
        const weight = districtWeight(d, wx, wz);
        color = color.map((v, i) => v + (target[i] - v) * weight);
      }
      if (coast < 0) {
        const shelf = Math.exp(coast / 1800);
        color = [18 + shelf * 7, 39 + shelf * 12, 51 + shelf * 12];
      } else {
        const dx =
            (atlas.terrainAt(wx + 160, wz) - atlas.terrainAt(wx - 160, wz)) /
            320,
          dz =
            (atlas.terrainAt(wx, wz + 160) - atlas.terrainAt(wx, wz - 160)) /
            320,
          shade = Math.max(0.46, Math.min(1.38, 1 - 0.9 * dx - 0.65 * dz)),
          rock = Math.max(0, Math.min(0.7, (h - 200) / 900));
        color = color.map(
          (v, i) => (v + ([106, 109, 101][i] - v) * rock) * shade,
        );
      }
      const at = (y * 384 + x) * 4;
      for (let i = 0; i < 3; i++) pixels.data[at + i] = color[i];
      pixels.data[at + 3] = 255;
    }
  context.putImageData(pixels, 0, 0);
  return canvas;
}
