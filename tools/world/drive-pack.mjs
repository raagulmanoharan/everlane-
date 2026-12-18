import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {encodeCountyFloats,decodeCountyFloats} from '../../src/county-float-codec.js';
import {countyRegionKey} from '../../src/county-region-package.js';

// Index construction, terrain grading and wayfinding only need these values.
// All remaining fields, including nested collision boxes, stay local in pages.
function pageLots(manifest,add){
  const keys=['id','x','y','z','width','depth','angle','countyDistrict','countyRoad','station'];
  const rows=[],pages=[],open=new Map();
  for(const [ordinal,lot] of manifest.districtLots.entries()){
    const key=countyRegionKey(lot.x,lot.z);
    let page=open.get(key);
    if(page===undefined||pages[page].length>=24){
      page=pages.push([])-1;open.set(key,page);
    }
    const detail={...lot};
    const row=keys.map(name=>{
      if(!Object.hasOwn(lot,name))throw Error('Missing district field '+name);
      delete detail[name];return lot[name];
    });
    rows.push([...row,page]);pages[page].push([ordinal,detail]);
  }
  delete manifest.districtLots;
  // Keep nested geometry out of the large startup JSON.parse. A single
  // binary transfer overlaps the road downloads without 299 extra requests.
  const chunks=pages.map(p=>Buffer.from(JSON.stringify(p)));
  const file=add(gzipSync(Buffer.concat(chunks),{level:6}),'.lots.gz');
  manifest.lotPages={keys,rows,file,lengths:chunks.map(c=>c.length)};
}

// Content-address the production derivative. Never modify the source release.
export function drivePack(dir){
  const files=new Map(),read=name=>readFileSync(join(dir,name));
  const manifest=JSON.parse(gunzipSync(read('manifest.json.gz')));
  function add(bytes,suffix){
    const name=createHash('sha256').update(bytes).digest('hex')+suffix;
    files.set(name,bytes);return name;
  }
  function pack(name,stride){
    if(name.endsWith('.df32.gz'))return name;
    const source=read(name),raw=name.endsWith('.gz')?gunzipSync(source):source;
    const compressed=gzipSync(encodeCountyFloats(decodeCountyFloats(raw),stride),{level:9});
    if(compressed.length>=source.length)return name;
    const restored=decodeCountyFloats(gunzipSync(compressed),{packed:true});
    if(!raw.equals(Buffer.from(restored.buffer)))throw Error('Float mismatch '+name);
    return add(compressed,'.df32.gz');
  }
  manifest.buffers.roads=manifest.buffers.roads.map(name=>pack(name,8));
  manifest.buffers.terrain=pack(manifest.buffers.terrain||'terrain.bin',1);
  pageLots(manifest,add);
  const name=add(gzipSync(JSON.stringify(manifest),{level:6}),'.json.gz');
  return {name,files};
}
