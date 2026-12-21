// Offline mip selection for the car, driver and travelling passengers, using the same sharp 0.35.5
// toolchain as phone-mips.cjs. Never decode the full-size images on a phone.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const sharp = require('sharp');

async function pack(input, output, cap) {
  const file = await fs.readFile('public/assets/' + input);
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.subarray(20, end));
  assert.equal(file.toString('ascii',end+4,end+7),'BIN');
  const bin = file.subarray(end+8);
  const edits = [];
  for (const image of doc.images) {
    const view = doc.bufferViews[image.bufferView];
    assert.equal(view.buffer,0);
    const offset = view.byteOffset || 0;
    const source = sharp(bin.subarray(offset,offset+view.byteLength));
    const {width, height} = await source.metadata();
    const size = cap(image.name);
    if (Math.max(width,height) <= size) continue;
    source.resize(size,size,{fit:'inside'});
    const data = await (image.mimeType === 'image/png' ?
      source.png({compressionLevel:9}) : source.jpeg({quality:92,chromaSubsampling:'4:4:4'})).toBuffer();
    edits.push({view,offset,bytes:view.byteLength,data});
  }
  edits.sort((a,b)=>a.offset-b.offset);
  const chunks = [];
  let cursor = 0;
  // Preserve the original 8-byte alignments, including meshopt streams.
  for (const edit of edits) {
    assert(edit.offset>=cursor);
    const pad=(edit.bytes-edit.data.length)&7;
    chunks.push(bin.subarray(cursor,edit.offset),edit.data,Buffer.alloc(pad));
    cursor=edit.offset+edit.bytes;
    edit.delta=edit.data.length+pad-edit.bytes;
    edit.view.byteLength=edit.data.length;
  }
  for (const view of doc.bufferViews) {
    for (const range of [view,view.extensions?.EXT_meshopt_compression]) {
      if (range?.buffer!==0) continue;
      const old=range.byteOffset||0;
      range.byteOffset=edits.reduce((n,e)=>n+(old>e.offset?e.delta:0),old);
    }
  }
  chunks.push(bin.subarray(cursor,doc.buffers[0].byteLength));
  const bytes=Buffer.concat(chunks);
  doc.buffers[0].byteLength=bytes.length;
  const json=Buffer.from(JSON.stringify(doc));
  const jsonSize=(json.length+3)&~3, binSize=(bytes.length+3)&~3;
  const result=Buffer.alloc(28+jsonSize+binSize);
  file.copy(result,0,0,20);
  result.writeUInt32LE(result.length,8);
  result.writeUInt32LE(jsonSize,12);
  result.fill(32,20,20+jsonSize);
  json.copy(result,20);
  result.writeUInt32LE(binSize,20+jsonSize);
  result.write('BIN',24+jsonSize);
  bytes.copy(result,28+jsonSize);
  await fs.writeFile('public/assets/phone/'+output,result);
  console.log(input, file.length, result.length);
}
(async()=>{
  if(process.argv.includes('--passengers')){
    await fs.mkdir('public/assets/phone/people',{recursive:true});
    const files=await fs.readdir('public/assets/narrative/people');
    for(const file of files.filter(name=>name.endsWith('.glb')).sort())
      await pack('narrative/people/'+file,'people/'+file,()=>512);
    return;
  }
  await pack('uploaded-car.glb','sedan.glb',name=>name==='body-base'?1024:512);
  await pack('anonymous-driver/model.glb','driver.glb',()=>512);
})().catch(error=>{console.error(error);process.exitCode=1;});
