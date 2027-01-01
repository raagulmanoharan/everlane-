// Lossless transport for baked float data. Subtract IEEE-754 bit patterns along
// a component lane, then store byte planes before gzip. No quantization: road,
// collision, terrain and normal values reconstruct bit for bit, including -0.
const MAGIC=0x46445745,HEADER=16,VERSION=1;
export function encodeCountyFloats(data,stride=1){
 if(!(data instanceof Float32Array)||!Number.isInteger(stride)||stride<1||stride>32)throw Error('Invalid county float input');
 const n=data.length,out=new Uint8Array(HEADER+n*4),header=new DataView(out.buffer),bits=new Uint32Array(data.buffer,data.byteOffset,n);
 header.setUint32(0,MAGIC,true);header.setUint32(4,VERSION,true);header.setUint32(8,n,true);header.setUint32(12,stride,true);
 for(let i=0;i<n;i++){
  const delta=(bits[i]-(i>=stride?bits[i-stride]:0))>>>0;
  for(let b=0;b<4;b++)out[HEADER+b*n+i]=(delta>>>(b*8))&255;
 }
 return out;
}
// Road records are interleaved x, y, z, station, tangent, flags and
// metadata. Give each component its own byte planes and gzip dictionary
// locality. Legacy stride-one terrain and v1 files use the old path.
export function encodeRoadFloats(data){
 if(!(data instanceof Float32Array)||data.length%8)throw Error('Invalid road records');
 const n=data.length,rows=n/8,out=new Uint8Array(HEADER+4*n);
 const header=new DataView(out.buffer),bits=new Uint32Array(data.buffer,data.byteOffset,n);
 header.setUint32(0,MAGIC,true);header.setUint32(4,2,true);
 header.setUint32(8,n,true);header.setUint32(12,8,true);
 for(let lane=0;lane<8;lane++){
  const start=HEADER+lane*rows*4;
  let prev=0;
  for(let j=0;j<rows;j++){
   const value=bits[j*8+lane],delta=(value-prev)>>>0;
   prev=value;
   for(let b=0;b<4;b++)out[start+b*rows+j]=delta>>>(b*8);
  }
 }
 return out;
}

export function* decodeCountyFloatSteps(bytes,{packed=false}={}){
 if(!(bytes instanceof Uint8Array))bytes=new Uint8Array(bytes);
 if(!packed){
  if(bytes.byteLength%4)throw Error('Invalid county float length');
  return bytes.byteOffset%4===0
   ?new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
   :new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 }
 if(bytes.length<HEADER)throw Error('Truncated county float header');
 const h=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=h.getUint32(8,true),stride=h.getUint32(12,true);
 const version=h.getUint32(4,true);
 if(h.getUint32(0,true)!==MAGIC||(version!==VERSION&&version!==2)||stride<1||stride>32||n>134217728||bytes.length!==HEADER+n*4)throw Error('Invalid county float transport');
 if(version===2&&(stride!==8||n%8))throw Error('Invalid road record layout');
 const bits=new Uint32Array(n);
 if(version===2){
  const rows=n/8;
  for(let lane=0;lane<8;lane++){
   const start=HEADER+lane*rows*4;
   let prev=0;
   for(let j=0;j<rows;j++){
    if(j&&j%131072===0)yield;
    const at=start+j;
    const delta=bytes[at]|bytes[at+rows]<<8|bytes[at+rows*2]<<16|bytes[at+rows*3]<<24;
    prev=(prev+delta)>>>0;
    bits[j*8+lane]=prev;
   }
  }
  return new Float32Array(bits.buffer);
 }
 for(let i=0;i<n;i++){
  if(i&&i%131072===0)yield;
  const delta=(bytes[HEADER+i]|bytes[HEADER+n+i]<<8|bytes[HEADER+n*2+i]<<16|bytes[HEADER+n*3+i]<<24)>>>0;
  bits[i]=(delta+(i>=stride?bits[i-stride]:0))>>>0;
 }
 return new Float32Array(bits.buffer);
}
export function decodeCountyFloats(bytes,options){const steps=decodeCountyFloatSteps(bytes,options);let step;do{step=steps.next();}while(!step.done);return step.value;}
export async function decodeCountyFloatsAsync(bytes,options){
 const steps=decodeCountyFloatSteps(bytes,options);let step;
 do{step=steps.next();if(!step.done)await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)));}while(!step.done);
 return step.value;
}
