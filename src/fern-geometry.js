import * as THREE from 'three';
const random=(seed,i)=>{const n=Math.sin(seed*17.7+i*127.1)*43758.5453;return n-Math.floor(n);};

// Compound pinnae live in one shared cutout atlas. Curved frond ribbons supply
// the three-dimensional shape, avoiding large flat triangular leaflets.
export function createFernAtlas(){
 const w=256,h=512,canvas=document.createElement('canvas');canvas.width=w*3;canvas.height=h;const ctx=canvas.getContext('2d');
 for(let variant=0;variant<3;variant++){
  ctx.save();ctx.translate(variant*w,0);const center=w*.5,stemBottom=h-3,tip=18;
  ctx.strokeStyle='rgb(117,132,91)';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(center,stemBottom);ctx.quadraticCurveTo(center-5,h*.45,center,tip);ctx.stroke();
  const pairs=19+variant*2;
  for(let row=0;row<pairs;row++){
   const t=(row+1)/(pairs+2),y=stemBottom-t*(stemBottom-tip),span=Math.pow(Math.sin(Math.PI*t),.8)*(w*.43)*(1-t*.22);
   for(const side of [-1,1]){
    const endX=center+side*span,endY=y-span*.24;ctx.strokeStyle='rgb(130,143,109)';ctx.lineWidth=1.05;ctx.beginPath();ctx.moveTo(center,y);ctx.lineTo(endX,endY);ctx.stroke();
    const count=8+Math.floor(span/18);
    for(let j=0;j<count;j++){
     const f=(j+.5)/count,x=center+side*span*f,yy=y-span*.24*f,length=(3.8+Math.sin(f*Math.PI)*7)*(1-t*.30),shade=150+random(variant+11,row*37+j)*56;
     for(const lobe of [-1,1]){
      const dx=side*(length*.7),dy=lobe*length;
      ctx.fillStyle=`rgb(${shade*.83},${shade},${shade*.68})`;ctx.beginPath();ctx.moveTo(x,yy);ctx.quadraticCurveTo(x+dx*.05,yy+dy*.8,x+dx,yy+dy);ctx.quadraticCurveTo(x+dx*.7,yy+dy*.12,x,yy);ctx.fill();
      ctx.strokeStyle='rgba(222,225,176,.28)';ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(x,yy);ctx.lineTo(x+dx*.85,yy+dy*.85);ctx.stroke();
     }
    }
   }
  }
  ctx.restore();
 }
 const map=new THREE.CanvasTexture(canvas);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return map;
}
export function createFernGeometry(seed=0,high=true){
 const positions=[],colors=[],uv=[],indices=[],fronds=high?7:5,levels=high?8:4,variant=Math.abs(seed)%3;
 for(let f=0;f<fronds;f++){
  const angle=f/fronds*Math.PI*2+(random(seed,f)-.5)*.45,length=.58+random(seed,f+19)*.45,lift=.43+random(seed,f+31)*.40,c=Math.cos(angle),s=Math.sin(angle),base=positions.length/3;
  for(let j=0;j<=levels;j++){
   const t=j/levels,r=length*t,y=Math.sin(t*Math.PI*.88)*lift+.035,half=length*.28;
   for(const side of [-1,1]){positions.push(c*r-s*half*side,y+Math.sin(t*Math.PI)*.025,s*r+c*half*side);uv.push((variant+(side+1)/2)/3,1-t);const shade=.60+t*.25;colors.push(shade*.61,shade*.79,shade*.43);}
  }
  for(let j=0;j<levels;j++){const a=base+j*2;indices.push(a,a+1,a+3,a,a+3,a+2);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=.4;return g;
}
