import * as THREE from 'three';

const noise=(n,seed)=>{let h=Math.imul(n+seed*131,374761393);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;};

// Paint loss is baked into the existing print. Keep the middle quiet: these are
// old signs that can still be read, not a layer of noise over every letter.
export function weatherSignPrint(c,w,h,seed=1,{diamond=false,paper=false}={}){
 c.save();c.globalCompositeOperation='source-atop';
 const corners=diamond?[[w/2,0],[w,h/2],[w/2,h],[0,h/2]]:[[0,0],[w,0],[w,h],[0,h]];
 const size=Math.min(w,h),rim=size*.043;
 for(let i=0;i<280;i++){
  const edge=i%4,a=corners[edge],b=corners[(edge+1)%4],t=noise(i+11,seed),inset=noise(i+37,seed)*rim*.35;
  let x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
  const dx=w/2-x,dy=h/2-y,n=Math.hypot(dx,dy)||1;x+=dx/n*inset;y+=dy/n*inset;
  const length=2+noise(i+71,seed)*size*.025,depth=1+noise(i+101,seed)*size*.012;
  c.fillStyle=['#684a32','#8c6847','#414b44',paper?'#d3c6a3':'#a9aaa0'][Math.floor(noise(i+911,seed)*4)];
  c.globalAlpha=.35+noise(i+193,seed)*.5;c.save();c.translate(x,y);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));c.beginPath();c.moveTo(-length*.35,0);c.lineTo(length*.3,-depth*.3);c.lineTo(length,depth*.4);c.lineTo(length*.45,depth);c.lineTo(-length*.15,depth*.65);c.closePath();c.fill();c.restore();
 }
 // Rain streaks and rubbed edges stop short of the important printed content.
 c.globalAlpha=.23;c.strokeStyle='#644c32';c.lineWidth=Math.max(1,w*.0015);
 for(let i=0;i<19;i++){
  const x=(.04+noise(i+271,seed)*.92)*w,y=diamond?(Math.abs(x-w/2)/(w/2))*h/2:h*.025;
  c.beginPath();c.moveTo(x,y);c.lineTo(x+w*.004,y+h*(.02+noise(i+299,seed)*.06));c.stroke();
 }
 if(!diamond){
  for(const [x,y]of [[w*.025,h*.04],[w*.975,h*.04],[w*.025,h*.96],[w*.975,h*.96]]){
   c.globalAlpha=.75;c.fillStyle='#745039';c.beginPath();c.arc(x,y,size*.010,0,Math.PI*2);c.fill();c.fillStyle='#b6b6a5';c.beginPath();c.arc(x,y,size*.0035,0,Math.PI*2);c.fill();
  }
  // A curled corner reveals an oxidized backing / old paper beneath the print.
  const x=w*.97,y=h*.97;c.globalAlpha=.9;c.fillStyle=paper?'#c5b58c':'#7b8173';c.beginPath();c.moveTo(x-w*.025,y);c.lineTo(x,y-h*.035);c.lineTo(x-w*.003,y-h*.003);c.closePath();c.fill();
 }
 c.globalAlpha=.08;c.fillStyle='#d9d0b5';for(let i=0;i<160;i++)c.fillRect(noise(i+401,seed)*w,noise(i+601,seed)*h,1,2+noise(i+801,seed)*5);
 c.restore();
}

// Small missing paint/paper corners expose the backing. UVs remain local 0..1,
// so the same geometry works for the route maps and the existing poster atlas.
export function wornSignFace(width,height,seed=1){
 const x=width/2,y=height/2,chip=width*(.014+noise(3,seed)*.012),tear=height*.025;
 const shape=new THREE.Shape();shape.moveTo(-x,-y+tear);shape.lineTo(-x+chip*.5,-y);shape.lineTo(x-chip,-y);shape.lineTo(x-chip*.7,-y+tear*.5);shape.lineTo(x,-y+tear);
 shape.lineTo(x,y-tear*1.7);shape.lineTo(x-chip,y-tear);shape.lineTo(x-chip*1.4,y);shape.lineTo(-x+chip*.4,y);shape.lineTo(-x,y-tear*.6);
 shape.lineTo(-x,-y*.30);shape.lineTo(-x+chip*.4,-y*.36);shape.lineTo(-x,-y*.42);shape.closePath();
 const g=new THREE.ShapeGeometry(shape),p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/width+.5,p.getY(i)/height+.5);
 g.parameters={width,height};g.userData.signFace=true;return g;
}
