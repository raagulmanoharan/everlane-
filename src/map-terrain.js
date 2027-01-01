import {SURVEYS} from './local-surveys.js';
import {project} from './map-projection.js';

// Continue the orthographic county relief with the local engineering surveys.
export const localRelief=view=>view.zoom>=5;
const clamp=v=>Math.max(0,Math.min(1,v));
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,c,d,x,y)=>mix(mix(a,b,x),mix(c,d,x),y);

// Each little-endian post describes finished ground or water to the nearest
// quarter metre. Interpolate cover and shore separately to avoid shading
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

// The water, roads and roof positions share one orthographic depth field.
// Limit only the display grade. This keeps even a steep back face visible
// and selectable, without changing the heights used for lighting.
export function reliefField(world,tiles,view,W=view.width,H=view.height){
  const {scale,tilt,x,z}=view;
  const step=Math.max(2,Math.ceil(Math.sqrt(W*H/49000/tilt)/scale));
  const nx=Math.ceil(W/(2*step*scale))+4;
  const ny=Math.ceil(H/(2*step*scale*tilt)*1.5)+6;
  const w=nx*2+1,h=ny*2+1,n=w*h;
  const west=Math.floor(x/step)-nx,north=Math.ceil(z/step)+ny;
  const y=new Float32Array(n),water=new Float32Array(n),cover=new Float32Array(n);
  const lift=new Float32Array(n);
  // The county terrain has a 64 m base grid. Outside an engineered
  // survey, evaluate its more expensive erosion function once per coarse
  // post, then interpolate onto this sheet. Align both grids in world space.
  const stride=Math.max(4,Math.ceil(42/step));
  const pitch=stride*step;
  const cw=Math.ceil(w/stride)+3,ch=Math.ceil(h/stride)+3;
  const left=Math.floor(west/stride),top=Math.ceil(north/stride);
  const coarse=new Float32Array(cw*ch*3),ready=new Uint8Array(cw*ch);
  const atlas=world.county,post={};
  function corner(index){
    if(ready[index])return;
    ready[index]=1;
    const u=(left+index%cw)*pitch,v=(top-Math.floor(index/cw))*pitch,k=index*3;
    const sea=atlas.waterLevelAt(u,v);
    coarse[k]=sea??atlas.terrainAt(u,v);
    coarse[k+1]=+(sea!=null);
    coarse[k+2]=sea==null?world.forestAt?.(u,v,null)??0:0;
  }
  function sample(i,a,b){
    return blend(coarse[i],coarse[i+3],coarse[i+cw*3],coarse[i+cw*3+3],a,b);
  }
  const grade=step*.73;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i,gx=west+i,gz=north-j;
    post.weight=0;
    for(const tile of tiles)if(sounding(tile,gx*step,gz*step,post))break;
    const t=post.weight;
    if(t>0){
      y[k]=post.level*t;
      water[k]=post.water*t;
      cover[k]=post.cover*t;
    }
    if(t<1){
      const u=gx/stride-left,v=top-gz/stride,index=(v|0)*cw+(u|0),m=index*3;
      corner(index);corner(index+1);corner(index+cw);corner(index+cw+1);
      const a=u%1,b=v%1;
      y[k]+=(1-t)*sample(m,a,b);
      water[k]+=(1-t)*sample(m+1,a,b);
      cover[k]+=(1-t)*sample(m+2,a,b);
    }
    // The county camera looks from the south. A positive rise pushes the
    // projected northing up. Constrain the two slope directions equally.
    const rise=y[k]*1.13;
    lift[k]=j?Math.max(lift[k-w]-grade,Math.min(lift[k-w]+grade,rise)):rise;
  }
  // Filter the height displacement only, never the sampled sea mask.
  // The positive kernel also preserves the bound on display grade.
  const smoothed=new Float32Array(n);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i;
    smoothed[k]=(lift[i?k-1:k]+2*lift[k]+lift[i<w-1?k+1:k])*.25;
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i;
    lift[k]=(smoothed[j?k-w:k]+2*smoothed[k]+smoothed[j<h-1?k+w:k])*.25;
  }
  function surface(u,v){
    const a=Math.max(0,Math.min(w-1,u/step-west));
    const b=Math.max(0,Math.min(h-1,north-v/step));
    const i=Math.min(a|0,w-2),j=Math.min(b|0,h-2),k=j*w+i;
    return blend(lift[k],lift[k+1],lift[k+w],lift[k+w+1],a-i,b-j);
  }
  return {w,h,west,north,step,y,lift,water,cover,surface};
}

// Two scales of hill shade, a soft directional shadow into the valleys
// and an occlusion term under the outer lips of the road cuts.
function illuminate({w,h,y,step,lift,cover,water,west,north}){
  const n=w*h;
  const light=new Float32Array(n);
  const rocks=new Float32Array(n);
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
    const k=j*w+i;
    const dx=(y[k+1]-y[k-1])/(2*step),dz=(y[k-w]-y[k+w])/(2*step);
    const slope=dx*dx+dz*dz;
    const facing=(.64+1.6*dx+1.18*dz)/Math.sqrt(1+5*slope);
    const hollow=(y[k-w]+y[k+w]+y[k+1]+y[k-1]-4*y[k])/step;
    let horizon=0;
    for(let r=2;r<=16&&r<i&&j+r<h;r*=2)
      horizon=Math.max(horizon,(lift[k+r*w-r]-lift[k])/(r*step));
    const shade=clamp((horizon-.26)*1.4);
    const jitter=noise(west+i,north-j)-.5;
    const wood=clamp((cover[k]-.12)*1.22+jitter*.42);
    cover[k]=wood;
    const stone=clamp((Math.sqrt(slope)-.16)*1.9+(y[k]-215)/500+jitter*.22);
    rocks[k]=stone;
    // The tangent changes by a fraction of a metre between shallow
    // survey posts. Keep the lowland meadow quieter than the rock.
    light[k]=Math.max(.23,.56+facing*.62-clamp(hollow*.7)*.19-shade*.36+jitter*.10)*
      (1-.23*wood)*(1-.38*water[k]);
  }
  return {light,rocks};
}

// Fine mottling is fixed to the ground. Cache the little band-limited
// pattern once instead of evaluating noise for every pixel on every zoom.
let screeTile;
function scree(){
  const tile=new Float32Array(256*256);
  for(const wavelength of [1,3,8,16]){
    const count=Math.round(256/wavelength),frequency=count/256;
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      const a=i*frequency,b=j*frequency,x=a|0,y=b|0,xx=(x+1)%count,yy=(y+1)%count;
      tile[i+j*256]+=blend(noise(x,y),noise(xx,y),noise(x,yy),noise(xx,yy),a-x,b-y)-.5;
    }
  }
  return tile;
}

// A column of the relief projects to a column of the image. Each span
// between adjacent projected heights is rasterised once. No triangle
// sorting, second 3D context or frame-loop work while driving.
function raster(g,view,W,H){
  const {w,h,west,north,step,lift,cover,water}=g;
  const {light,rocks}=illuminate(g);
  const detail=screeTile??=scree();
  const {x,z,scale,tilt,local}=view;
  const origin=z+local(x,z);
  const density=Math.min(1,Math.sqrt(665000/(W*H)));
  const canvas=document.createElement('canvas');
  const rw=canvas.width=Math.ceil(W*density),rh=canvas.height=Math.ceil(H*density);
  const brush=canvas.getContext('2d');
  const frame=brush.createImageData(rw,rh),rgba=frame.data;
  const sy=scale*tilt*rh/H;
  for(let i=0;i<rw;i++){
    const a=(x+((i+.5)/rw-.5)*W/scale)/step-west;
    const col=a|0,t=a-col;
    let row=0,j=0;
    let up,n0=0,f0=0,s0=0,r0=0;
    for(;j<h&&row<rh;j++){
      const k=j*w+col;
      const down=rh/2+(origin-(north-j)*step-mix(lift[k],lift[k+1],t))*sy;
      const n1=mix(light[k],light[k+1],t);
      const f1=mix(cover[k],cover[k+1],t);
      const s1=mix(water[k],water[k+1],t);
      const r1=mix(rocks[k],rocks[k+1],t);
      const span=down-up||1;
      const edge=j===h-1?rh:Math.min(rh,Math.ceil(down-.5));
      for(;row<edge;row++){
        const v=j?clamp((row+.5-up)/span):1;
        const lit=mix(n0,n1,v),forest=mix(f0,f1,v),sea=mix(s0,s1,v),stone=mix(r0,r1,v);
        const l=(row*rw+i)*4;
        const tx=i+(x*scale*density|0),ty=row-(origin*sy|0);
        const grain=detail[(tx&255)+((ty&255)<<8)];
        if(sea>.5){
          const surf=1-sea;
          const ripple=detail[((tx>>2)&255)+(((ty*2+(tx>>4))&255)<<8)];
          const glint=4*grain+8*ripple+85*surf*surf;
          rgba[l]=19+glint;
          rgba[l+1]=45+glint+48*surf;
          rgba[l+2]=53+glint+40*surf;
        }else{
          const strata=detail[((tx+(ty>>1))&255)+(((ty-(tx>>2))&255)<<8)];
          const strand=sea*sea*153;
          const grit=(grain*(14+stone*18)+strata*stone*19+strand)*lit;
          rgba[l]=mix(67-32*forest,111,stone)*lit+grit+2;
          rgba[l+1]=mix(68-20*forest,109,stone)*lit+grit+8;
          rgba[l+2]=mix(54-19*forest,103,stone)*lit+grit+12;
        }
        rgba[l+3]=255;
      }
      up=down;n0=n1;f0=f1;s0=s1;r0=r1;
    }
  }
  brush.putImageData(frame,0,0);
  return canvas;
}

// Source rectangles of the existing Blender miniatures on landmarks.webp.
// Centre individual structures on their surveyed foundations. Group models
// use the campus origin as their registration point.
const models={
  keeper_pier:[832,1209,94,113,0],north_observatory:[2320,58,85,95,1],
  orchard_screen:[1304,169,121,85],blue_hour_lido:[780,195,126,66,2],
  echo_underpass:[1603,530,105,59],last_mile_overlook:[2705,538,117,76],
  hollow_grove:[882,657,82,52],reservoir_steps:[2449,1082,113,89,3],
  winter_conservatory:[947,1083,142,77],departure_court:[2287,1200,114,76,1],
  sad_hill:[2495,1312,162,78],relay_garden:[1485,1397,179,130]
};

function miniatures(c,view,tiles,atlas,art){
  const bounds=[];
  const {x,z,scale,tilt,width,height}=view;
  function lot(x,z,w,d,angle=0,rise=6){
    const [u,v]=project(view,x,z);
    const radius=(w+d)*scale/2;
    if(radius<2||u < -radius||u>width+radius||v < -radius||v>height+radius)return;
    const heightScale=.68;
    const h=Math.min(rise,Math.min(w,d)*.67)*scale*heightScale;
    const tone=noise(x|0,z|0),sw=Math.sin(angle),cw=Math.cos(angle);
    const corner=(a,b,r)=>[u+scale*(a*cw-b*sw),v+scale*tilt*(a*sw+b*cw)-r];
    function face(color,...corners){
      c.fillStyle=color;
      c.beginPath();c.moveTo(...corners.at(-1));
      for(const q of corners)c.lineTo(...q);
      c.fill();
    }
    const x0=-w/2,x1=w/2,z0=-d/2,z1=d/2;
    const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    const walls=corners.map(([a,b])=>corner(a,b,0));
    const roof=corners.map(([a,b])=>corner(a,b,h));
    c.save();c.translate(h*.48,-h*.51);
    face('#0a0f138c',...walls);c.restore();
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      if(walls[i][0]<=walls[j][0])continue;
      face(i%2?'#292c2b':'#393935',walls[i],walls[j],roof[j],roof[i]);
    }
    const ridge=h+Math.min(3,Math.min(w,d)*.12)*scale;
    const left=w>d?corner(x0,0,ridge):corner(0,z0,ridge);
    const right=w>d?corner(x1,0,ridge):corner(0,z1,ridge);
    const a=w>d?0:1;
    face(tone<.35?'#5b5b54':'#6e695e',roof[a],roof[a+1],right,left);
    face(tone<.35?'#78776d':'#928873',roof[(a+2)%4],roof[(a+3)%4],left,right);
    if(h>=5&&w*scale>12&&d*scale>8){
      c.fillStyle='#34342f';
      c.fillRect(left[0]*.7+right[0]*.3,left[1]*.7+right[1]*.3-2*scale,1.5*scale,2.2*scale);
    }
  }
  if(scale>=.32&&atlas.districts?.within){
    const reach=Math.max(width,height/tilt)/(2*scale);
    for(const l of atlas.districts.within(x,z,reach,true))lot(l.x,l.z,l.width,l.depth,l.angle,l.height);
  }
  for(const tile of tiles){
    const model=models[tile.id];
    const shown=art?.naturalWidth&&model&&scale>=.115;
    for(const [i,p] of tile.lots.entries())if(!shown||model[4]!==i)lot(...p);
    if(!shown)continue;
    const [sx,sy,w,d,base]=model;
    const [mx,mz]=base==null?[tile.anchor.x,tile.anchor.z]:tile.lots[base];
    const [u,v]=project(view,mx,mz);
    const tower=tile.id==='keeper_pier'||tile.id==='north_observatory';
    const size=Math.min(w*1.15,Math.max(tower?34:26,scale*(tower?78:102)));
    const x0=u-size/2,y0=v-size*d/w*(tower?.79:.55);
    c.save();c.shadowColor='#071015ce';c.shadowBlur=4;c.shadowOffsetX=3;c.shadowOffsetY=-2;
    c.drawImage(art,sx,sy,w,d,x0,y0,size,size*d/w);
    c.restore();
    bounds.push([x0-2,y0-2,x0+size+2,y0+size*d/w+2]);
  }
  return bounds;
}

function sheet(world,view,tiles,art){
  const {width,height,scale,tilt,x,z}=view;
  const pad=72,W=Math.ceil(width)+pad*2,H=Math.ceil(height)+pad*2;
  const canvas=document.createElement('canvas');
  const ratio=Math.min(1.5,devicePixelRatio||1,2300/Math.max(W,H));
  canvas.width=W*ratio;canvas.height=H*ratio;
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  const field=reliefField(world,tiles,view,W,H);
  const camera={...view,width:W,height:H,local:field.surface};
  c.drawImage(raster(field,camera,W,H),0,0,W,H);
  // Handfuls of the same Blender tree crowns as the county overview.
  // Positions refer to the survey grid so dragging the chart moves the
  // canopy with its hills. The marks indicate cover, not individual trees.
  if(art?.naturalWidth){
    const {w,h,cover,water,west,north,step}=field;
    c.save();
    for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
      const k=i+j*w,gx=west+i,gz=north-j;
      const mass=cover[k];
      if(mass<.14||water[k]>.05||noise(gx,gz*17)>mass*.23)continue;
      if(water[k-1]+water[k+1]+water[k-w]+water[k+w]>.24)continue;
      const u=(gx+noise(gx*3,gz)-.5)*step,v=(gz+noise(gx,gz)-.5)*step;
      // Keep the platform, working yard and pier open on the chart.
      if(tiles.some(t=>t.anchor&&Math.abs(u-t.anchor.x)<98&&Math.abs(v-t.anchor.z)<86))continue;
      const [a,b]=project(camera,u,v);
      if(a<-15||a>W+15||b<-15||b>H+15)continue;
      const size=(7+noise(gz,gx)*13)*Math.min(1.35,.64+scale);
      c.globalAlpha=.43+mass*.46;
      c.drawImage(art,882,657,82,52,a-size*.5,b-size*.53,size,size*.63);
    }
    c.restore();
  }
  const bounds=miniatures(c,camera,tiles,world.county,art);
  return {canvas,bounds,x,z,scale,tilt,width,height,pad,W,H,local:field.surface,art:art?.naturalWidth};
}

export function createMapTerrain(world,redraw){
  const cache=new Map();
  let frame;
  function paint(c,view,art){
    if(!localRelief(view))return;
    const {width,height,scale,tilt,x,z}=view;
    const local=SURVEYS.filter(t=>Math.abs(t.x-x)<t.w*t.step+width/(2*scale)
      &&Math.abs(t.z-z)<t.h*t.step+height/(2*scale*tilt))
      .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,3);
    for(const [tile,slot] of cache)if(!local.includes(tile)){
      slot.controller.abort();cache.delete(tile);frame=null;
    }
    for(const tile of local)if(!cache.has(tile)){
      const controller=new AbortController(),slot={controller};
      cache.set(tile,slot);
      readGrid(tile,controller.signal).then(grid=>{
        if(controller.signal.aborted)return;
        const anchor=world.authored().plan(tile.id);
        slot.data={...tile,grid,anchor};frame=null;redraw();
      }).catch(e=>{if(!controller.signal.aborted)console.warn('Local map using county relief',tile.id,e);});
    }
    const drift=frame?z-frame.z+frame.local(x,z)-frame.local(frame.x,frame.z):0;
    if(!frame||frame.width!==width||frame.height!==height||frame.scale!==scale||
       frame.art!==art?.naturalWidth||scale*Math.max(Math.abs(x-frame.x),Math.abs(drift)*tilt)>=frame.pad-2){
      frame=sheet(world,view,Array.from(cache.values(),s=>s.data).filter(Boolean),art);
    }
    view.local=frame.local;
    const dy=z-frame.z+view.local(x,z)-view.local(frame.x,frame.z);
    const ox=(frame.x-x)*scale-frame.pad,oy=dy*scale*tilt-frame.pad;
    c.drawImage(frame.canvas,ox,oy,frame.W,frame.H);
    return frame.bounds.map(([a,b,u,v])=>[a+ox,b+oy,u+ox,v+oy]);
  }
  paint.release=()=>{
    if(frame)frame.canvas.width=frame.canvas.height=1;
    frame=null;
  };
  paint.dispose=()=>{
    for(const slot of cache.values())slot.controller.abort();
    cache.clear();paint.release();
  };
  return paint;
}
