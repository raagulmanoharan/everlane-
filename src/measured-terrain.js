// Offline USGS elevation rasters. One shared field for visible terrain, backdrop,
// map relief and vehicle contact; no network requests or per-frame allocations.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const fail=()=>{throw Error('Measured terrain metadata or buffer mismatch');};
export function sampleElevationGrid(grid,east,north){
 const {data,count,step,size}=grid;
 const u=clamp((east+size/2)/step,0,count-1),v=clamp((size/2-north)/step,0,count-1);
 const x=Math.min(count-2,Math.floor(u)),y=Math.min(count-2,Math.floor(v)),fx=u-x,fy=v-y,i=y*count+x;
 return (data[i]*(1-fx)+data[i+1]*fx)*(1-fy)+(data[i+count]*(1-fx)+data[i+count+1]*fx)*fy;
}
export function createMeasuredTerrain(metadata,buffers=[]){
 if(!metadata){if(buffers.length)fail();return (_x,_z,base)=>base;}
 const {version,worldAnchor,matrix,datum,layers}=metadata;
 if(version!==1||!Array.isArray(worldAnchor)||worldAnchor.length!==2||!worldAnchor.every(Number.isFinite)||!Array.isArray(matrix)||matrix.length!==4||!matrix.every(Number.isFinite)||!Number.isFinite(datum)||!Array.isArray(layers)||layers.length!==3||buffers.length!==3)fail();
 const [a,b,c,d]=matrix;
 if(Math.abs(a*a+c*c-1)>1e-6||Math.abs(b*b+d*d-1)>1e-6||Math.abs(a*b+c*d)>1e-6||Math.abs(a*d-b*c+1)>1e-6)fail();
 const grids=layers.map((layer,i)=>{
  const {count,step,size,role}=layer,data=buffers[i];
  if(!['regional','local','preservation'].includes(role)||!Number.isInteger(count)||count<2||count>513||!Number.isFinite(step)||step<=0||!Number.isFinite(size)||size!==step*(count-1)||!(data instanceof Float32Array)||data.length!==count*count)fail();
  for(const value of data)if(!Number.isFinite(value)||(role==='preservation'?(value<0||value>1):(value< -500||value>9000)))fail();
  return {...layer,data};
 });
 const [regional,local,mask]=grids;
 if(regional.role!=='regional'||local.role!=='local'||mask.role!=='preservation'||regional.size!==12000||local.size!==4000||mask.size!==regional.size)fail();
 return (x,z,base)=>{
  const dx=x-worldAnchor[0],dz=z-worldAnchor[1],east=a*dx+c*dz,north=b*dx+d*dz,edge=Math.max(Math.abs(east),Math.abs(north));
  if(edge>=regional.size/2)return base;
  const weight=(1-smooth(4500,6000,edge))*sampleElevationGrid(mask,east,north);
  if(weight<=0)return base;
  let elevation=sampleElevationGrid(regional,east,north);
  if(edge<local.size/2){const near=1-smooth(1600,2000,edge);elevation+=(sampleElevationGrid(local,east,north)-elevation)*near;}
  return base+(elevation+datum-base)*weight;
 };
}
