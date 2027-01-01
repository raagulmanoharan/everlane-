import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {phoneTextures,phoneTextureURL} from '../../src/render/phone-levels.js';

// Ship the original WebPs together. The client still decodes them through
// the same bounded TextureLoader queue, at the same selected mip level.
export function buildPhoneScans(root,compact){
 const urls=phoneTextures.map(url=>phoneTextureURL(url,compact,true));
 return packScans(root,urls);
}
export function packScans(root,urls){
 const files=urls.map(url=>readFileSync(join(root,url)));
 const header=Buffer.from(JSON.stringify(urls.map((url,i)=>[url,files[i].length])));
 const size=Buffer.alloc(4);
 size.writeUInt32LE(header.length);
 const source=Buffer.concat([size,header,...files]);
 const hash=createHash('sha256').update(source).digest('hex').slice(0,24);
 return {type:'asset',fileName:'world/transfer/'+hash+'.scans.bin',source};
}
