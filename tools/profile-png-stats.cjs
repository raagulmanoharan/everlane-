// Small dependency-free check for Chromium's ordinary 8-bit RGB/RGBA screenshots.
// Nonempty pixels are a readback check, not human visual approval.
const {inflateSync}=require('node:zlib');
module.exports=function pngStats(bytes,onRow){
 if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Not a PNG');
 let width,height,channels,offset=8;const chunks=[];
 while(offset+12<=bytes.length){const size=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8),data=bytes.subarray(offset+8,offset+8+size);offset+=size+12;
  if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);if(data[8]!==8||![2,6].includes(data[9])||data[12]!==0)throw Error('Screenshot PNG format unsupported for pixel check');channels=data[9]===6?4:3;}
  if(type==='IDAT')chunks.push(data);if(type==='IEND')break;
 }
 if(!width||!height||!channels||width*height>16777216)throw Error('Screenshot dimensions outside pixel-check limits');
 const raw=inflateSync(Buffer.concat(chunks)),stride=width*channels;let previous=Buffer.alloc(stride),cursor=0,total=0,min=255,max=0,visible=0;
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){
  const filter=raw[cursor++],row=Buffer.allocUnsafe(stride);if(filter>4||cursor+stride>raw.length)throw Error('Invalid PNG row');
  for(let i=0;i<stride;i++){const a=i>=channels?row[i-channels]:0,b=previous[i],c=i>=channels?previous[i-channels]:0;row[i]=(raw[cursor+i]+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;}
  onRow?.(row,y,width,channels);
  cursor+=stride;for(let x=0;x<width;x++){const i=x*channels,value=(row[i]+row[i+1]+row[i+2])/3;total+=value;min=Math.min(min,value);max=Math.max(max,value);if(value>3)visible++;}previous=row;
 }
 const mean=total/(width*height),visibleFraction=visible/(width*height);
 return {width,height,mean,min,max,visibleFraction,nonempty:mean>1&&visibleFraction>.05&&max-min>10,scope:'Nonblack/nonuniform screenshot pixels only; requires human scene inspection'};
};
