import * as THREE from 'three';
const random=n=>{const x=Math.sin(n*127.1+19.17)*43758.5453;return x-Math.floor(x);};

/** Twenty curved ribbons; same 160-triangle budget as the previous straight tuft. */
export function createMeadowGrassGeometry({seed:variantSeed=0,bladeCount=20,rootSpread=.58}={}){
 const positions=[],uv=[],colors=[],indices=[];
 for(let blade=0;blade<bladeCount;blade++){
  const seed=blade*17+variantSeed,angle=random(seed)*Math.PI*2,rootAngle=random(seed+1)*Math.PI*2,radius=Math.sqrt(random(seed+2))*rootSpread;
  const rootX=Math.cos(rootAngle)*radius,rootZ=Math.sin(rootAngle)*radius,height=.30+random(seed+3)*.68,lean=.16+random(seed+4)*.57,width=.010+random(seed+5)*.022,twist=(random(seed+6)-.5)*1.9,start=positions.length/3;
  for(let level=0;level<=4;level++){
   const t=level/4,bend=lean*t*t,azimuth=angle+twist*t,x=rootX+Math.cos(angle)*bend,z=rootZ+Math.sin(angle)*bend;
   const y=height*(t-(.12+random(seed+7)*.26)*t*t*t),half=width*.5*(1-t*.96)*(level===0?.65:1);
   for(const side of [-1,1]){positions.push(x+Math.sin(azimuth)*half*side,y+half*side*.22,z-Math.cos(azimuth)*half*side);uv.push((side+1)/2,t);colors.push(1,1,1);}
  }
  for(let level=0;level<4;level++){const a=start+level*2;indices.push(a,a+1,a+3,a,a+3,a+2);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=.5;return g;
}
// Matching diagnostic for the traveling gust field used in the vertex shader.
