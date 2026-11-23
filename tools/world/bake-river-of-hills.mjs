// Bounded edit to one connected road. Never reruns the county generator.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {candidatePaths} from './candidate-paths.mjs';
import {decodeCountyFloats} from '../../src/county-float-codec.js';

const p=candidatePaths(),root=p.atlas;
const manifest=JSON.parse(gunzipSync(fs.readFileSync(path.join(root,'manifest.json.gz'))));
if(manifest.riverOfHills)throw Error('River of Hills already baked; begin from the recoverable baseline');
const sourceBytes=fs.readFileSync('docs/world/river-of-hills/source-data.json'),source=JSON.parse(sourceBytes);
const road=manifest.roads.find(r=>r.id==='regional-158/part-4-1');
if(!road||road.count!==311||Math.abs(road.length-2473.485)>.01)throw Error('Road baseline changed; review the joins before rebaking');
const arrays=manifest.buffers.roads.map(f=>decodeCountyFloats(gunzipSync(fs.readFileSync(path.join(root,f))),{packed:f.endsWith('.df32.gz')}));
const original=new Float32Array(arrays.reduce((s,a)=>s+a.length,0));let offset=0;
for(const a of arrays){original.set(a,offset);offset+=a.length;}
const old=[];for(let i=road.start;i<road.start+road.count;i++)old.push([...original.subarray(i*8,i*8+8)]);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>{const t=clamp(v);return t*t*t*(t*(t*6-15)+10);};
function linear(rows,s,column,station=0){let lo=0,hi=rows.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(rows[mid][station]<=s)lo=mid;else hi=mid;}const t=clamp((s-rows[lo][station])/(rows[hi][station]-rows[lo][station]));return rows[lo][column]*(1-t)+rows[hi][column]*t;}
// Nine-metre Gaussian radius removes DEM/centreline noise without flattening
// the observed 150–450 m hills. No synthetic jump ramp is added.
function measured(s,column=1){let value=0,weight=0;for(let d=-8;d<=8;d+=2){const w=Math.exp(-.5*(d/4)**2);value+=linear(source.samples,s+d,column)*w;weight+=w;}return value/weight;}
const start=236,finish=2236,sourceStart=448,length=finish-start;
// Preserve hill amplitudes and spacing at 1:1 scale. Add a linear datum tilt
// to meet the county endpoints, plus C2 blend sleeves outside the core. The
// tilt is recorded explicitly; this is not a survey-grade pavement replica.
const shift=[linear(old,start,1,3)-measured(sourceStart),linear(old,finish,1,3)-measured(sourceStart+length)];
function elevation(s){const y=linear(old,s,1,3),t=(s-start)/length,dem=measured(sourceStart+s-start)+shift[0]*(1-t)+shift[1]*t;
 return y+(dem-y)*smooth((s-76)/(start-76))*smooth((road.length-76-s)/(road.length-76-finish));}
const stations=old.filter(q=>q[3]<=76||q[3]>=road.length-76).map(q=>q[3]);
for(let s=78;s<road.length-78;s+=2)stations.push(s);
stations.sort((a,b)=>a-b);
const newStart=original.length/8,values=[],offsets={...manifest.pavementOffsets},terrain=[];
for(let i=0;i<stations.length;i++){
 const s=stations[i],untouched=s<=76||s>=road.length-76,previous=old.findIndex(q=>q[3]===s),q=untouched?old[previous].slice():[linear(old,s,0,3),elevation(s),linear(old,s,2,3),s,linear(old,s,4,3),linear(old,s,5,3),0,0];
 if(!untouched){const norm=Math.hypot(q[4],q[5]);q[4]/=norm;q[5]/=norm;}
 values.push(...q);
 if(untouched&&manifest.pavementOffsets[road.start+previous]!==undefined)offsets[newStart+i]=manifest.pavementOffsets[road.start+previous];
 if(i%4===0||i===stations.length-1){const at=sourceStart+s-start,cy=measured(at);terrain.push([q[0],q[1],q[2],s,...[4,5,6,7,8,9].map(c=>clamp(measured(at,c)-cy,-18,28))].map(v=>Math.round(v*1000)/1000));}
}
const points=new Float32Array(original.length+values.length);points.set(original);points.set(values,original.length);
const added='river-of-hills.bin.gz';fs.writeFileSync(path.join(root,added),gzipSync(Buffer.from(new Float32Array(values).buffer),{level:9}));
manifest.buffers.roads.push(added);manifest.pointFloats=points.length;manifest.pavementOffsets=offsets;
manifest.sha256=createHash('sha256').update(new Uint8Array(points.buffer)).digest('hex');
road.start=newStart;road.count=values.length/8;road.name='River of Hills';road.speed=18;road.centerMarking='double-yellow';road.railPolicy='historic-open-verge';
let maxGrade=0;
for(let i=newStart;i<newStart+road.count-1;i++){
 const a=i*8,b=a+8;maxGrade=Math.max(maxGrade,Math.abs(points[b+1]-points[a+1])/Math.hypot(points[b]-points[a],points[b+2]-points[a+2]));
}
manifest.statistics.maxGrade=Math.max(manifest.statistics.maxGrade,maxGrade);
manifest.statistics.riverOfHills={measuredMetres:length,maxGrade,datumTilt:(shift[1]-shift[0])/length};
manifest.statistics.earthworks.scope='Baseline county bake; excludes the River of Hills terrain adaptation';
manifest.riverOfHills={version:1,roadId:road.id,name:road.name,core:[start,finish],sourceStations:[sourceStart,sourceStart+length],sourceSha256:createHash('sha256').update(sourceBytes).digest('hex'),sourceLocation:'CA 78 south of Midway Well Road, Imperial County, California',elevationShift:shift,terrain,bankOffsets:[-96,-36,-12,12,36,96],attribution:source.alignmentLicense};
fs.writeFileSync(path.join(root,'manifest.json.gz'),gzipSync(JSON.stringify(manifest),{level:9}));
fs.rmSync(path.join(p.root,'validated.json'),{force:true});
console.log(JSON.stringify({road:road.id,metres:road.length,measuredMetres:length,points:road.count,additionalBytes:values.length*4,coreElevation:[elevation(start),elevation(finish)],shift}));
