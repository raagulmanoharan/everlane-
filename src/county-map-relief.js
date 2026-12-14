import { coastDistance } from "./county-coast.js";
import { districtWeight } from "./county-districts.js";

// Baked from the playable heightfield. No runtime terrain sampling on map open.
export function createMapRelief(atlas,bounds,width,height,interval=0) {
  const pixels=new Uint8ClampedArray(width*height*4);
  const step=(bounds.maxX-bounds.minX)/width,probe=Math.max(40,step*.75);
  const bands=new Int32Array(width);
  const colors = {
    forest: [32, 55, 45],
    countryside: [67, 75, 51],
    desert: [100, 88, 65],
    lakeside: [47, 68, 61],
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const wx = bounds.minX + ((x + 0.5) / width) * (bounds.maxX - bounds.minX),
        wz = bounds.maxZ - ((y + 0.5) / height) * (bounds.maxZ - bounds.minZ),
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
            (atlas.terrainAt(wx + probe, wz) - atlas.terrainAt(wx - probe, wz)) /
            (probe*2),
          dz =
            (atlas.terrainAt(wx, wz + probe) - atlas.terrainAt(wx, wz - probe)) /
            (probe*2),
          shade = Math.max(0.46, Math.min(1.38, 1 - 0.9 * dx - 0.65 * dz)),
          rock = Math.max(0, Math.min(0.7, (h - 200) / 900));
        color = color.map(
          (v, i) => (v + ([106, 109, 101][i] - v) * rock) * shade,
        );
      }
      const at = (y * width + x) * 4;
      if(interval){
        // Trace crossings of a contour rather than unrelated elevation specks.
        const band=Math.floor(h/interval);
        if(y&&band!==bands[x]&&h>60)color=color.map(v=>v+11);
        bands[x]=band;
      }
      for (let i = 0; i < 3; i++) pixels[at + i] = color[i];
      pixels[at + 3] = 255;
    }
  return pixels;
}
