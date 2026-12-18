// Short offline Cycles inserts keep the active WebGPU world and its physics
// at the exact handoff location. No live streaming trips to remote campuses.
import {CUTS} from './patrol-script.js';
const W=1440,H=810,TAU=Math.PI*2;
// Small indexed strips let the main film clock own every cut, including
// mid-shot visibility changes, without a second media clock or an autoplay gate.
const strips={1:[5,4],3:[4,3]};
const noise=i=>{const a=Math.sin(i*29.453)*41717.231;return a-Math.floor(a);};
function emulsion(){
  const stock=document.createElement('canvas');
  stock.width=stock.height=192;
  const c=stock.getContext('2d'),p=c.createImageData(192,192);
  for(let i=0;i<p.data.length;i+=4){
    p.data[i]=p.data[i+1]=p.data[i+2]=Math.round(noise(i)*255);
    p.data[i+3]=43;
  }
  c.putImageData(p,0,0);
  return stock;
}
function rain(c,t,count){
  c.lineWidth=1;c.strokeStyle='rgba(214,226,240,.16)';
  c.beginPath();
  for(let i=0;i<count;i++){
    const speed=.54+noise(i+2)*.82,x=(noise(i+214)*W+W-speed*t*93)%W,y=(noise(i+5)*H+t*speed*827)%H;
    c.moveTo(x,y);c.lineTo(x-speed*1.35,y+speed*14);
  }
  c.stroke();
}
function splash(c,t){
  if(t<0)return;
  const x=635,y=569;
  c.fillStyle='rgba(255,250,229,.78)';
  c.beginPath();
  for(let i=0;i<714;i++){
    const a=noise(i+7)*TAU,b=noise(i+471),dt=t-.124*noise(i+37);
    if(dt<=0)continue;
    const height=dt*(214+b*480-801*dt);
    if(height<=0)continue;
    const d=(5+dt*229)*noise(i+57);
    c.rect(x+d*Math.cos(a),y-height+d*Math.sin(a)*.14,1.25+b*2.2,2+2.1*b);
  }
  c.fill();
  c.strokeStyle='rgba(255,245,219,.5)';
  for(let i=0;i<4;i++){
    const r=t*242-i*7;
    if(r<0)break;
    c.lineWidth=4-i;
    c.beginPath();c.ellipse(x,y,r,r*.105,0,0,TAU);c.stroke();
  }
}
function reflectedWindow(c,u){
  // Surveyed lower window of the Blender annex. Project its mirror image
  // across the wet apron, never its real counterpart (see plates.py).
  const x=W*.41589,y=H*.67819,d=Math.max(0,(u-.707)*5);
  if(d<.68){
    const glow=c.createRadialGradient(x,y,1,x,y,32);
    glow.addColorStop(0,'rgba(250,161,58,.42)');glow.addColorStop(1,'rgba(241,165,52,0)');
    c.globalAlpha=1-d/.68;
    c.fillStyle=glow;c.fillRect(x-32,y-32,64,64);
    c.fillStyle='#d1a16b';
    for(let j=-12;j<=12;j++){
      if(j===0||j===5||j===-5)continue;
      const wave=Math.sin(d*21-j*.87)*Math.min(1,d*3)*9;
      c.fillRect(x-12+wave,y+j,11,1.1);c.fillRect(x+1+wave,y+j,11,1.1);
    }
  }
  if(d>0){
    c.lineWidth=1.2;c.strokeStyle='#b3c8d7';
    c.globalAlpha=Math.max(0,.52-d*.39);
    for(let j=0;j<4;j++){
      const r=d*117-j*9;
      if(r<=0)continue;
      c.beginPath();c.ellipse(x+4,y+1,r,r*.119,0,0,TAU);c.stroke();
    }
  }
  c.globalAlpha=1;
}
function surface(c,t){
  // Broken, fluctuating glints between the ropes at Blue Hour Baths.
  c.fillStyle='#fcf7e6';
  for(let i=0;i<280;i++){
    const v=noise(i+70);
    c.globalAlpha=.12*Math.max(0,Math.sin(8*t+i*2.31));
    c.fillRect(noise(i+133)*W+Math.sin(t+i)*2,507+v*303,1+noise(i)*14*v,1+v);
  }
  c.globalAlpha=1;
}
function fescue(c,t){
  for(let j=0;j<4;j++){
    c.strokeStyle=['#353a31','#383b2e','#272d29','#191f20'][j];
    c.lineWidth=1.4;
    c.beginPath();
    for(let i=j;i<690;i+=4){
      const x=noise(i+7)*W,y=680+noise(i+71)*190;
      const h=noise(i)*74+15,gust=Math.sin(x*.011-t*2.58);
      const bend=h*(.81-noise(i+303)+.15*gust);
      c.moveTo(x,y);
      c.quadraticCurveTo(x+bend*.21,y-h*.66,x+bend,y-h);
    }
    c.stroke();
  }
}
function mist(c,t){
  for(let i=0;i<4;i++){
    c.save();
    c.translate(140+i*424+t*8,304+noise(i+37)*96);
    c.scale(1,.26);
    const v=c.createRadialGradient(0,0,2,0,0,522);
    v.addColorStop(0,'rgba(165,185,195,.18)');v.addColorStop(1,'rgba(151,165,180,0)');
    c.fillStyle=v;c.fillRect(-522,-522,1044,1044);
    c.restore();
  }
}

export function createPatrolArchive(container){
  const canvas=document.createElement('canvas');
  const width=Math.min(W,Math.max(innerWidth,innerHeight*16/9));
  canvas.width=width;canvas.height=Math.round(width*9/16);
  canvas.style.cssText='object-fit:cover;pointer-events:none';
  container.append(canvas);
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(canvas.width/W,canvas.height/H);
  const grain=c.createPattern(emulsion(),'repeat');
  const vignette=c.createRadialGradient(720,395,294,720,398,843);
  vignette.addColorStop(0,'rgba(16,12,8,0)');vignette.addColorStop(1,'rgba(17,12,9,.42)');
  const frames=new Map();
  const ready=Promise.all([1,2,3,4,5,6,7,11].map(n=>{
    const image=new Image();
    frames.set(n,image);
    image.src='/assets/patrol/frame-'+n+'.webp';
    return image.decode();
  }));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(shot,u){
    const pic=frames.get(shot);
    canvas.hidden=!pic;
    if(!pic)return;
    const old=shot<5;
    const t=u*(CUTS[shot]-CUTS[shot-1]);
    const f=Math.floor(t*18);
    const sway=!reduce&&(shot===1||shot===3);
    const x=sway?(noise(f)-.5)*3:0,y=sway?(noise(f+8)-.5)*2:0;
    if(strips[shot]){
      const [cols,rows]=strips[shot],idx=Math.min(cols*rows-1,Math.floor(u*cols*rows));
      const w=pic.naturalWidth/cols,h=pic.naturalHeight/rows;
      c.drawImage(pic,(idx%cols)*w,Math.floor(idx/cols)*h,w,h,x-2,y-2,W+4,H+4);
    }else c.drawImage(pic,x-2,y-2,W+4,H+4);
    if(old){
      if(shot===4){surface(c,t);splash(c,t-1.52);}
      c.globalAlpha=.125+noise(f+7)*.021;c.fillStyle='#ed9855';c.fillRect(0,0,W,H);
      c.globalAlpha=1;
      c.save();
      c.translate(noise(f+2)*192,noise(f+5)*192);c.fillStyle=grain;
      c.fillRect(-192,-192,W+192,H+192);
      c.restore();
      c.fillStyle='rgba(55,31,18,.35)';
      for(let i=0;i<5;i++)c.fillRect(noise(f+i*112)*W,noise(f+i*212)*H,1+noise(f+i)*3,2);
    }else{
      if(shot===11)reflectedWindow(c,u);
      if(shot===6)fescue(c,t);
      if(shot===7||shot===11)mist(c,t);
      rain(c,t,shot===11?84:210);
    }
    c.fillStyle=vignette;c.fillRect(0,0,W,H);
  }
  function dispose(){
    for(const pic of frames.values())pic.removeAttribute('src');
    frames.clear();canvas.remove();canvas.width=canvas.height=0;
  }
  return {ready,show,dispose};
}
