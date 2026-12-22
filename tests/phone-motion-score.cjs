// A single-frame excursion is a local brightness peak or trough that
// reverses by at least 10 code values in both adjacent frames. This detects
// flickering edges on the slow camera move. Rain, motion and changing
// reflections also move pixels, so retain the captures for visual review.
const fs=require('node:fs');
const {PNG}=require('pngjs');
const assert=require('node:assert/strict');
const regions={grass:[12,155,232,312],forest:[265,50,605,190],road:[664,341,904,483],car:[443,268,637,380],rail:[265,249,450,375]};
function stats(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 return {p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)]};
}
function score(dir,n){
 const report=JSON.parse(fs.readFileSync(dir+'/run.json'));
 assert(report.passed&&!report.noRaster);
 const frames=report.frames.slice(0,n);
 const scores=Object.fromEntries(Object.keys(regions).map(k=>[k,{events:0,area:0,absDelta:0,contrast:0,edge:0}]));
 let a,b;
 for(let i=0;i<frames.length;i++){
  const {width,height,data}=PNG.sync.read(fs.readFileSync(dir+'/'+String(i).padStart(3,'0')+'.png'));
  assert.equal(width,1080);assert.equal(height,499);
  const c=new Float32Array(width*height);
  for(let j=0;j<c.length;j++)c[j]=data[j*4]*.2126+data[j*4+1]*.7152+data[j*4+2]*.0722;
  if(i>=4)for(const [name,[x0,y0,x1,y1]] of Object.entries(regions)){
   const s=scores[name];
   let sum=0,square=0;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const p=y*width+x,l=b[p],u=l-a[p],v=l-c[p];
    if((u>10&&v>10)||(u< -10&&v< -10))s.events++;
    s.absDelta+=Math.abs(v);s.area++;sum+=l;square+=l*l;
    s.edge+=Math.abs(l-b[p+1])+Math.abs(l-b[p+width]);
   }
   const area=(x1-x0)*(y1-y0);
   s.contrast+=Math.sqrt(square/area-(sum/area)**2);
  }
  a=b;b=c;
 }
 for(const s of Object.values(scores)){
   s.meanDelta=s.absDelta/s.area;s.meanGradient=s.edge/(s.area*2);s.contrast/=frames.length-4;
   delete s.absDelta;delete s.edge;
 }
 const cost=frames.slice(4);
 return {count:frames.length,scores,ms:stats(cost.map(f=>f.readback)),triangles:stats(cost.map(f=>f.triangles)),calls:stats(cost.map(f=>f.calls)),peak:Math.max(...frames.map(f=>f.graphics))};
}
const [src,dst,n]=process.argv.slice(2);
const paths=[src,dst].map(name=>'artifacts/phone-motion/'+name);
const [a,b]=paths.map(d=>JSON.parse(fs.readFileSync(d+'/run.json')));
assert.deepEqual(a.start.canvas,b.start.canvas);assert.equal(a.start.renderer,b.start.renderer);
for(const [i,frame] of a.frames.slice(0,+n||a.frames.length).entries()){
 assert.deepEqual(frame.eye,b.frames[i].eye);assert.deepEqual(frame.angle,b.frames[i].angle);
}
const [before,after]=paths.map(d=>score(d,+n||a.frames.length));
console.log(JSON.stringify({regions,before,after},null,2));
