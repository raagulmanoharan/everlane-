// All compressed pages travel with the release. Opening a nearby page is
// synchronous and bounded, even offline or after a teleport. Keep exact doubles
// and original object identities across physics, vegetation and silhouettes.
const pageSets=new WeakMap();
export function installLotPages(manifest,bytes){
  const data=manifest.lotPages;
  if(!data)return;
  const {keys,rows,lengths}=data;
  if(!bytes||lengths.reduce((a,b)=>a+b,0)!==bytes.length)throw Error('Incomplete building pages');
  let offset=0;
  const decoder=new TextDecoder();
  const pages=lengths.map(size=>{
    const page=bytes.subarray(offset,offset+size);
    offset+=size;
    return page;
  });
  const lots=rows.map(values=>{
    const lot={};
    for(let i=0;i<keys.length;i++)lot[keys[i]]=values[i];
    return lot;
  });
  const owners=new WeakMap();
  for(let i=0;i<lots.length;i++)owners.set(lots[i],rows[i][keys.length]);
  function resolve(lot){
    const id=owners.get(lot);
    if(id!==undefined){
      for(const [ordinal,detail] of JSON.parse(decoder.decode(pages[id]))){
        Object.assign(lots[ordinal],detail);
        owners.delete(lots[ordinal]);
      }
      pages[id]=null;
    }
    return lot;
  }
  delete manifest.lotPages;
  // External consumers enumerating the entire manifest still get full records.
  const all=()=>{
    for(const lot of lots)resolve(lot);
    Object.defineProperty(manifest,'districtLots',{enumerable:true,writable:true,configurable:true,value:lots});
    return lots;
  };
  Object.defineProperty(manifest,'districtLots',{get:all,enumerable:true,configurable:true});
  pageSets.set(manifest,{lots,resolve});
}

export function parcelIndex(manifest){
  return pageSets.get(manifest)??{lots:manifest.districtLots||[],resolve:lot=>lot};
}
