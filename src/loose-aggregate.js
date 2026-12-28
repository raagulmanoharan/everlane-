import {BufferGeometry,Float32BufferAttribute} from 'three';
import {roadHeightOn} from './road-paving.js';

// Fractured shale rejected by the tyres collects in the margin and in
// narrow ridges down the middle. Sample the two actual pavement triangles.
// The visible chips are shallower than a tyre's contact patch. The collision
// surface and the routes' existing grip and suspension settings stay intact.
export const CHIP_LIMIT=196;
function noise(k,seed){
  let x=Math.imul(k,0x7feb352d)^seed;
  x=Math.imul(x^(x>>>16),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
export function aggregateBed(ox,oz){
  const positions=[],indices=[],uv=[],lateral=[];
  function append(cell){
    if(cell.surface!=='dirt'&&cell.surface!=='gravel')return;
    if(cell.structure!=='ground'||cell.crossing||cell.sharedMouth||cell.finish||
      cell.pavementCuts?.length||cell.junctionArm||cell.markingPoints||cell.turnout)return;
    const [a,b]=cell.centers;
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
    if(len<.7||!(cell.width>=3.5))return;
    const seed=Math.imul(Math.round(a[0]*13),0x165667b1)^Math.imul(Math.round(a[2]*17),0x9e3779b1);
    const gravel=cell.surface==='gravel';
    const pieces=Math.min(24,Math.ceil(len*(gravel?2.05:.68)));
    for(let i=0;i<pieces&&positions.length<CHIP_LIMIT*15;i++){
      const k=i*7,bank=noise(k,seed)>.21;
      const side=noise(k+1,seed)>.5?1:-1;
      const across=side*(bank?cell.width*.5-.68-noise(k+2,seed)*.7:noise(k+2,seed)*.36);
      const u=.06+.88*noise(k+3,seed);
      const x=a[0]+dx*u+dz/len*across,z=a[2]+dz*u-dx/len*across;
      const y=roadHeightOn(cell,[x,0,z]);
      if(y==null)continue;
      const r=(.025+.114*noise(k+4,seed)**2)*(bank?1:.56)*(gravel?1:.72);
      const angle=noise(k+5,seed)*Math.PI,s=Math.sin(angle)*r,c=Math.cos(angle)*r;
      const base=positions.length/3;
      for(const [v,w,h] of [[-1,-.21,-.12],[.05,.78,-.10],[1,.27,-.13],[.35,-.80,-.12],[-.12,.08,.39]]){
        const X=x+v*c-w*s,Z=z+v*s+w*c;
        positions.push(X-ox,(roadHeightOn(cell,[X,0,Z])??y)+r*h,Z-oz);
        uv.push(X/3.8,Z/3.8);
        lateral.push(across,cell.width*.5);
      }
      for(let j=0;j<4;j++)indices.push(base+j,base+(j+1)%4,base+4);
    }
  }
  function mesh(){
    if(!indices.length)return;
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setAttribute('trackDistance',new Float32BufferAttribute(lateral,2));
    g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  return {append,mesh};
}
