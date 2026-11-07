// Import a bounded, georeferenced DEM into a safe candidate. Roads are immutable.
import fs from 'node:fs';import path from 'node:path';import {gzipSync,gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {candidatePaths} from './candidate-paths.mjs';import {readAtlas} from './read-atlas.mjs';
const p=candidatePaths(),atlas=readAtlas(p.atlas),manifest=atlas.manifest,profile=manifest.riverOfHills;
if(!profile||manifest.measuredTerrain)throw Error('Start from the River of Hills baseline without a terrain import');
const sourceRoot='docs/world/river-of-hills/terrain',source=JSON.parse(fs.readFileSync(path.join(sourceRoot,'source.json'))),sha=b=>createHash('sha256').update(b).digest('hex');
function interpolate(rows,s,column,station=0){let i=1;while(i<rows.length-1&&rows[i][station]<s)i++;const t=(s-rows[i-1][station])/(rows[i][station]-rows[i-1][station]);return rows[i-1][column]*(1-t)+rows[i][column]*t;}
const mid=(profile.core[0]+profile.core[1])/2,sourceMid=(profile.sourceStations[0]+profile.sourceStations[1])/2,rows=profile.terrain;
const worldAnchor=[interpolate(rows,mid,0,3),interpolate(rows,mid,2,3)],anchor=source.layers[0].anchor;
let wx=interpolate(rows,mid+20,0,3)-interpolate(rows,mid-20,0,3),wz=interpolate(rows,mid+20,2,3)-interpolate(rows,mid-20,2,3),length=Math.hypot(wx,wz);wx/=length;wz/=length;
let se=interpolate(source.alignment,sourceMid+20,1)-interpolate(source.alignment,sourceMid-20,1),sn=interpolate(source.alignment,sourceMid+20,2)-interpolate(source.alignment,sourceMid-20,2),sl=Math.hypot(se,sn);se/=sl;sn/=sl;
// ENU north becomes negative game Z: determinant -1 is the coordinate handedness,
// not a mirror of the landscape. Right/left of travel remain the same.
const matrix=[-wz*sn+wx*se,wz*se+wx*sn,wx*sn+wz*se,-wx*se+wz*sn],datum=(profile.elevationShift[0]+profile.elevationShift[1])/2;
const layers=source.layers.map((layer,i)=>{
 const bytes=fs.readFileSync(path.join(sourceRoot,layer.file)),raw=gunzipSync(bytes);
 if(sha(raw)!==layer.rawSha256||raw.byteLength!==layer.count**2*4)throw Error('Source DEM checksum/shape mismatch');
 const file=`river-terrain-${i?'local':'regional'}.bin.gz`;fs.writeFileSync(path.join(p.atlas,file),bytes);
 return {role:i?'local':'regional',file,count:layer.count,step:layer.step,size:layer.size,sha256:sha(raw)};
});
// Bake a protection field, not thousands of runtime road searches. Point spacing
// <=16 m plus a 180 m hold radius protects the whole existing 112 m graded bank,
// including the 32 m mask interpolation footprint. Smooth 620 m sleeves preserve
// neighbouring county roads and their building/frontage support surfaces.
const cells=new Map(),cellSize=512,cloud=[];
function add(x,z){const dx=x-worldAnchor[0],dz=z-worldAnchor[1],e=matrix[0]*dx+matrix[2]*dz,n=matrix[1]*dx+matrix[3]*dz;if(Math.abs(e)>6800||Math.abs(n)>6800)return;
 const key=`${Math.floor(e/cellSize)}:${Math.floor(n/cellSize)}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(e,n);cloud.push(e,n);
}
for(const road of manifest.roads){if(road.id===profile.roadId)continue;let last=-Infinity;for(let j=0;j<road.count;j++){const k=(road.start+j)*8;if(atlas.points[k+3]-last<16&&j<road.count-1)continue;add(atlas.points[k],atlas.points[k+2]);last=atlas.points[k+3];}}
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const regional=layers[0],mask=new Float32Array(regional.count**2);let full=0,adapted=0,protectedCount=0;
for(let row=0;row<regional.count;row++)for(let col=0;col<regional.count;col++){
 const e=-6000+col*regional.step,n=6000-row*regional.step,ix=Math.floor(e/cellSize),iz=Math.floor(n/cellSize);let best=800**2;
 for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++){const ps=cells.get(`${i}:${j}`);if(!ps)continue;for(let k=0;k<ps.length;k+=2){const d=(ps[k]-e)**2+(ps[k+1]-n)**2;if(d<best)best=d;}}
 let weight=smooth(180,800,Math.sqrt(best));
 const x=worldAnchor[0]+matrix[0]*e+matrix[1]*n,z=worldAnchor[1]+matrix[2]*e+matrix[3]*n;
 for(const site of atlas.sites){const radius=Math.hypot(site.width,site.depth)/2+350;weight*=smooth(radius,radius+700,Math.hypot(x-site.x,z-site.z));}
 for(const lake of manifest.lakes||[])weight*=smooth(1.2,1.8,Math.hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz));
 mask[row*regional.count+col]=weight;if(weight===1)full++;else if(weight===0)protectedCount++;else adapted++;
}
const maskFile='river-terrain-preservation.bin.gz',raw=Buffer.from(mask.buffer);fs.writeFileSync(path.join(p.atlas,maskFile),gzipSync(raw,{level:9}));layers.push({role:'preservation',file:maskFile,count:regional.count,step:regional.step,size:regional.size,sha256:sha(raw)});
manifest.measuredTerrain={version:1,id:'ca78-buzzards-peak',sourceCRS:source.crs,worldAnchor,sourceAnchor:anchor,matrix,datum,layers,outerBlend:[4500,6000],localBlend:[1600,2000],adaptations:'Rigid rotation/translation and constant vertical datum; original county road alignment and 96 m bank profile retained; neighbouring roads, frozen sites and lake shores protected.',sourceSha256:sha(fs.readFileSync(path.join(sourceRoot,'source.json')))};
fs.writeFileSync(path.join(p.atlas,'manifest.json.gz'),gzipSync(JSON.stringify(manifest),{level:9}));fs.rmSync(path.join(p.root,'validated.json'),{force:true});
const report={worldAnchor,matrix,datum,sourceExtentMetres:12000,localExtentMetres:4000,rawBytes:layers.reduce((sum,l)=>sum+l.count**2*4,0),gzipBytes:layers.reduce((sum,l)=>sum+fs.statSync(path.join(p.atlas,l.file)).size,0),maskSamples:{full,adapted,protected:protectedCount},protectedRoadSamples:cloud.length/2};fs.writeFileSync(path.join(p.root,'terrain-import.json'),JSON.stringify(report,null,2));console.log(report);
