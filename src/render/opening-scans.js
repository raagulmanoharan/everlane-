let pack;
export function parsePhoneScans(buffer,allowed){
 const size=new DataView(buffer).getUint32(0,true);
 const entries=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
 const scans=new Map();
 let offset=4+size;
 for(const [url,length] of entries){
   if((allowed?!allowed.has(url):!url.startsWith('/assets/phone/'))||scans.has(url)||!Number.isSafeInteger(length)||length<=0)
     throw Error('Bad phone texture index');
   const bytes=new Uint8Array(buffer,offset,length);
   scans.set(url,new Blob([bytes],{type:'image/webp'}));
   offset+=length;
 }
 if(offset!==buffer.byteLength)throw Error('Incomplete phone textures');
 return scans;
}
export function primePhoneScans(compact,request=fetch){
 if(typeof __PHONE_SCANS__==='undefined'||pack)return;
 pack=request(__PHONE_SCANS__[Number(compact)],{signal:AbortSignal.timeout(9000)})
   .then(response=>response.ok?response.arrayBuffer():Promise.reject())
   .then(parsePhoneScans).catch(()=>null);
}
export function releasePhoneScans(){pack=undefined;}
export async function loadPhoneScan(loader,url){
 const scans=url.startsWith('/assets/phone/')&&await pack;
 const image=scans&&scans.get(url);
 if(!image)return loader.loadAsync(url);
 scans.delete(url);
 const src=URL.createObjectURL(image);
 try{return await loader.loadAsync(src);}
 catch{return loader.loadAsync(url);}
 finally{URL.revokeObjectURL(src);}
}
