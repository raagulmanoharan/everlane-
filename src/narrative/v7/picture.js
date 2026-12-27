import {CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace,MathUtils} from 'three';
import {townAddresses,FIELD} from '../v6-route.js';

const S=MathUtils.smoothstep;
const cars=[
  [55,61,.55,3],[133,67,.59,4],[278,75,1.58,9],[453,59,.61,5],
  [5,130,.95,2],[142,139,.99,1],[320,145,1.1,6],[488,127,1,7],
  [79,239,1.38,0],[252,262,1.32,8],[428,247,1.36,2]
];
// A monochrome reel on the surveyed metal sheet. Coordinates are in
// the projection booth's film gate. No overlay or camera cut.
function expose(c,t,returning){
  const fill=(x,y,w,h,colour)=>{c.fillStyle=colour;c.fillRect(x,y,w,h);};
  const glow=(x,y,r,level)=>{
    const halo=c.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,'rgba(255,252,215,'+level+')');
    halo.addColorStop(.32,'rgba(255,234,190,'+.53*level+')');
    halo.addColorStop(1,'rgba(239,223,187,0)');
    fill(x-r,y-r,2*r,2*r,halo);
  };
  const sky=c.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#181e22');sky.addColorStop(.4,'#595955');sky.addColorStop(1,'#212425');
  fill(0,0,512,256,returning?'#c7bfa8':sky);
  if(returning){
    for(let i=0;i<7;i++)glow(72*i+35,180,168,S(t,8+i*.82,8.3+i*.82));
  }else{
    // A slow optical push on the old reel isolates the back row as the
    // lamps answer. The screen, player camera and car stay where they are.
    const zoom=1+.67*S(t,5.8,12.4);
    c.save();
    c.translate(256+22/zoom,123-48/zoom);
    c.scale(zoom,zoom);
    c.translate(-278,-75);
    for(const [x,y,size,n] of cars){
      c.save();c.translate(x,y);c.scale(size,size);
      const paint=n===9?'#ebe6cf':n%2?'#757571':'#323635';
      fill(-49,8,98,11,'#171818');
      c.beginPath();c.moveTo(-56,10);c.lineTo(-55,-16);c.lineTo(-40,-24);
      c.lineTo(-32,-43);c.lineTo(32,-43);c.lineTo(40,-24);c.lineTo(55,-16);
      c.lineTo(56,10);c.fillStyle=paint;c.fill();
      fill(-32,-40,64,15,'#1d2427');fill(-2,-40,3,15,paint);
      fill(-47,-18,94,2,'#aaa89a');fill(-24,-12,48,13,'#232426');
      fill(-57,4,114,3,'#b1ae9f');fill(-13,3,26,8,'#595954');
      for(const side of [-1,1]){
        const xx=side*39,light=t>=6+n*.49&&!(n===9&&side>0);
        // Keep the dead light visibly dark against the off-white body.
        if(n===9)fill(xx-14,-17,27,21,'#151819');
        fill(xx-9,-14,20,16,light?n===9?'#fffedf':'#d3cbb4':'#1a1c1e');
        if(light){
          glow(xx,-7,n===9?29:21,n===9?1:.78);
          if(n===9){
            c.beginPath();c.moveTo(xx-7,1);c.lineTo(xx+7,1);
            c.lineTo(xx+21,43);c.lineTo(xx-24,43);
            const spill=c.createLinearGradient(0,0,0,43);
            spill.addColorStop(0,'rgba(255,240,187,.8)');
            spill.addColorStop(1,'rgba(255,236,200,0)');
            c.fillStyle=spill;c.fill();
          }
          for(let j=0;j<15;j++)fill(xx-7+Math.sin(j*5)*3,21+j*1.8,15,1,'rgba(240,217,171,.35)');
        }
      }
      c.restore();
    }
    c.restore();
  }
  for(let i=0;i<38;i++)fill((i*71+5*t)%512,(i*i*47+t*11)%256,1,1.6,'#fcf3d280');
  fill(0,0,512,256,'rgba(18,15,13,'+(.035+.025*Math.sin(8*t))+')');
}
export function createPicture({world,scene}){
  const p=townAddresses(world.county).cinema,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  let screen,ctx,frame=-1;
  function dispose(){
    if(!screen)return;
    screen.removeFromParent();screen.geometry.dispose();screen.material.map.dispose();screen.material.dispose();
    screen=ctx=null;frame=-1;
  }
  function update(state){
    const first=state.cinema?.take==='field';
    const time=state.elapsed-(first?state.cinema.at:state.effects.second);
    const end=first?16:20;
    if((!first&&state.effects.secondLeft)||!(time>=0&&time<end))return dispose();
    if(!screen){
      const canvas=document.createElement('canvas');
      canvas.width=512;canvas.height=256;ctx=canvas.getContext('2d');
      const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
      screen=new Mesh(new PlaneGeometry(FIELD.width-.16,FIELD.height-.14),
        new MeshBasicMaterial({map,transparent:true,depthWrite:false}));
      screen.name='The last house';
      screen.position.set(p.x+.058*c+FIELD.z*s,p.y+FIELD.y,p.z-.058*s+FIELD.z*c);
      screen.rotation.y=p.yaw+Math.PI/2;
      scene.add(screen);
    }
    const tick=Math.floor(time*12);
    if(frame===tick)return;
    frame=tick;expose(ctx,time,!first);
    screen.material.color.setScalar(first?2.18:1.74);
    screen.material.opacity=S(time,0,.86)*(1-S(time,end-(first?.21:3),end));
    screen.material.map.needsUpdate=true;
  }
  return {update,dispose};
}
