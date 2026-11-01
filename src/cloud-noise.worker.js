import {createCloudNoise} from './cloud-noise.js';
self.onmessage=({data:{seed}})=>{
 const {data,size}=createCloudNoise(seed);
 self.postMessage({data,size},[data.buffer]);
};
