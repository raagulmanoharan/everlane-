import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { createCountyAtlas } from "../../src/county-atlas.js";
const root = new URL("../../public/world/mere-v1/", import.meta.url);
const json = (name) => JSON.parse(fs.readFileSync(new URL(name, root)));
const floats = (name) => {
  const raw = fs.readFileSync(new URL(name, root)),
    b = name.endsWith(".gz") ? gunzipSync(raw) : raw;
  return new Float32Array(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
  );
};
export function readAtlas() {
  return createCountyAtlas({
    manifest: json("manifest.json"),
    points: floats("roads.bin.gz"),
    pavement: floats("pavement.bin.gz"),
    trunk: floats("trunk.bin"),
    terrain: floats("terrain.bin"),
    sites: json("sites.json"),
    regions: json("regions.json"),
  });
}
