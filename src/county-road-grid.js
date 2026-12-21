// All county addresses fit in signed 16-bit coordinates, including the
// margin outside the island. Preserve original segment order for tied hits.
export const gridKey=(x,z)=>x*65536+z;
export function buildRoadGrid(roads,points,junctions){
  const grid=new Map(),apronGrid=new Map();
  const insert=(table,key,i)=>{
    const list=table.get(key);
    if(list)list.push(i);
    else table.set(key,[i]);
  };
  for(const r of roads){
    for(let i=r.start,end=i+r.count-1;i<end;i++){
      const a=i*8,b=a+8,j=points[a+6]&32?junctions.get(r.junction):null;
      const half=r.width/2;
      const x0=Math.floor((Math.min(points[a],points[b],j?.x??points[a])-half)/128);
      const x1=Math.floor((Math.max(points[a],points[b],j?.x??points[a])+half)/128);
      const z0=Math.floor((Math.min(points[a+2],points[b+2],j?.z??points[a+2])-half)/128);
      const z1=Math.floor((Math.max(points[a+2],points[b+2],j?.z??points[a+2])+half)/128);
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const key=gridKey(x,z);
        insert(grid,key,i);
        if(j)insert(apronGrid,key,i);
      }
    }
  }
  return {grid,apronGrid};
}

// Each table stores sorted cell addresses, offsets and pairs of inclusive
// segment indices. Only a small working set becomes JS arrays on a phone.
// The existing ordered bounds index may keep its own nearby buckets alive.
export const ROAD_GRID_LIMIT=128;
export function openRoadGrid(bytes,points){
  if(bytes.byteLength%4)throw Error('Misaligned road index');
  const words=new Int32Array(bytes);
  let cursor=0;
  function table(){
    const count=words[cursor++],keys=cursor,offsets=keys+count,runs=offsets+count+1;
    if(!Number.isInteger(count)||count<0||runs>words.length||words[offsets]!==0)
      throw Error('Invalid road index');
    for(let k=0;k<count;k++){
      const start=words[offsets+k],end=words[offsets+k+1];
      if((k&&words[keys+k]<=words[keys+k-1])||start>=end||end%2||runs+end>words.length)
        throw Error('Invalid road bucket');
      // The release orders some later edits before existing roads. Never
      // sort spans by point offset. Ties must honour release order.
      let countInCell=0;
      for(let i=start;i<end;i+=2){
        const a=words[runs+i],b=words[runs+i+1];
        countInCell+=b-a+1;
        if(a<0||b<a||b>=points||countInCell>points)throw Error('Invalid road span');
      }
    }
    cursor=runs+words[offsets+count];
    const cache=new Map();
    return {
      get size(){return count;},
      get cached(){return cache.size;},
      clear(){cache.clear();},
      get(key){
        if(cache.has(key))return cache.get(key);
        let lo=0,hi=count;
        while(lo<hi){
          const mid=(lo+hi)>>>1;
          if(words[keys+mid]<key)lo=mid+1;
          else hi=mid;
        }
        let row;
        if(lo<count&&words[keys+lo]===key){
          row=[];
          for(let i=runs+words[offsets+lo],end=runs+words[offsets+lo+1];i<end;i+=2)
            for(let segment=words[i];segment<=words[i+1];segment++)row.push(segment);
        }
        if(cache.size===ROAD_GRID_LIMIT)cache.delete(cache.keys().next().value);
        cache.set(key,row);
        return row;
      }
    };
  }
  const grid=table(),apronGrid=table();
  if(cursor!==words.length)throw Error('Trailing road index data');
  return {grid,apronGrid,bytes:bytes.byteLength};
}
