import {generateBotanical} from './botanical-geometry.js';
self.onmessage=({data})=>{
 try{const result=generateBotanical(data.options,data.detail,{webgpu:data.detail!=='understory'}),transfer=[];const levels=(data.detail==='both'||data.detail==='understory')?[result.full,result.far]:[result];for(const level of levels)for(const g of [level.bark,level.foliage])for(const a of Object.values(g))if(ArrayBuffer.isView(a))transfer.push(a.buffer);self.postMessage({id:data.id,result},transfer);}
 catch(error){self.postMessage({id:data.id,error:error.message});}
};
