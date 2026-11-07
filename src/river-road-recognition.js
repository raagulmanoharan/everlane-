import {countyRoadSurfaceAt,profileCountyPavement} from './county-road-profile.js';
import {clipCountyExterior} from './county-road-envelope.js';

// The measured hills are spaced farther apart than the detailed terrain window.
// Keep their actual road surface in the existing, bounded scenery reserve. This
// is render-only: it never expands physics, vegetation or resident chunk limits.
export function* riverRoadRecognition(world,cell){
 const asphalt=world.branchMaterial||world.roadMaterial||world.pavements.asphalt;
 const cutters=new Map();
 for(const points of profileCountyPavement(cell,cell.pavement||[cell.points]))yield {points,material:asphalt,cell};
 const strip=function*(offset,width,material,raise,exterior=false){
  if(!material)return;
  const frame=[];
  for(let i=0;i<2;i++){
   const a=cell.points[i*2],b=cell.points[i*2+1];
   for(const d of [offset-width/2,offset+width/2]){
    const t=.5-d/cell.width,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
    frame.push([x,countyRoadSurfaceAt(cell,x,z)+raise,z]);
   }
  }
  const faces=exterior?clipCountyExterior(world,cell,[frame],cutters):[frame];
  for(const points of faces)yield {points,material,cell,frame:raise>0?frame:null};
 };
 for(const side of [-1,1]){
  yield* strip(side*(cell.width/2+.45),.9,world.vergeMaterial,-.025,true);
  if(cell.edgePaint?.[side===1?0:1]!==false)yield* strip(side*(cell.width/2-.22),.13,world.paintMaterial,.025,true);
  yield* strip(side*.16,.10,world.centerPaintMaterial||world.paintMaterial,.025);
 }
}

// A 16 m backdrop triangle can bridge over a narrow 2 m-sampled road trough.
// Lower only its intersected vertices by the minimum required amount. The
// shared height field and all near terrain/collision remain untouched. Every
// correction is downward, so later constraints cannot undo an earlier one.
export function* conformRiverRoadBackdrop(geometry,{atlas,ox,oz,size,segments}){
 const id=atlas?.manifest.riverOfHills?.roadId,road=id&&atlas.roads.get(id);if(!road)return;
 const p=geometry.attributes.position,step=size/segments,stride=segments+1,original=new Map();let samples=0;
 const lowerAt=(x,z,height)=>{
  const u=(x-ox+size/2)/step,v=(z-oz+size/2)/step,ix=Math.floor(u),iz=Math.floor(v),a=u-ix,b=v-iz;
  if(ix<0||iz<0||ix>=segments||iz>=segments)return;
  const i=ix+iz*stride,indices=a+b<=1?[i,i+1,i+stride]:[i+1+stride,i+stride,i+1],weights=a+b<=1?[1-a-b,a,b]:[a+b-1,1-a,1-b];
  const delta=indices.reduce((sum,k,j)=>sum+p.getY(k)*weights[j],0)-height;if(delta<=0)return;
  for(const k of indices){if(!original.has(k))original.set(k,p.getY(k));p.setY(k,p.getY(k)-delta-.00002);}
 };
 for(let i=road.start;i<road.start+road.count;i++){
  if((i-road.start)%32===0)yield;
  const k=i*8,x=atlas.points[k],z=atlas.points[k+2],tx=atlas.points[k+4],tz=atlas.points[k+5],height=atlas.points[k+1]-.04;
  // Include the narrow gravel shoulders; there is no broad lowered corridor.
  for(const offset of [-road.width/2-.9,-road.width/2,0,road.width/2,road.width/2+.9]){lowerAt(x+tz*offset,z-tx*offset,height);samples++;}
 }
 geometry.userData.riverRoadConformance={samples,vertices:original.size,maxLowering:Math.max(0,...Array.from(original,([i,y])=>y-p.getY(i)))};
}
