import {parsePhoneScans} from '../render/opening-scans.js';
export const textures={
 asphalt:'phone/road-pbr/drive/color.webp.webp',bump:'phone/road-pbr/drive/normal.webp.webp',
 ground:'phone/forest-floor.jpg.webp',brick:'crosstown/sash.webp',shop:'crosstown/shops.webp',
 growth:'phone/compact/crosstown/succession.webp.webp',bark:'phone/ez-tree-v2/Bark002_1K-JPG_Color.jpg.webp',
 oak:'phone/ez-tree-v2/oak.png.webp',ash:'phone/ez-tree-v2/ash.png.webp',aspen:'phone/ez-tree-v2/aspen.png.webp'
};

// Same encoded scans, one request before the renderer has loaded. A
// broken pack can fall back to the individual files on any static host.
let pending;
export function requestStreetScans(){
 if(typeof __STREET_SCANS__==='undefined')return;
 const allowed=new Set(Object.values(textures).map(path=>'/assets/'+path));
 pending=fetch(__STREET_SCANS__,{signal:AbortSignal.timeout(7000)})
  .then(response=>response.ok?response.arrayBuffer():Promise.reject())
  .then(buffer=>parsePhoneScans(buffer,allowed)).catch(()=>null);
}
export async function loadStreetScan(loader,path){
 const url='/assets/'+path,image=(await pending)?.get(url);
 if(!image)return loader.loadAsync(url);
 const src=URL.createObjectURL(image);
 try{return await loader.loadAsync(src);}
 catch{return loader.loadAsync(url);}
 finally{URL.revokeObjectURL(src);}
}
export function releaseStreetScans(){pending=undefined;}
