import assert from 'node:assert/strict';
import {createRockWeatheringTexture} from '../src/rock-weathering.js';
import {mountainWoodland} from '../src/mountain-ecology.js';
import {createMountainField} from '../src/mountain-field.js';
const a=createRockWeatheringTexture(42),b=createRockWeatheringTexture(42),c=createRockWeatheringTexture(43);
try{
 const size=a.image.width,data=a.image.data;
 assert.equal(data.byteLength,262144);assert.deepEqual(data,b.image.data);assert.notDeepEqual(data,c.image.data);
 let seam=0,inside=0,edgeCount=0,insideCount=0,normalPower=0,heightMin=255,heightMax=0;
 const at=(x,y,ch)=>data[(y*size+x)*4+ch];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=(y*size+x)*4,nx=data[k]/255*2-1,ny=data[k+1]/255*2-1;
  assert(nx*nx+ny*ny<1.015,'packed normals must remain valid');normalPower+=nx*nx+ny*ny;
  heightMin=Math.min(heightMin,data[k+2]);heightMax=Math.max(heightMax,data[k+2]);
  for(const ch of [0,1,2,3]){
   if(!x){seam+=Math.abs(at(0,y,ch)-at(size-1,y,ch));edgeCount++;}
   if(!y){seam+=Math.abs(at(x,0,ch)-at(x,size-1,ch));edgeCount++;}
   if(x){inside+=Math.abs(at(x,y,ch)-at(x-1,y,ch));insideCount++;}
   if(y){inside+=Math.abs(at(x,y,ch)-at(x,y-1,ch));insideCount++;}
  }
 }
 assert(seam/edgeCount<inside/insideCount*1.5,'normal/height/roughness maps must wrap without a tile seam');
 assert(heightMax-heightMin>100);assert(normalPower/(size*size)>.03,'the map must carry real surface relief');
 let sheltered=0,crests=0,low=1,high=0;
 for(let z=-1000;z<=1000;z+=80)for(let x=-1000;x<=1000;x+=80){
  const s=mountainWoodland(x,z,200,.25,-.08,42);sheltered+=s;crests+=mountainWoodland(x,z,200,.25,.2,42);low=Math.min(low,s);high=Math.max(high,s);
  assert.equal(mountainWoodland(x,z,200,1.1,0,42),0,'bare cliffs');assert.equal(mountainWoodland(x,z,1300,.2,0,42),0,'bare upper slopes');
 }
 assert(sheltered>50);assert.equal(crests,0);assert(high-low>.5,'woodland must form varied groves');
 const field=createMountainField(42);for(const d of [0,20,79,80])assert.equal(field.foothillRelief(200,300,d),0,'preserve the driving corridor');
 let minimum=Infinity,maximum=-Infinity;for(let z=-1000;z<1000;z+=7){const y=field.foothillRelief(350,z,350);minimum=Math.min(minimum,y);maximum=Math.max(maximum,y);assert(Math.abs(y-field.foothillRelief(350,z+.001,350))<.1);}
 assert(maximum-minimum>30,'near mountain silhouettes need geometric relief, not only texture');
 console.log(JSON.stringify({passed:true,mapBytes:data.byteLength,seam:seam/edgeCount,interior:inside/insideCount,normalPower:normalPower/(size*size),heightRange:[heightMin,heightMax],groveRange:[low,high],foothillRelief:[minimum,maximum]}));
}finally{a.dispose();b.dispose();c.dispose();}
