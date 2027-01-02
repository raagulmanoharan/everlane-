import {markDirtySpan} from './upload-ranges.js';

// The distant lattice has four 16 m quads across each 64 m resident
// chunk. Ridge refinement splits edges but never crosses a cell boundary.
// Replace whole covered triangles in the index buffer only when streaming
// changes, so opaque ground can use early depth rejection on both backends.
export function* terrainCoverage(grid,ox,oz){
  const index=grid.index,original=index.array.slice(),p=grid.attributes.position;
  const byChunk=new Map();
  for(let i=0;i<original.length;i+=3){
    if(i%1536===0)yield;
    const a=original[i],b=original[i+1],c=original[i+2];
    const x=Math.floor((ox+32+(p.getX(a)+p.getX(b)+p.getX(c))/3)/64);
    const z=Math.floor((oz+32+(p.getZ(a)+p.getZ(b)+p.getZ(c))/3)/64);
    const key=x+z*65536;
    let chunk=byChunk.get(key);
    if(!chunk){chunk={x,z,runs:[],hidden:false};byChunk.set(key,chunk);}
    const runs=chunk.runs,last=runs.length-1;
    if(last>=0&&runs[last]===i)runs[last]+=3;
    else runs.push(i,i+3);
  }
  return ({nearCoverageOrigin:base,nearCoverageData:mask,gridSize:size})=>{
    let low=Infinity,high=0;
    for(const chunk of byChunk.values()){
      const x=chunk.x-base.x,z=chunk.z-base.y;
      const hidden=x>=0&&z>=0&&x<size&&z<size&&mask[(z*size+x)*4]>127;
      if(hidden===chunk.hidden)continue;
      chunk.hidden=hidden;
      const {runs}=chunk;
      for(let j=0;j<runs.length;j+=2){
        const start=runs[j],end=runs[j+1];
        if(hidden)index.array.fill(0,start,end);
        else index.array.set(original.subarray(start,end),start);
        low=Math.min(low,start);high=Math.max(high,end);
      }
    }
    if(high>low)markDirtySpan(index,low,high-low);
  };
}
