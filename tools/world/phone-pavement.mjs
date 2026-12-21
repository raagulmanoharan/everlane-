import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { PAGE_BYTES, PAGE_MAGIC } from '../../src/phone-pavement.js';

// No rebake or quantisation. Use the release's exact dictionary offsets,
// including the appended Crosstown and peninsula paving.
export function buildPhonePavement(directory) {
  const read = name => {
    const file = readFileSync(join(directory,name));
    return name.endsWith('.gz') ? gunzipSync(file) : file;
  };
  const manifest=JSON.parse(read('manifest.json.gz'));
  const bytes=Buffer.concat(manifest.buffers.pavement.map(read));
  if (bytes.length!==manifest.pavementFloats*4) throw Error('Missing pavement data');
  const pages=Math.ceil(bytes.length/PAGE_BYTES);
  const header=Buffer.alloc((3+pages)*4);
  header.writeUInt32LE(PAGE_MAGIC,0);
  header.writeUInt32LE(manifest.pavementFloats,4);
  const parts=[header];
  let cursor=header.length;
  for(let i=0;i<pages;i++){
    header.writeUInt32LE(cursor,(i+2)*4);
    const page=deflateRawSync(bytes.subarray(i*PAGE_BYTES,(i+1)*PAGE_BYTES));
    parts.push(page);
    cursor+=page.length;
  }
  header.writeUInt32LE(cursor,(pages+2)*4);
  const source=Buffer.concat(parts);
  const hash=createHash('sha256').update(source).digest('hex').slice(0,24);
  return {type:'asset',fileName:'world/transfer/'+hash+'.pavement.bin',source};
}
