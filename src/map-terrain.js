import {SURVEYS} from './local-surveys.js';
import {project} from './map-projection.js';

// Above the county overview, read distance and height in true plan.
export const paper=view=>view.zoom>=5;
const clamp=v=>Math.max(0,Math.min(1,v));
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,c,d,x,y)=>mix(mix(a,b,x),mix(c,d,x),y);
export const contourInterval=scale=>scale<.18?25:scale<.7?10:5;

// Each little-endian post describes finished ground or water to the nearest
// quarter metre. Interpolate cover and shore separately to avoid contouring
// the lake bed. Tile edges fade into the county DEM away from the approaches.
export function sounding(tile,x,z,out){
  const {step,w,h,grid}=tile;
  const u=(x-tile.x)/step+w,v=(z-tile.z)/step+h;
  if(u<0||v<0||u>=2*w||v>=2*h)return false;
  const i=u|0,j=v|0,dx=u-i,dz=v-j,stride=w*2+1,k=j*stride+i;
  const a=grid[k],b=grid[k+1],c=grid[k+stride],d=grid[k+stride+1];
  out.level=blend(a&4095,b&4095,c&4095,d&4095,dx,dz)*.25-128;
  out.water=blend(+(a>=61440),+(b>=61440),+(c>=61440),+(d>=61440),dx,dz);
  out.cover=blend(a>>12,b>>12,c>>12,d>>12,dx,dz)/14;
  out.weight=clamp(Math.min(u,v,2*w-u,2*h-v)/13);
  return true;
}

async function readGrid(tile,signal){
  const response=await fetch('/assets/relief/local/'+tile.id+'.bin.gz',{signal});
  if(!response.ok)throw Error('Survey '+response.status);
  let data=await response.arrayBuffer();
  // Some hosts transparently decode gzip. Check the expected size first.
  const bytes=(2*tile.w+1)*(2*tile.h+1)*2;
  if(data.byteLength!==bytes)data=await new Response(new Blob([data]).stream()
    .pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(data.byteLength!==bytes)throw Error('Incomplete local survey');
  return new Uint16Array(data);
}

function noise(i,j){
  let a=Math.imul(i,0x1f123bb5)^Math.imul(j,0x5f356495);
  a=Math.imul(a^(a>>>16),0x45d9f3b);
  return ((a^(a>>>16))>>>0)/4294967296;
}

// Intersection of one horizontal plane with a square of the survey.
// A saddle has four edge hits. Resolve it using the centre height.
function isoline(path,a,b,c,d,h,x,y,size){
  const ab=(a<h)!==(b<h),bc=(b<h)!==(c<h),cd=(c<h)!==(d<h),da=(d<h)!==(a<h);
  if(!(ab||bc||cd||da))return;
  let start=true;
  function vertex(u,v){
    if(start)path.moveTo(u,v);else path.lineTo(u,v);
    start=!start;
  }
  const flip=ab&&bc&&cd&&da&&((a+b+c+d<h*4)!==(a<h));
  if(flip)vertex(x,y+size*(h-a)/(d-a));
  if(ab)vertex(x+size*(h-a)/(b-a),y);
  if(bc)vertex(x+size,y+size*(h-b)/(c-b));
  if(cd)vertex(x+size*(h-d)/(c-d),y+size);
  if(da&&!flip)vertex(x,y+size*(h-a)/(d-a));
}

function sheet(world,view,tiles){
  const {width,height,scale}=view;
  // Survey a gutter so a short drag just translates the cached paper.
  const pad=68,W=Math.ceil(width)+pad*2,H=Math.ceil(height)+pad*2;
  const density=Math.min(1.6,devicePixelRatio||1,2400/Math.max(W,H));
  const canvas=document.createElement('canvas');
  canvas.width=W*density;canvas.height=H*density;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  const step=Math.max(2,Math.ceil(Math.max(7,Math.sqrt(W*H/27500))/scale)),gap=scale*step;
  const gx=Math.floor((view.x-W/(2*scale))/step)-1;
  const gz=Math.ceil((view.z+H/(2*scale))/step)+1;
  const x0=(gx*step-view.x)*scale+W/2,y0=(view.z-gz*step)*scale+H/2;
  const cols=Math.ceil(W/gap)+4,rows=Math.ceil(H/gap)+4;
  const n=cols*rows,Y=new Float32Array(n),water=new Float32Array(n),forest=new Float32Array(n);
  const hill=document.createElement('canvas');
  hill.width=cols;hill.height=rows;
  const brush=hill.getContext('2d'),image=brush.createImageData(cols,rows);
  const atlas=world.county,out={};
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=i+cols*j,x=(gx+i)*step,z=(gz-j)*step;
    out.weight=0;
    for(const tile of tiles)if(sounding(tile,x,z,out))break;
    const t=out.weight;
    if(t>0){Y[k]=out.level*t;water[k]=out.water*t;forest[k]=out.cover*t;}
    if(t<1){
      const level=atlas.waterLevelAt(x,z);
      Y[k]+=(level??atlas.terrainAt(x,z))*(1-t);
      water[k]+=level==null?0:1-t;
      if(level==null)forest[k]+=(world.forestAt?.(x,z,null)??0)*(1-t);
    }
  }

  const interval=contourInterval(scale),major=interval===25?4:5;
  const fine=new Path2D(),bold=new Path2D(),coast=new Path2D();
  const treeLine=new Path2D(),treeWash=new Path2D(),labels=[];
  const occupied=new Set();
  for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++){
    const k=i+cols*j,x=x0+i*gap,y=y0+j*gap;
    const a=Y[k],b=Y[k+1],c=Y[k+1+cols],d=Y[k+cols];
    const waterMax=Math.max(water[k],water[k+1],water[k+cols],water[k+1+cols]);
    const wood=clamp((forest[k]-.29)*1.28);
    const light=clamp(.5+(Y[k+1]+Y[k+cols]-Y[k-1]-Y[k-cols])/(1.7*step))-.5;
    const tint=light*37+(noise(gx+i,gz-j)-.5)*8;
    const wet=clamp((water[k]-.32)*3);
    image.data[k*4]=mix(235-wood*65+tint,131,wet);
    image.data[k*4+1]=mix(222-wood*47+tint,164,wet);
    image.data[k*4+2]=mix(189-wood*60+tint,162,wet);
    image.data[k*4+3]=255;
    if(waterMax>.02){
      isoline(coast,water[k],water[k+1],water[k+cols+1],water[k+cols],.5,x,y,gap);
      continue;
    }
    const lo=Math.floor(Math.min(a,b,c,d)/interval)+1,hi=Math.floor(Math.max(a,b,c,d)/interval);
    for(let band=lo;band<=hi;band++){
      const h=band*interval,heavy=band%major===0;
      if(!heavy&&hi-lo>3)continue;
      isoline(heavy?bold:fine,a,b,c,d,h,x,y,gap);
      if(!heavy||(a<h)===(b<h)||noise(gx+i,gz-j)>.17)continue;
      const u=x+gap*(h-a)/(b-a);
      if(u<75||u>W-75||y<100||y>H-122)continue;
      const col=Math.floor(u/140),row=Math.floor(y/84),address=col+100*row;
      if(occupied.has(address))continue;
      for(let h=-1;h<=1;h++)for(let w=-1;w<=1;w++)occupied.add(address+w+h*100);
      let angle=Math.atan2(a-b,d-a);
      if(angle>Math.PI/2)angle-=Math.PI;
      if(angle< -Math.PI/2)angle+=Math.PI;
      labels.push([u,y,angle,h]);
    }
    // Conventional plan symbols indicate woodland, never individual trees.
    if(wood>.43&&noise(gx+i*5,gz-j)<wood*.29){
      const r=1.4+noise(gx+i,gz-j*3)*1.4;
      const u=x+gap*(noise(gz-j,gx+i)-.5),v=y+gap*(noise(gx+i*17,gz-j)-.5);
      treeWash.moveTo(u+r*2.1,v);treeWash.arc(u,v,r*2.1,0,Math.PI*2);
      treeLine.moveTo(u-r,v+r);treeLine.lineTo(u,v-r*1.7);treeLine.lineTo(u+r,v+r);
      treeLine.moveTo(u,v+.2);treeLine.lineTo(u,v+r*1.7);
    }
  }
  brush.putImageData(image,0,0);
  ctx.fillStyle='#e7d9b8';ctx.fillRect(0,0,W,H);
  ctx.drawImage(hill,x0-gap*.5,y0-gap*.5,cols*gap,rows*gap);
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.fillStyle='#5365361d';ctx.fill(treeWash);
  const pen=(path,color,size)=>{ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke(path);};
  pen(treeLine,'#42593287',.79);
  pen(coast,'#edf0cfcc',4);pen(coast,'#344c49cc',1.36);
  pen(fine,'#6f543f80',.68);pen(bold,'#63482fcc',1.12);
  ctx.fillStyle='#593d2c';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='italic 12px Georgia,serif';ctx.strokeStyle='#eaddbbde';ctx.lineWidth=4;
  for(const [x,y,angle,value] of labels){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.strokeText(value+' m',0,0);ctx.fillText(value+' m',0,0);ctx.restore();
  }
  // Ground footprints share the driver's real axes, including rotated sites.
  ctx.fillStyle='#86644796';ctx.strokeStyle='#453727aa';ctx.lineWidth=.9;
  function block(x,z,w,d,angle=0){
    const [u,v]=project(view,x,z);
    const x0=u+pad,y0=v+pad,r=(w+d)*scale/2;
    if(x0 < -r||x0>W+r||y0 < -r||y0>H+r)return;
    ctx.save();ctx.translate(x0,y0);ctx.rotate(angle);
    ctx.fillRect(-w*scale/2,-d*scale/2,w*scale,d*scale);
    ctx.strokeRect(-w*scale/2,-d*scale/2,w*scale,d*scale);
    ctx.restore();
  }
  for(const tile of tiles)for(const lot of tile.lots)block(...lot);
  // Use the same district grid as streaming. Avoid resolving a city's
  // entire set of building parcels on the phone or at regional scales.
  if(scale>=.32&&atlas.districts?.within){
    const reach=Math.max(W,H)/(2*scale);
    for(const lot of atlas.districts.within(view.x,view.z,reach))
      block(lot.x,lot.z,lot.width,lot.depth,lot.angle);
  }
  return {canvas,x:view.x,z:view.z,scale,width,height,pad,W,H};
}

export function createMapTerrain(world,redraw){
  // No network traffic or survey canvases on the title, HUD or overview.
  const cache=new Map();
  let frame;
  return function paint(c,view){
    if(!paper(view))return;
    const {width,height,scale,x,z}=view;
    const local=SURVEYS.filter(t=>Math.abs(t.x-x)<t.w*t.step+width/(2*scale)
      &&Math.abs(t.z-z)<t.h*t.step+height/(2*scale))
      .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,3);
    for(const [tile,slot] of cache)if(!local.includes(tile)){
      slot.controller.abort();cache.delete(tile);frame=null;
    }
    for(const tile of local)if(!cache.has(tile)){
      const controller=new AbortController(),slot={controller};
      cache.set(tile,slot);
      readGrid(tile,controller.signal).then(grid=>{
        if(controller.signal.aborted)return;
        slot.data={...tile,grid};frame=null;redraw();
      }).catch(e=>{if(!controller.signal.aborted)console.warn('Local map using county relief',tile.id,e);});
    }
    if(!frame||frame.width!==width||frame.height!==height||frame.scale!==scale||
       scale*Math.max(Math.abs(x-frame.x),Math.abs(z-frame.z))>=frame.pad-2){
      frame=sheet(world,view,Array.from(cache.values(),s=>s.data).filter(Boolean));
    }
    c.drawImage(frame.canvas,(frame.x-x)*scale-frame.pad,(z-frame.z)*scale-frame.pad,frame.W,frame.H);
  };
}
