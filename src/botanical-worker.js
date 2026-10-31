import {generateBotanical} from './botanical-geometry.js';
self.onmessage=({data})=>{
 try{const result=generateBotanical(data.options,data.detail),transfer=[];for(const g of [result.bark,result.foliage])for(const a of Object.values(g))if(ArrayBuffer.isView(a))transfer.push(a.buffer);self.postMessage({id:data.id,result},transfer);}
 catch(error){self.postMessage({id:data.id,error:error.message});}
};
