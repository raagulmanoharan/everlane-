import {flyoverCells} from './flyover.js';
import {BEND_RAIL_CURVATURE} from './road-guardrails.js';
import * as THREE from 'three';
import Alea from 'alea';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BARRIER_CELL = 2;
const SECTOR = 192;
const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));

/** Long seeded boundary runs. Both road sides are independent; no frame state. */
export function createRoadsidePlanner(seed, {regionAt, heightAt, roadCenter, roadHeight, roadHalfWidth=()=>8.1, bridgeAt=()=>null, accessAt=()=>false,curvatureAt=()=>0}) {
  const cache = new Map();
  const phase = side => side < 0 ? 0 : 74;
  function run(side, index) {
    const key = `${side}:${index}`;
    if(cache.has(key))return cache.get(key);
    const random = Alea('everwild-roadside-v1', String(seed), String(side), String(index));
    const sectorStart=index*SECTOR-phase(side), center=sectorStart+SECTOR/2;
    const region=regionAt(center), weights=region.weights||region;
    const mountain=clamp(weights.mountain||0), village=clamp(weights.village||0);
    // Sample a short stretch, so a local bank or drop determines the boundary.
    let drop=0,rise=0;
    for(const dz of [-24,0,24]){const z=center+dz,x=roadCenter(z),edge=roadHeight(z),outer=heightAt(x+side*(roadHalfWidth(z)+18.95),z);drop+=Math.max(0,edge-outer)/3;rise+=Math.max(0,outer-edge)/3;}
    let bend=0;for(let z=sectorStart-24;z<=sectorStart+SECTOR+24;z+=12)bend=Math.max(bend,curvatureAt(z));
    const draw=random();let kind='none';
    if(drop>2.2||bend>BEND_RAIL_CURVATURE)kind='guardrail';
    else if(rise>3.0&&mountain>.25)kind='stone';
    else if(village>.45&&draw<.45)kind='stone';
    else if(village<.45&&mountain<.3&&rise<1.8&&draw<.12)kind='stone';
    const start=kind==='guardrail'?sectorStart:sectorStart+2*Math.floor((10+random()*24)/2);
    const length=2*Math.floor((98+random()*62+mountain*12)/2);
    const end=kind==='guardrail'?sectorStart+SECTOR:Math.min(sectorStart+SECTOR-12,start+length);
    const result={kind,start,end,height:kind==='guardrail'?.86:.74+random()*.18,
      bottom:kind==='guardrail'?.50:0,offset:roadHalfWidth(center)+1.05,index,drop};
    if(cache.size>=128)cache.delete(cache.keys().next().value);
    cache.set(key,result);return result;
  }
  function base(side,z) {
    side=side<0?-1:1;
    const cellZ=Math.floor(z/BARRIER_CELL)*BARRIER_CELL, center=cellZ+1;
    const r=run(side,Math.floor((center+phase(side))/SECTOR));
    // One alignment and one terminal rule across dry verges, abutments and
    // bridge decks. Approach rails continue 24 m beyond both landings.
    const bridge=bridgeAt(center)||bridgeAt(center-24)||bridgeAt(center+24);
    if(bridge)return {...r,offset:roadHalfWidth(center)+1.05,kind:'guardrail',cellZ,side,height:.86,bottom:.5,bridge:true};
    const access=accessAt(side,cellZ+.01)||accessAt(side,center)||accessAt(side,cellZ+1.99);
    const kind=center<r.start||center>=r.end||access?'none':r.kind;
    return {...r,offset:roadHalfWidth(center)+1.05,kind,cellZ,side,height:kind==='none'?0:r.height,bottom:kind==='none'?0:r.bottom};
  }
  return {
    sample(side,z) {
      if(!Number.isFinite(z))throw new RangeError('Roadside coordinate must be finite.');
      const value=base(side,z);
      const terminalStart=value.kind!=='none'&&base(side,value.cellZ-1).kind!==value.kind;
      const terminalEnd=value.kind!=='none'&&base(side,value.cellZ+3).kind!==value.kind;
      // Flare guardrail ends away from the road. Physics uses these same endpoints.
      return {...value,terminalStart,terminalEnd,
        offset0:roadHalfWidth(value.cellZ)+1.05+(value.kind==='guardrail'&&terminalStart?.35:0),
        offset1:roadHalfWidth(value.cellZ+2)+1.05+(value.kind==='guardrail'&&terminalEnd?.35:0)};
    },
    get cacheSize(){return cache.size;},
  };
}

/** Exact shared cells consumed by the visual mesh and the streamed collider. */
export function getBarrierCells(terrain,zStart,zEnd) {
  const result=[];
  for(const side of [-1,1])for(let z0=Math.floor(zStart/BARRIER_CELL)*BARRIER_CELL;z0<zEnd;z0+=BARRIER_CELL){
    const z1=z0+BARRIER_CELL;
    // Older isolated physics fixtures without a planner are open terrain.
    const descriptor=terrain.barrierAt?.(side,z0+1);
    if(!descriptor||descriptor.kind==='none')continue;
    const x0=terrain.roadCenter(z0)+side*(descriptor.offset0??descriptor.offset);
    const x1=terrain.roadCenter(z1)+side*(descriptor.offset1??descriptor.offset);
    const ground=terrain.groundHeightAt?.bind(terrain)||terrain.heightAt.bind(terrain);
    result.push({...descriptor,side,z0,z1,x0,x1,y0:descriptor.bridge?terrain.roadHeight(z0)+.06:ground(x0,z0),y1:descriptor.bridge?terrain.roadHeight(z1)+.06:ground(x1,z1)});
  }
  // Guard both edges of the elevated deck; the same cells become colliders.
  if(terrain.branchAt&&terrain.groundHeightAt)for(const cell of flyoverCells(terrain,zStart,zEnd)){
    if(cell.m.rise<1.5)continue;
    for(const [side,i] of [[-1,0],[1,1]]){const p=cell.points[i],q=cell.points[i+2];result.push({kind:'guardrail',side,z0:cell.z0,z1:cell.z1,x0:p[0],x1:q[0],y0:p[1],y1:q[1],height:.86,bottom:.5,cellZ:cell.z0,terminalStart:false,terminalEnd:false,branch:true});}
  }
  return result;
}

/** World-space surface normal includes each stone instance's scale and rotation. */
function boundarySurface(shader,world) {
  shader.uniforms.surfaceSnow=world.surfaceUniforms?.surfaceSnow||{value:0};
  shader.uniforms.surfaceWetness=world.surfaceUniforms?.surfaceWetness||{value:0};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    varying vec3 vBoundaryWorld;varying vec3 vBoundaryNormal;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 boundaryPosition=vec4(position,1.);vec3 boundaryNormal=normal;
    #ifdef USE_INSTANCING
      boundaryPosition=instanceMatrix*boundaryPosition;
      mat3 boundaryInstance=mat3(instanceMatrix);
      boundaryNormal/=vec3(dot(boundaryInstance[0],boundaryInstance[0]),dot(boundaryInstance[1],boundaryInstance[1]),dot(boundaryInstance[2],boundaryInstance[2]));
      boundaryNormal=boundaryInstance*boundaryNormal;
    #endif
    vBoundaryWorld=(modelMatrix*boundaryPosition).xyz;
    vBoundaryNormal=normalize(mat3(modelMatrix)*boundaryNormal);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vBoundaryWorld;varying vec3 vBoundaryNormal;
    uniform float surfaceSnow,surfaceWetness;
    float boundaryHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
    float boundaryNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(boundaryHash(i),boundaryHash(i+vec3(1,0,0)),f.x),mix(boundaryHash(i+vec3(0,1,0)),boundaryHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(boundaryHash(i+vec3(0,0,1)),boundaryHash(i+vec3(1,0,1)),f.x),mix(boundaryHash(i+vec3(0,1,1)),boundaryHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
  `);
}

/** Shared material wear stays fixed in world space, never swimming with the camera. */
function prepareBoundaryMaterials(world) {
  const rail=world.guardrailMaterial||world.roadsideRoof;
  if(rail&&!rail.userData.boundaryWear){
    rail.userData.boundaryWear=true;
    const previous=rail.onBeforeCompile;
    rail.onBeforeCompile=shader=>{
      previous.call(rail,shader);boundarySurface(shader,world);
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float zinc=boundaryNoise(vBoundaryWorld*37.);
        float patina=boundaryNoise(vBoundaryWorld*vec3(1.1,8.,.7));
        diffuseColor.rgb*=.84+zinc*.12+patina*.14;
        // Quiet oxidized patches, rather than a uniform blue-grey strip.
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.82,.75,.63),smoothstep(.72,.92,patina)*.22);
        float boundarySnow=surfaceSnow*smoothstep(.40,.86,normalize(vBoundaryNormal).y)*(.77+.23*zinc);
        diffuseColor.rgb*=1.-surfaceWetness*.10;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.81),boundarySnow);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(roughnessFactor+(1.-zinc)*.15-surfaceWetness*.10,.27,.76),.91,boundarySnow);
      `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor*=1.-boundarySnow;`);
    };
    rail.customProgramCacheKey=()=> 'everwild-galvanized-rail-v2';rail.needsUpdate=true;
  }
  for(const material of [world.wallMaterial,world.capMaterial])if(material&&!material.userData.boundarySeason){
    material.userData.boundarySeason=true;
    const previous=material.onBeforeCompile;
    material.onBeforeCompile=shader=>{
      previous.call(material,shader);boundarySurface(shader,world);
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float boundarySnow=surfaceSnow*smoothstep(.34,.83,normalize(vBoundaryNormal).y)*(.77+.23*boundaryNoise(vBoundaryWorld*9.));
        diffuseColor.rgb*=1.-surfaceWetness*.24;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.81),boundarySnow);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(max(.58,roughnessFactor-surfaceWetness*.17),.96,boundarySnow);`);
    };
    material.customProgramCacheKey=()=> 'everwild-seasonal-stone-v1';material.needsUpdate=true;
  }
  if(world.wallMaterial)world.wallMaterial.vertexColors=true;
  if(!world.boundaryCapGeometry){
    // One low stone primitive, instanced with scale/roll/tone variation. Its
    // bevelled silhouette avoids the old row of identical rectangular caps.
    const g=new THREE.IcosahedronGeometry(1,0);g.scale(.35,.115,.28);
    world.boundaryCapGeometry=g;
  }
}

/** Build grounded stone boundaries and folded steel rails in a few material batches. */
export function createBarriers(world,ox,oz,group) {
  prepareBoundaryMaterials(world);
  const cells=getBarrierCells(world,oz-32,oz+32);
  group.userData.barriers=cells;
  group.userData.ownedGeometries ||= [];
  const stonePositions=[],stoneUv=[],stoneIndices=[],stoneColors=[];
  const railPositions=[],railUv=[],railIndices=[];
  const parts=new Map();
  const railMaterial=world.guardrailMaterial||world.roadsideRoof;
  const postMaterial=world.guardrailPostMaterial||world.roadsideMetal;
  const reflector=world.roadsideReflector||world.paintMaterial;
  const add=(geometry,material)=>{if(!parts.has(material))parts.set(material,[]);parts.get(material).push(geometry);};
  const box=(x,y,z,w,h,d,material,angle=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x-ox,y,z-oz);add(g,material);};
  const bolt=(x,y,z,yaw)=>{const g=new THREE.CylinderGeometry(.017,.017,.012,6,1);g.rotateZ(Math.PI/2);g.rotateY(yaw);g.translate(x-ox,y,z-oz);add(g,postMaterial);};
  const caps=[],footings=[];
  const materialSeed=Number.isFinite(world.seed)?world.seed:0;
  const random=n=>{const v=Math.sin(n*127.1+materialSeed*.00017)*43758.5453;return v-Math.floor(v);};
  const quad=(a,b,c,d)=>{
    const offset=railPositions.length/3;
    for(const p of [a,b,c,d]){railPositions.push(p[0]-ox,p[1],p[2]-oz);railUv.push(p[2]/3,p[1]);}
    railIndices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  };
  for(const c of cells){
    const yaw=Math.atan2(c.x1-c.x0,c.z1-c.z0),nx=Math.cos(yaw),nz=-Math.sin(yaw);
    if(c.kind==='stone'){
      const a=stonePositions.length/3;
      for(const [x,y,z] of [[c.x0,c.y0,c.z0],[c.x1,c.y1,c.z1]]){
        const uneven=(random(z*.71+c.side*31)-.5)*.045;
        for(const [width,dy,shade] of [[-.255,-.055,.66],[-.22,c.height+uneven,.98],[.22,c.height+uneven,.98],[.255,-.055,.66]]){
          stonePositions.push(x+nx*width-ox,y+dy,z+nz*width-oz);stoneUv.push(z/2.7,dy/.9);
          const tint=.92+random(z*.17)*.12;stoneColors.push(shade*tint,shade*tint,shade*tint*.96);
        }
      }
      for(let k=0;k<3;k++)stoneIndices.push(a+k,a+k+4,a+k+1,a+k+4,a+k+5,a+k+1);
      if(c.terminalStart)stoneIndices.push(a,a+1,a+2,a,a+2,a+3);
      if(c.terminalEnd)stoneIndices.push(a+4,a+6,a+5,a+4,a+7,a+6);
      for(let i=0;i<4;i++){
        const f=(i+.5)/4,z=c.z0+f*2,x=c.x0+(c.x1-c.x0)*f,y=c.y0+(c.y1-c.y0)*f;
        const irregular=random(z*3.17+c.side*8);
        caps.push({x:x-ox,y:y+c.height+.035,z:z-oz,yaw:yaw+(irregular-.5)*.3,roll:(random(z*2.1)-.5)*.16,scale:[.84+irregular*.32,.72+random(z*2.8)*.45,.83+random(z*6.2)*.24],tone:.78+random(z*9.2)*.24});
      }
      // Occasional larger foundation stones emerge at the foot, keeping the
      // wall attached to the verge without scattering unrelated rubble.
      if(c.cellZ%4===0){
        const f=.25+random(c.cellZ)*.5,z=c.z0+f*2,x=c.x0+(c.x1-c.x0)*f-c.side*nx*.20,y=c.y0+(c.y1-c.y0)*f;
        footings.push({x:x-ox,y:y+.045,z:z-oz,yaw,roll:0,scale:[.75,.8,1.25],tone:.62+random(z)*.13});
      }
    }else{
      // Separate faces preserve actual folds and their highlights. Front/back
      // skins and closed hems give the thin steel a physical edge at any angle.
      const profile=[[.50,0],[.54,-.055],[.60,.045],[.675,-.065],[.75,.045],[.81,-.055],[.86,0]];
      const point=(end,k,back=0)=>{
        const [h,fold]=profile[k],x=end?c.x1:c.x0,z=end?c.z1:c.z0,y=end?c.y1:c.y0,offset=-c.side*(.055+fold-back);
        return [x+nx*offset,y+h,z+nz*offset];
      };
      for(let k=0;k<profile.length-1;k++){
        quad(point(0,k),point(1,k),point(1,k+1),point(0,k+1));
        quad(point(0,k,.009),point(0,k+1,.009),point(1,k+1,.009),point(1,k,.009));
      }
      for(const k of [0,profile.length-1])quad(point(0,k),point(0,k,.009),point(1,k,.009),point(1,k));
      for(const [end,terminal] of [[0,c.terminalStart],[1,c.terminalEnd]])if(terminal){
        for(let k=0;k<profile.length-1;k++)quad(point(end,k),point(end,k+1),point(end,k+1,.009),point(end,k,.009));
      }
      if(c.cellZ%4===0||c.terminalStart||c.terminalEnd){
        const x=(c.x0+c.x1)/2+c.side*nx*.11,y=(c.y0+c.y1)/2,z=c.z0+1+c.side*nz*.11;
        // Correctly rotated I-section posts are driven beneath local ground.
        box(x,y+.40,z,.055,.97,.095,postMaterial,yaw);
        for(const dz of [-.052,.052])box(x+Math.sin(yaw)*dz,y+.40,z+Math.cos(yaw)*dz,.12,.97,.018,postMaterial,yaw);
        box(x-c.side*nx*.035,y+.66,z-c.side*nz*.035,.12,.18,.13,postMaterial,yaw);
        for(const h of [.595,.75])bolt(x-c.side*nx*.224,y+h,z-c.side*nz*.224,yaw);
      }
      if(c.cellZ%12===0){
        const x=(c.x0+c.x1)/2-c.side*nx*.145,y=(c.y0+c.y1)/2,z=c.z0+1-c.side*nz*.145;
        box(x,y+.765,z,.022,.13,.095,postMaterial,yaw);
        box(x-c.side*nx*.013,y+.765,z-c.side*nz*.013,.012,.087,.060,reflector,yaw);
      }
      for(const [terminal,x,y,z] of [[c.terminalStart,c.x0,c.y0,c.z0],[c.terminalEnd,c.x1,c.y1,c.z1]])if(terminal){
        // Rounded steel terminal cover rather than a chunky square end block.
        const w=.32,h=.39,r=.07,shape=new THREE.Shape();shape.moveTo(-w/2+r,-h/2);shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);shape.lineTo(-w/2+r,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
        const g=new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:false,curveSegments:3});g.rotateY(Math.PI/2+yaw);g.translate(x-c.side*nx*.065-ox,y+.68,z-c.side*nz*.065-oz);add(g,railMaterial);
      }
    }
  }
  function mesh(positions,uv,indices,material,name,colors){
    if(!positions.length)return;
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    if(colors)geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const m=new THREE.Mesh(geometry,material);m.name=name;m.castShadow=true;m.receiveShadow=true;group.add(m);group.userData.ownedGeometries.push(geometry);
  }
  mesh(stonePositions,stoneUv,stoneIndices,world.wallMaterial,'Weathered dry-stone boundary',stoneColors);
  mesh(railPositions,railUv,railIndices,railMaterial,'Folded galvanized guardrail');
  if(caps.length||footings.length){
    const stones=[...caps,...footings],cap=new THREE.InstancedMesh(world.boundaryCapGeometry,world.capMaterial,stones.length),matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),color=new THREE.Color();
    for(let i=0;i<stones.length;i++){const c=stones[i];q.setFromEuler(new THREE.Euler(c.roll,c.yaw,c.roll*.5));matrix.compose(new THREE.Vector3(c.x,c.y,c.z),q,new THREE.Vector3(...c.scale));cap.setMatrixAt(i,matrix);cap.setColorAt(i,color.setRGB(c.tone,c.tone,c.tone*.96));}
    cap.name='Irregular coping and foundation stones';cap.castShadow=true;cap.receiveShadow=true;cap.computeBoundingSphere();group.add(cap);
  }
  for(const [material,list] of parts){
    // Extrusion and primitive geometries may mix indexed/non-indexed layouts.
    const normalized=list.map(g=>g.index?g.toNonIndexed():g),geometry=mergeGeometries(normalized,false);
    for(const g of new Set([...list,...normalized]))g.dispose();
    const m=new THREE.Mesh(geometry,material);m.name='Guardrail posts, bolts and terminals';m.castShadow=true;m.receiveShadow=true;group.add(m);group.userData.ownedGeometries.push(geometry);
  }
  group.userData.barrierDetail={cells:cells.length,stoneCaps:caps.length,foundationStones:footings.length,drawBatches:group.children.filter(o=>o.isMesh&&o.name.match(/boundary|guardrail|coping|Guardrail/)).length};
  return cells;
}
