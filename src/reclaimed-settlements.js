import * as THREE from 'three';
import Alea from 'alea';
import {configureSnowMaterial} from './snow.js';
import {countyBuildingMassing} from './county-building-massing.js';

// Shared folded branch cards reuse the already-loaded EZ oak photograph.
// Alpha testing writes depth; no blended sorting or per-frame placement.
export const RECLAIM_LIMITS=Object.freeze({colonies:3,leavesPerColony:50,pathClumps:64,pathLeaves:6});

/** World-anchored patch stations survive road-cell and chunk subdivision.
 * Adjacent two-metre pavement cells must not each restart a decorative row. */
export function reclaimedWalkStations(walk){
  const dx=walk.b.x-walk.a.x,dz=walk.b.z-walk.a.z,length=Math.hypot(dx,dz);
  if(length<1e-6)return[];
  const axis=Math.abs(dx)>=Math.abs(dz)?'x':'z',start=walk.a[axis],delta=walk.b[axis]-start,lo=Math.min(start,start+delta),hi=Math.max(start,start+delta),period=14,result=[];
  for(let bin=Math.floor(lo/period)-1;bin<=Math.floor(hi/period)+1;bin++){
    const r=Alea('reclaimed-edge-patch-v1',walk.road,walk.side,axis,bin);
    if(r()<.20)continue;
    const center=bin*period+3+r()*8,count=r()<.55?2:3,curb=r()<.66,patch=`${walk.road}:${walk.side}:${axis}:${bin}`,
      offsets=count===2?[-.32-r()*.18,.25+r()*.25]:[-.66-r()*.18,-.08+r()*.16,.54+r()*.20];
    for(let i=0;i<count;i++){
      const station=center+offsets[i],t=(station-start)/delta;
      if(t<0||t>=1)continue;
      const offset=walk.side*(curb?-walk.width/2+.38:walk.width/2-.20);
      result.push({x:walk.a.x+dx*t+walk.nx*offset,z:walk.a.z+dz*t+walk.nz*offset,direction:[dx/length,dz/length],id:patch+':'+i,patch,curb});
    }
  }
  return result;
}

export function reclaimedEntranceStations(path){
  const dx=path.b.x-path.a.x,dz=path.b.z-path.a.z,length=Math.hypot(dx,dz),capacity=Math.max(0,Math.ceil((length-2.3)/1.35));
  if(!capacity)return[];
  const r=Alea(path.lot,path.a.x,path.a.z,'entry-root-patch'),center=1.5+r()*Math.max(0,length-3),side=r()<.5?-1:1,count=Math.min(capacity,length>7?3:2),result=[];
  for(let i=0;i<count;i++){
    const distance=Math.max(1.1,Math.min(length-.75,center+(i-(count-1)/2)*(.44+r()*.16))),t=distance/length,offset=side*(path.width/2+.10);
    result.push({x:path.a.x+dx*t+dz/length*offset,z:path.a.z+dz*t-dx/length*offset,direction:[dx/length,dz/length],id:path.lot+':entry-cluster:'+i});
  }
  return result;
}

export function createReclaimedLeafMaterial(snowUniform,wetnessUniform={value:1}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.68,alphaTest:.38,forceSinglePass:true});
  configureSnowMaterial(m,snowUniform);const before=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
    before.call(m,shader);shader.uniforms.reclaimWet=wetnessUniform;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vReclaimLocal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvReclaimLocal=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vReclaimLocal;uniform float reclaimWet;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float reclaimVein=.5+.5*sin(vReclaimLocal.y*91.+sin(vReclaimLocal.x*37.+vReclaimLocal.z*43.)*2.);
        float reclaimAA=1.-smoothstep(.025,.12,max(length(dFdx(vReclaimLocal)),length(dFdy(vReclaimLocal))));
        diffuseColor.rgb*=1.+(reclaimVein-.5)*.22*reclaimAA;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-reclaimWet*.13+(reclaimVein-.5)*.12*reclaimAA,.42,.90);`);
  };
  m.customProgramCacheKey=()=>`reclaimed-photographic-branch-v2:snow${snowUniform?1:0}`;
  return m;
}

export class ReclaimedGeometry {
  constructor(protectedVolumes=[]){this.positions=[];this.colors=[];this.uvs=[];this.indices=[];this.roots=[];this.protectedVolumes=protectedVolumes;}
  obstructs(points){return this.protectedVolumes.some(box=>[0,1,2].every(axis=>Math.max(...points.map(p=>p[axis]))>=box.min[axis]&&Math.min(...points.map(p=>p[axis]))<=box.max[axis]));}
  tri(a,b,c,color,uvs=[[.5,.5],[.5,.5],[.5,.5]]){const i=this.positions.length/3;this.positions.push(...a,...b,...c);this.colors.push(...color,...color,...color);this.uvs.push(...uvs.flat());this.indices.push(i,i+1,i+2);}
  leaf(center,right,up,normal,size,color){
    const point=(x,y,fold)=>center.map((c,i)=>c+right[i]*x*size+up[i]*y*size+normal[i]*fold*size);
    // Two hinged halves retain a non-planar silhouette. The photograph contains
    // an entire twig, so a 0.48–0.78 m card has 4–10 cm individual leaves.
    const a=point(-.5,0,0),b=point(0,0,.08),c=point(.5,0,0),d=point(-.5,1,.03),e=point(0,1,.12),f=point(.5,1,.03);
    if(this.obstructs([a,b,c,d,e,f]))return;
    this.tri(a,b,d,color,[[0,0],[.5,0],[0,1]]);this.tri(d,b,e,color,[[0,1],[.5,0],[.5,1]]);
    this.tri(b,c,e,color,[[.5,0],[1,0],[.5,1]]);this.tri(e,c,f,color,[[.5,1],[1,0],[1,1]]);
  }
  stem(a,b,right,width){const p=(v,s)=>v.map((n,i)=>n+right[i]*s*width),points=[p(a,-1),p(a,1),p(b,-1),p(b,1)];if(this.obstructs(points))return;this.tri(points[0],points[1],points[2],[.055,.045,.028]);this.tri(points[2],points[1],points[3],[.055,.045,.028]);}
  geometry(){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uvs,2));g.setIndex(this.indices);g.computeVertexNormals();g.userData.reclaimedRoots=this.roots;return g;
  }
}

/** Each rooted climbing colony sits on an exposed wall corner. The facade's
 * centre door corridor stays completely outside the added geometry. */
export function buildingReclamationGeometry(lot){
  const random=Alea(lot.id??lot.index,lot.x,lot.z,'reclaimed-v1');
  // Housing is a separate real construction plan: detached bodies can be
  // offset/narrower than the lot and rows have several usable front/rear doors.
  // Never fall back to the county envelope for that renderer.
  const masses=lot.housing?(lot.housing.bodies||[]).filter(b=>b.role==='residence'&&b.base<.05).map(b=>({x:b.x,y:b.base+b.h/2,z:b.z,w:b.w,h:b.h,d:b.d})):countyBuildingMassing(lot).masses;
  const protectedVolumes=[];
  if(lot.housing){
    const protect=(x,z,front)=>protectedVolumes.push({min:[x-.9,-.25,z-(front?1.3:.35)],max:[x+.9,2.55,z+(front ? .35 : 1.3)]});
    for(const x of lot.housing.entrances||[]){protect(x,-lot.depth/2,true);protect(x,lot.depth/2,false);}
    for(const body of lot.housing.bodies||[])if(body.role==='residence'&&body.base===0&&body.z!==0)protect(body.x,body.z+body.d/2,false);
  }
  const out=new ReclaimedGeometry(protectedVolumes),mass=masses.filter(m=>m.y-m.h/2<.05).sort((a,b)=>b.w*b.d-a.w*a.d)[0];
  if(!mass)return out.geometry();
  const front=mass.z-mass.d/2,side=random()<.5?-1:1;
  const colonies=[
    {base:[mass.x-(mass.w/2-.12),-.14,front-.15],right:[1,0,0],normal:[0,0,-1],width:Math.min(1.8+random()*1.2,mass.w/2-1.65),count:50},
    {base:[mass.x+(mass.w/2-.12),-.14,front-.15],right:[-1,0,0],normal:[0,0,-1],width:Math.min(1.2+random()*1.5,mass.w/2-1.65),count:50},
    {base:[mass.x+side*(mass.w/2+(lot.housing ? .10 : .36)),-.14,mass.z-mass.d*.32],right:[0,0,1],normal:[side,0,0],width:Math.min(1.3+random(),mass.d*.22),count:28},
  ];
  for(const [ci,c] of colonies.entries()){
    const height=Math.min(mass.h-.4,2.8+random()*4.4),count=c.count;
    out.roots.push({position:c.base.slice(),kind:'wall',height});let previous=c.base.slice();
    for(let i=0;i<count;i++){
      const t=(i+.3)/count,y=t*height,spine=(.20+.37*t+Math.sin(t*8+ci)*.12)*c.width,
        u=Math.max(.02,Math.min(c.width,spine+(i%2?1:-1)*(.13+random()*.27)*c.width*(.55+Math.sin(t*Math.PI)*.45))),
        center=c.base.map((p,k)=>p+c.right[k]*u+(k===1?y:0)+c.normal[k]*(.015+random()*.09)),
        branch=c.base.map((p,k)=>p+c.right[k]*spine+(k===1?y:0)+c.normal[k]*.015);
      if(i%3===0){out.stem(previous,branch,c.right,.012*(1-t*.6));previous=branch;}
      if(i%8===0)out.stem(branch,center,c.right,.005);
      const angle=(random()-.5)*1.1,up=c.right.map((r,k)=>r*Math.sin(angle)+(k===1?Math.cos(angle):0)),right=c.right.map((r,k)=>r*Math.cos(angle)-(k===1?Math.sin(angle):0)),shade=.65+random()*.6;
      out.leaf(center,right,up,c.normal,.48+random()*.30,[.58*shade,.64*shade,.50*shade]);
      if(i<4){const p=c.base.map((v,k)=>v+c.right[k]*random()*.9+(k===1?.10+random()*.25:0)+c.normal[k]*(.12+random()*.24));out.leaf(p,c.right,[0,.72,0],c.normal,.48,[.55*shade,.60*shade,.46*shade]);}
    }
  }
  return out.geometry();
}

export function addBuildingReclamation(kit,lot,group){
  if(!kit.reclaimedLeaves||!Number.isFinite(lot.width)||!Number.isFinite(lot.depth)||!Number.isFinite(lot.height))return;
  const g=buildingReclamationGeometry(lot);if(!g.index.count){g.dispose();return;}
  const mesh=new THREE.Mesh(g,kit.reclaimedLeaves);mesh.name='Rooted climbing vegetation';mesh.castShadow=true;mesh.receiveShadow=true;
  group.add(mesh);(group.userData.ownedGeometries||=[]).push(g);group.userData.reclaimedVegetation={triangles:g.index.count/3,colonies:g.userData.reclaimedRoots};
}

/** Cluster footprint is <=.25 m. Centres are kept outside the clear centre of
 * pedestrian paths; root heights come from the paving's own terrain query. */
export function appendPathWeeds(out,x,y,z,seed,direction=[1,0]){
  const r=Alea(seed,'seam-roots');out.roots.push({position:[x,y,z],kind:'path'});
  const length=Math.hypot(...direction)||1,tx=direction[0]/length,tz=direction[1]/length,nx=-tz,nz=tx;
  for(let i=0;i<RECLAIM_LIMITS.pathLeaves;i++){
    // An elongated seam community, not six isolated upright toothpicks. Real
    // photographed twigs vary in stature; growth spreads along the path edge
    // while its cross-path footprint remains below 0.23 m from the root.
    const lean=(i%2?1:-1)*(.28+r()*.30),up=[tx*lean+nx*.08,.64+r()*.30,tz*lean+nz*.08],right=[nx*.48,0,nz*.48],normal=[-tx*.65,.50,-tz*.65],shade=.7+r()*.5,along=(r()-.5)*.65;
    out.leaf([x+tx*along,y-.015,z+tz*along],right,up,normal,.32+r()*.20,[.57*shade,.62*shade,.48*shade]);
  }
}
