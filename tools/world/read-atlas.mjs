import fs from "node:fs";
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import { gunzipSync } from "node:zlib";
import { createCountyAtlas } from "../../src/county-atlas.js";
import { COUNTY } from "../../src/county-config.js";
import {decodeCountyFloats} from '../../src/county-float-codec.js';
const defaultRoot = new URL(`../../public${COUNTY.assetRoot}/`, import.meta.url);
export function readAtlas(directory=process.env.COUNTY_ATLAS_ROOT) {
 const root=directory?pathToFileURL(path.resolve(directory)+'/'):defaultRoot;
 const json = (name) => {
  const b = fs.readFileSync(new URL(name, root));
  return JSON.parse(name.endsWith(".gz") ? gunzipSync(b) : b);
};
 const floats = (name) => {
  const raw = fs.readFileSync(new URL(name, root)),
    b = name.endsWith(".gz") ? gunzipSync(raw) : raw;
  return decodeCountyFloats(b,{packed:name.endsWith('.df32.gz')});
};
  const manifest = json("manifest.json.gz");
  const parts = (names) => {
    const arrays = names.map(floats),
      data = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let offset = 0;
    for (const a of arrays) {
      data.set(a, offset);
      offset += a.length;
    }
    return data;
  };
  return createCountyAtlas({
    manifest,
    measuredTerrain:(manifest.measuredTerrain?.layers||[]).map(layer=>floats(layer.file)),
    points: parts(manifest.buffers.roads),
    pavement: parts(manifest.buffers.pavement),
    trunk: floats("trunk.bin"),
    terrain: floats(manifest.buffers.terrain||"terrain.bin"),
    sites: json("sites.json"),
    regions: json("regions.json"),
  });
}
