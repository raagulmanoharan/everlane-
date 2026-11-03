import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {configureMaterialRelief} from './material-relief.js';

// Fixed composition from references/hollow-grove-concept.png. Metres, not
// scaled ordinary tree props. The central trunk has a genuinely open passage.
export const GROVE_TREES=Object.freeze([
 {x:0,z:0,scale:1,hollow:true},
 {x:-46,z:-105,scale:.73},{x:48,z:-75,scale:.82},
 {x:-68,z:-5,scale:.88},{x:58,z:20,scale:.75},
 {x:-42,z:112,scale:.84},{x:64,z:136,scale:.69},{x:-128,z:70,scale:.79},
]);
export const GROVE_PASSAGE=Object.freeze({halfWidth:5.4,spring:6.6,roof:10.8,halfDepth:12});
const TAU=Math.PI*2,hash=n=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v);};
const radius=y=>y<=24?14-Math.max(0,y)*.13:THREE.MathUtils.lerp(10.88,1.4,((y-24)/58)**.88);
const opening=y=>y<=6.6?5.4:y<10.8?5.4*Math.sqrt(Math.max(0,1-((y-6.6)/4.2)**2)):0;
function geometry(p,uv,indices,colors){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();if(colors)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return g;}
function barkColors(g,seed=0){const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const y=p.getY(i),v=.72+.16*Math.sin(p.getX(i)*.31+p.getZ(i)*.19+seed)+.08*Math.sin(y*.27);c.push(v*.93,v,v*.88);}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g;}

export function hollowTrunkGeometry(){
 const p=[],uv=[],idx=[],rows=[-1.5,0,3,6.6,7.2,7.8,8.4,9,9.6,10.1,10.5,10.8,12,15,20,24,30,40,50,61,72,82],segments=40;
 // Two continuous bark half-shells. Their boundaries follow the arch profile,
 // rather than placing a dark decal or a solid cylinder across the driveway.
 for(const side of [0,1]){
  const start=p.length/3;
  for(const y of rows){const r=radius(y),a=Math.asin(opening(y)/r);
   for(let j=0;j<=segments;j++){
    const theta=side*Math.PI+a+(Math.PI-2*a)*j/segments;
    const rib=(.27*Math.sin(theta*11+y*.045)+.13*Math.sin(theta*23-y*.07))*Math.sin(Math.PI*j/segments)**2;
    const bend=Math.max(0,(y-24)/58);
    p.push((r+rib)*Math.sin(theta)+3*bend*bend,y,(r+rib)*Math.cos(theta)*(.82+.18*bend)-bend);
    uv.push(theta*14/2.8,y/3.2);
   }
  }
  for(let row=0;row<rows.length-1;row++)for(let j=0;j<segments;j++){
   const a=start+row*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;idx.push(a,b,c,b,d,c);
  }
 }
 // Inner left/right arch surfaces join the front and rear openings exactly.
 const archRows=rows.filter(y=>y<=10.8),depthSegments=8;
 for(const side of [-1,1]){
  const start=p.length/3;
  for(const y of archRows){const x=side*opening(y),z=.82*Math.sqrt(radius(y)**2-x*x);
   for(let j=0;j<=depthSegments;j++){p.push(x,y,z*(j/depthSegments*2-1));uv.push(j*z/12,y/3.2);}
  }
  for(let row=0;row<archRows.length-1;row++)for(let j=0;j<depthSegments;j++){
   const a=start+row*(depthSegments+1)+j,b=a+1,c=a+depthSegments+1,d=c+1;
   idx.push(...(side<0?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
  }
 }
 return barkColors(geometry(p,uv,idx));
}

function taperedLimb(points,radii,sides=9,steps=14,seed=0){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),frames=curve.computeFrenetFrames(steps,false),p=[],uv=[],idx=[],length=curve.getLength();
 for(let i=0;i<=steps;i++){
  const t=i/steps,center=curve.getPointAt(t),u=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(u)),r=THREE.MathUtils.lerp(radii[j],radii[j+1],u-j);
  for(let k=0;k<=sides;k++){
   const a=k/sides*TAU,rr=r*(1+.07*Math.sin(a*5+t*3+seed)+.03*Math.sin(a*11-t*4));
   const v=center.clone().addScaledVector(frames.normals[i],Math.cos(a)*rr).addScaledVector(frames.binormals[i],Math.sin(a)*rr);
   p.push(...v.toArray());uv.push(k/sides*TAU*radii[0]/2.8,t*length/3.2);
  }
 }
 for(let i=0;i<steps;i++)for(let k=0;k<sides;k++){const a=i*(sides+1)+k,b=a+1,c=a+sides+1,d=c+1;idx.push(a,b,c,b,d,c);}
 return barkColors(geometry(p,uv,idx),seed);
}

function leafCloud(p,uv,idx,colors,center,radii,count,seed,sizeFactor=1){
 for(let i=0;i<count;i++){
  const n=seed+i*11,a=hash(n)*TAU,y=hash(n+1)*2-1,r=Math.cbrt(hash(n+2)),f=Math.sqrt(1-y*y);
  const dx=Math.cos(a)*f*r*radii[0],dy=y*r*radii[1],dz=Math.sin(a)*f*r*radii[2];
  const pos=new THREE.Vector3(center[0]+dx,center[1]+dy,center[2]+dz),normal=new THREE.Vector3(dx/radii[0],.35+dy/radii[1],dz/radii[2]).normalize();
  const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal),size=(2.1+hash(n+3)*1.5)*sizeFactor,start=p.length/3,v=.56+hash(n+4)*.23;
  for(const [x,y,u,vv]of [[-1,-1,0,0],[1,-1,1,0],[-1,1,0,1],[1,1,1,1]]){
   const q=new THREE.Vector3(x*size*.50,y*size*.67,0).applyQuaternion(rotation).add(pos);p.push(...q.toArray());uv.push(u,vv);colors.push(v*.88,v,v*.80);
  }
  idx.push(start,start+1,start+2,start+2,start+1,start+3);
 }
}

export function oldGrowthTreeGeometry(tree,index=0){
 const wood=[],p=[],uv=[],idx=[],colors=[],s=tree.scale,hero=!!tree.hollow;
 if(hero)wood.push(hollowTrunkGeometry());
 else wood.push(taperedLimb([[0,-2,0],[0,10,0],[1.8,32,1],[-1,59,2],[2,82,0]],[13.5,10,8,5,1.2],24,22,index));
 // Long fluted buttresses. Nothing crosses the central vehicle aperture.
 for(let k=0;k<12;k++){
  const a=k/12*TAU+.16,x=Math.sin(a),z=Math.cos(a),nearPortal=hero&&Math.abs(x)<.48;
  if(nearPortal)continue;
  wood.push(taperedLimb([[x*9,17,z*7.4],[x*14,7,z*11],[x*24,1.2,z*20],[x*30,-.8,z*25]],[1.9,2.5,1.4,.08],8,10,k+index));
 }
 if(hero)for(const side of [-1,1])for(const zSide of [-1,1])for(let k=0;k<5;k++){
  wood.push(taperedLimb([[side*(6.0+k*.92),-.9,zSide*(10-k*.18)],[side*(6.3+k*.9),7.0,zSide*(10.8-k*.38)],[side*(3.8+k*1.2),15,zSide*(9.4-k*.3)],[side*(1+k*1.9),30,zSide*7]],[.38,.55,.60,.24],7,10,70+k));
 }
 for(let k=0;k<9;k++){
  const a=k*2.399+index*.71,dir=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),y=28+k*4.3,reach=26+(k%3)*5;
  const end=[dir.x*reach,62+(k%3)*10,dir.z*reach];
  const branch=[[0,y,0],[dir.x*16,y+10,dir.z*16],end],fork=new THREE.CatmullRomCurve3(branch.map(q=>new THREE.Vector3(...q))).getPointAt(.75).toArray();
  wood.push(taperedLimb(branch,[3.6-k*.18,2.1,.36],9,12,k));
  for(const turn of [-.48,.45]){
   const b=a+turn,tip=[end[0]+Math.cos(b)*10,end[1]+9,end[2]+Math.sin(b)*10];
   wood.push(taperedLimb([fork,end,tip],[.85,.62,.08],6,8,k));
   leafCloud(p,uv,idx,colors,tip,[12,8,11],hero?115:70,index*1700+k*103+turn*23);
  }
  leafCloud(p,uv,idx,colors,end,[12,8,12],hero?70:40,index*2300+k*93);
  // A few heavy aerial roots descend below the canopy, well above the road.
  if(k%2===0){const rx=dir.x*reach*.8,rz=dir.z*reach*.8;wood.push(taperedLimb([[rx,y+16,rz],[rx+.6,y+4,rz-.6],[rx-.4,15+k,rz+.2]],[.25,.13,.03],5,8,k));}
 }
 leafCloud(p,uv,idx,colors,[0,52,0],[30,12,30],hero?1400:1200,index*4300+17,1.35);
 leafCloud(p,uv,idx,colors,[1,93,0],[23,16,22],hero?550:300,index*3100+35);
 const bark=mergeGeometries(wood,false);wood.forEach(g=>g.dispose());
 const foliage=geometry(p,uv,idx,colors);
 // Rounded outward normals keep alpha-tested branch cards volumetric.
 const normals=foliage.attributes.normal,positions=foliage.attributes.position;
 for(let i=0;i<normals.count;i++){const n=new THREE.Vector3(positions.getX(i)*.018,.5+(positions.getY(i)-65)*.015,positions.getZ(i)*.018).normalize();normals.setXYZ(i,...n.toArray());}
 for(const g of [bark,foliage]){g.scale(s,s,s);g.rotateY(index*.63);g.translate(tree.x,0,tree.z);g.computeBoundingSphere();}
 return {bark,foliage};
}

export function createGroveMaterials(world,mat){
 const textures=world.vegetation?.textures||{},wet=world.surfaceUniforms?.surfaceWetness||{value:.86};
 const bark=mat({map:textures['Bark003:color']||world.stoneTexture,normalMap:textures['Bark003:normal']||null,normalScale:new THREE.Vector2(.9,.9),roughnessMap:textures['Bark003:roughness']||null,roughness:.88,color:0xaaa99c,vertexColors:true});
 const leaves=mat({map:textures['oak:leaf']||world.stoneTexture,color:0xa4b198,roughness:.77,side:THREE.DoubleSide,alphaTest:.43,forceSinglePass:true,vertexColors:true});
 bark.userData.preserveUv=leaves.userData.preserveUv=true;
 configureMaterialRelief(bark,'wood',wet);
 const barkCompile=bark.onBeforeCompile;
 bark.onBeforeCompile=shader=>{barkCompile(shader);shader.uniforms.groveWetness=wet;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float groveWetness;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=1.-groveWetness*.15;');};
 const clock=world.surfaceUniforms?.surfaceTime||{value:0};
 leaves.onBeforeCompile=shader=>{
  shader.uniforms.groveTime=clock;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float groveTime;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat sway=sin(groveTime*.29+position.x*.06+position.z*.04)*.11;transformed.x+=sway;transformed.z+=sway*.4;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','/* rounded grove canopy normals */'));
 };
 // Fade the entire grove by its centre, beyond its full footprint. Per-pixel
 // 150 m scenery fading otherwise dissolves the trees across the same grove.
 const plan=world.authored().plan('hollow_grove'),origin={value:new THREE.Vector3(plan.x,plan.y,plan.z)};
 for(const material of [bark,leaves]){
  material.defines={...material.defines,PERSISTENT_SCENERY:1};const compile=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{compile(shader);shader.uniforms.groveOrigin=origin;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 groveOrigin;').replace('#include <fog_fragment>',`#include <fog_fragment>
   float groveFade=smoothstep(300.,380.,length(cameraPosition.xz-groveOrigin.xz));
   float grovePixel=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   if(grovePixel<groveFade)discard;
  `);};
 }
 bark.customProgramCacheKey=()=> 'hollow-grove-bark-v1';leaves.customProgramCacheKey=()=> 'hollow-grove-canopy-v1';
 return {bark,leaves};
}

export function buildOldGrowthGrove(t,materials){
 const {root,add,solid,lamp,box,wood,metal,amber}=t;
 for(const [index,tree]of GROVE_TREES.entries()){
  const g=oldGrowthTreeGeometry(tree,index);add(g.bark,materials.bark);add(g.foliage,materials.leaves);
  if(tree.hollow){
   solid(-10,4,0,9,8,16);solid(10,4,0,9,8,16);solid(0,16,0,21,11,17);
  }else solid(tree.x,12*tree.scale,tree.z,19*tree.scale,28*tree.scale,19*tree.scale);
 }
 // Human-scale objects are deliberately tiny beside the living portal.
 for(const side of [-1,1])for(const z of [-65,-40,-18,20,45]){
  box(side*5,.46,z,.16,.92,.16,wood);box(side*5,.78,z-.085,.10,.09,.015,amber);
 }
 lamp(8,-17,4.1);lamp(44,64,3.4);t.bench(41,63);
 box(6.1,2.0,-11.7,.44,.23,.08,metal);box(6.1,2,-11.76,.32,.12,.025,t.blue);
 // The muddy photo pocket and existing local plants provide detail
 // without an enormous paved campus or a forest of individual light objects.
 root.userData.authoredPlants=[];
 for(let i=0;i<220;i++){
  const tree=GROVE_TREES[i%GROVE_TREES.length],a=i*2.399,r=(12.5+hash(i)*18)*tree.scale,x=tree.x+Math.cos(a)*r,z=tree.z+Math.sin(a)*r;
  if(Math.abs(x)<7&&z<95&&z>-140||Math.abs(z-80)<9&&x>-8&&x<120||Math.abs(x-112)<10&&z>-115&&z<95||Math.hypot(x-35,z-58)<15)continue;
  root.userData.authoredPlants.push({x,z,kind:i%4?'fern':'shrub',size:1.2+hash(i+13)*1.2});
 }
 root.userData.grove={trees:GROVE_TREES.length,height:112,passage:GROVE_PASSAGE};
}
