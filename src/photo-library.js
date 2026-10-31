// Keep the album on this browser. localStorage is a small, disposable album
// index; IndexedDB holds full-resolution JPEGs without localStorage's ~5 MB cap.
// The database transaction is authoritative, so a full/corrupt index cannot
// erase photographs or leave a half-saved entry behind.
export const PHOTO_INDEX_KEY='everwild.instant-photos.v1';
export function createPhotoLibrary({database='everwild-instant-photos',indexedDB=globalThis.indexedDB,storage=()=>globalThis.localStorage}={}){
  let opening;
  function open(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      if(!indexedDB){reject(Error('Local photo storage is unavailable'));return;}
      const request=indexedDB.open(database,1);
      request.onupgradeneeded=()=>{request.result.createObjectStore('photos',{keyPath:'id'});request.result.createObjectStore('prints',{keyPath:'id'});};
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('Close other game tabs to open your photographs'));
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
    }).catch(error=>{opening=null;throw error;});
    return opening;
  }
  async function transaction(mode,run){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['photos','prints'],mode);let result;
      tx.oncomplete=()=>resolve(result?.result);
      tx.onabort=()=>reject(tx.error||Error('Photo storage was interrupted'));
      tx.onerror=()=>{}; // onabort reports request failures after atomic rollback.
      try{result=run(tx);}catch(error){tx.abort();reject(error);}
    });
  }
  const sorted=photos=>photos.sort((a,b)=>b.createdAt-a.createdAt||b.id.localeCompare(a.id));
  function cache(photos){try{storage().setItem(PHOTO_INDEX_KEY,JSON.stringify({version:1,photos:photos.slice(0,48)}));}catch{/* The full album remains safe in IndexedDB. */}}
  return{
    async list(){const photos=sorted(await transaction('readonly',tx=>tx.objectStore('photos').getAll()));cache(photos);return photos;},
    async save(photo,blob){
      if(!photo.id||!photo.thumbnail?.startsWith('data:image/jpeg;')||!(blob instanceof Blob))throw Error('Invalid instant photograph');
      await transaction('readwrite',tx=>{tx.objectStore('photos').add(photo);tx.objectStore('prints').add({id:photo.id,blob});});
      return this.list();
    },
    async get(id){return(await transaction('readonly',tx=>tx.objectStore('prints').get(id)))?.blob||null;},
    async remove(id){await transaction('readwrite',tx=>{tx.objectStore('photos').delete(id);tx.objectStore('prints').delete(id);});return this.list();},
  };
}
