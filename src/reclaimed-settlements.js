import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import Alea from 'alea';
import {configureSnowMaterial} from './snow.js';
import {countyBuildingMassing} from './county-building-massing.js';
import {createRockShape} from './rock-shapes.js';
import {countyStreetExcludes} from './county-street-plan.js';

// Rare physical plants, never photographs of entire branches on a rectangle.
// Leaves, stems, soil and existing closed stones share one opaque material draw.
export const RECLAIM_LIMITS=Object.freeze({colonies:1,leavesPerColony:28,pathClumps:20,pathLeaves:12});
export const RECLAIM_FOOTPRINT=Object.freeze({cross:.23,along:.65});
const stoneShapes=Array.from({length:4},(_,i)=>createRockShape(i));
const normalized=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

/** Stable sparse soil-edge stations, independent of road-cell subdivision. */
export function reclaimedWalkStations(walk){
  const dx=walk.b.x-walk.a.x,dz=walk.b.z-walk.a.z,length=Math.hypot(dx,dz);
  if(length<1e-6)return[];
  const axis=Math.abs(dx)>=Math.abs(dz)?'x':'z',start=walk.a[axis],delta=walk.b[axis]-start,lo=Math.min(start,start+delta),hi=Math.max(start,start+delta),period=24,result=[];
  for(let bin=Math.floor(lo/period)-1;bin<=Math.floor(hi/period)+1;bin++){
    const r=Alea('reclaimed-soil-edge-v2',walk.road,walk.side,axis,bin);
    if(r()<.46)continue;
    const center=bin*period+4+r()*16,count=r()<.76?1:2,patch=`${walk.road}:${walk.side}:${axis}:${bin}`;
    for(let i=0;i<count;i++){
      const station=center+(count===1?0:(i?1:-1)*(.46+r()*.20)),t=(station-start)/delta;
      if(t<0||t>=1)continue;
      // Only the outer soil-facing pavement edge. The curb/asphalt side stays clear.
      const offset=walk.side*(walk.width/2-.10);
      result.push({x:walk.a.x+dx*t+walk.nx*offset,z:walk.a.z+dz*t+walk.nz*offset,direction:[dx/length,dz/length],id:patch+':'+i,patch,curb:false});
    }
  }
  return result;
}

export function reclaimedEntranceStations(path){
  const dx=path.b.x-path.a.x,dz=path.b.z-path.a.z,length=Math.hypot(dx,dz);
  const r=Alea(path.lot,path.a.x,path.a.z,'entry-soil-edge-v2');
  if(length<4.2||r()<.66)return[];
  const distance=1.6+r()*(length-3.2),t=distance/length,side=r()<.5?-1:1,offset=side*(path.width/2+.36);
  return[{x:path.a.x+dx*t+dz/length*offset,z:path.a.z+dz*t-dx/length*offset,direction:[dx/length,dz/length],id:path.lot+':entry-soil'}];
}

export function createReclaimedLeafMaterial(snowUniform,wetnessUniform={value:1}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.76,envMapIntensity:.34,forceSinglePass:true,defines:{MATERIAL_RELIEF:1}});
  configureSnowMaterial(m,snowUniform);const before=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
    before.call(m,shader);shader.uniforms.reclaimWet=wetnessUniform;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float reclaimSurface;varying float vReclaimSurface;varying vec3 vReclaimLocal;varying vec2 vReclaimUV;').replace('#include <begin_vertex>','#include <begin_vertex>\nvReclaimLocal=position;vReclaimUV=uv;vReclaimSurface=reclaimSurface;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vReclaimLocal;varying vec2 vReclaimUV;varying float vReclaimSurface;uniform float reclaimWet;
        float reclaimHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float reclaimNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(reclaimHash(i),reclaimHash(i+vec2(1.,0.)),f.x),mix(reclaimHash(i+vec2(0.,1.)),reclaimHash(i+1.),f.x),f.y);}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        float reclaimLeaf=1.-step(.5,vReclaimSurface);
        float reclaimSoil=step(1.5,vReclaimSurface)*(1.-step(2.5,vReclaimSurface));
        float reclaimAA=1.-smoothstep(.008,.05,max(length(dFdx(vReclaimLocal)),length(dFdy(vReclaimLocal))));
        float reclaimGrain=(reclaimNoise((vReclaimLocal.xz+vReclaimLocal.y*.37)*113.)-.5)*2.;
        float reclaimVein=(1.-smoothstep(.015,.048,abs(vReclaimUV.x-.5)))*.13;
        reclaimVein+=pow(max(0.,sin(vReclaimUV.y*51.+abs(vReclaimUV.x-.5)*31.)),14.)*.055;
        diffuseColor.rgb*=mix(1.,.85+.30*reclaimNoise(vReclaimLocal.xz*21.+vec2(13.,47.)),reclaimSoil);
        diffuseColor.rgb*=1.+reclaimAA*(reclaimGrain*mix(.12,.22,reclaimSoil)-reclaimVein*reclaimLeaf);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(mix(.79,.67,reclaimLeaf)-reclaimWet*mix(.06,.17,reclaimLeaf)+reclaimGrain*.06*reclaimAA,.43,.94);`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        #if defined(RE_IndirectDiffuse)
        // A thin lamina receives skylight through its opposite face. Unlike an
        // emissive floor this contribution vanishes with scene illumination.
        if(reclaimLeaf>.5){
        vec3 reclaimBackSky=getAmbientLightIrradiance(ambientLightColor);
        vec3 reclaimTransmittedEnvironment=vec3(0.);
        #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          // The visible underside faces the dark ground probe. The opposite
          // face sees the sky: transmit only that irradiance difference so
          // already-lit upper faces retain their current restrained response.
          vec3 reclaimOppositeEnvironment=getIBLIrradiance(-geometryNormal);
          reclaimTransmittedEnvironment=max(vec3(0.),reclaimOppositeEnvironment-iblIrradiance);
        #endif
        #if NUM_HEMI_LIGHTS > 0
        #pragma unroll_loop_start
        for(int i=0;i<NUM_HEMI_LIGHTS;i++){
          reclaimBackSky+=getHemisphereLightIrradiance(hemisphereLights[i],-geometryNormal);
        }
        #pragma unroll_loop_end
        #endif
        // Bring only leaf diffuse IBL from this material's .34 response to the
        // native foliage's 1.0 response; soil/stone/wood remain unchanged.
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*reclaimLeaf*${snowUniform?'(1.-settled)':'1.'}*RECIPROCAL_PI
          *(reclaimBackSky*.65+iblIrradiance*1.94+reclaimTransmittedEnvironment*1.45);
        }
        #endif`);
  };
  m.customProgramCacheKey=()=>`reclaimed-solid-botany-v7:snow${snowUniform?1:0}`;
  return m;
}

export class ReclaimedGeometry {
  constructor(protectedVolumes=[]){this.positions=[];this.colors=[];this.uvs=[];this.surfaces=[];this.indices=[];this.roots=[];this.soils=[];this.protectedVolumes=protectedVolumes;}
  obstructs(points){return this.protectedVolumes.some(box=>[0,1,2].every(axis=>Math.max(...points.map(p=>p[axis]))>=box.min[axis]&&Math.min(...points.map(p=>p[axis]))<=box.max[axis]));}
  tri(a,b,c,color,uvs=[[.5,.5],[.5,.5],[.5,.5]],surface=0){const i=this.positions.length/3;this.positions.push(...a,...b,...c);this.colors.push(...color,...color,...color);this.uvs.push(...uvs.flat());this.surfaces.push(surface,surface,surface);this.indices.push(i,i+1,i+2);}
  leaf(center,right,up,normal,size,color,form=0){
    // Each silhouette is one small leaf with a raised midrib and curled rim.
    // Lobed ivy, broad oval and narrow lanceolate forms all have real thickness.
    const outline=form===0?[[0,0],[-.23,.14],[-.49,.32],[-.28,.43],[-.40,.66],[-.14,.69],[0,1],[.14,.69],[.40,.66],[.28,.43],[.49,.32],[.23,.14]]:
      form===1?[[0,0],[-.24,.16],[-.38,.40],[-.31,.66],[-.13,.85],[0,1],[.13,.85],[.31,.66],[.38,.40],[.24,.16]]:
      [[0,0],[-.15,.20],[-.20,.45],[-.14,.72],[0,1],[.14,.72],[.20,.45],[.15,.20]];
    const point=(x,y,cup)=>center.map((c,i)=>c+right[i]*x*size+up[i]*y*size+normal[i]*cup*size);
    const rim=outline.map(([x,y])=>point(x,y,.035+Math.sin(y*Math.PI)*.055-Math.abs(x)*.10)),mid=point(0,.46,.15),back=point(0,.46,.11);
    if(this.obstructs([...rim,mid,back]))return;
    for(let i=0;i<rim.length;i++){const j=(i+1)%rim.length,uv=p=>[p[0]+.5,p[1]];this.tri(mid,rim[j],rim[i],color,[[.5,.46],uv(outline[j]),uv(outline[i])]);this.tri(back,rim[i],rim[j],color.map(v=>v*.70),[[.5,.46],uv(outline[i]),uv(outline[j])]);}
  }
  stem(a,b,right,width){
    const axis=normalized(b.map((v,i)=>v-a[i]));if(Math.hypot(...b.map((v,i)=>v-a[i]))<1e-7)return;
    const side=normalized(cross(axis,Math.abs(axis[1])>.90?[1,0,0]:[0,1,0])),normal=cross(axis,side),ring=(p,r)=>Array.from({length:4},(_,i)=>p.map((v,k)=>v+(side[k]*Math.cos(i*Math.PI/2)+normal[k]*Math.sin(i*Math.PI/2))*r));
    const lower=ring(a,width),upper=ring(b,width*.69);if(this.obstructs([...lower,...upper]))return;
    for(let i=0;i<4;i++){const j=(i+1)%4;this.tri(lower[i],lower[j],upper[i],[.048,.035,.023],undefined,1);this.tri(upper[i],lower[j],upper[j],[.048,.035,.023],undefined,1);}
  }
  stone(center,scale,angle,variant,color){
    const shape=stoneShapes[variant%4],p=shape.attributes.position,c=Math.cos(angle),s=Math.sin(angle),points=[];
    for(let i=0;i<p.count;i++)points.push([center[0]+(p.getX(i)*c+p.getZ(i)*s)*scale[0],center[1]+p.getY(i)*scale[1],center[2]+(-p.getX(i)*s+p.getZ(i)*c)*scale[2]]);
    if(this.obstructs(points))return;
    for(let i=0;i<points.length;i+=3)this.tri(points[i],points[i+1],points[i+2],color,undefined,3);
  }
  geometry(){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uvs,2));g.setAttribute('reclaimSurface',new THREE.Float32BufferAttribute(this.surfaces,1));g.setIndex(this.indices);
    // Shared front-face vertices smooth the cup instead of producing black
    // faceted arrows. Distinct underside albedo/UV preserves the thin-leaf seam.
    const smooth=mergeVertices(g,1e-6);g.dispose();smooth.computeVertexNormals();smooth.userData.reclaimedRoots=this.roots;smooth.userData.reclaimedSoils=this.soils;return smooth;
  }
}

/** Convex outline shared by the actual pavement cut and its earth infill. */
export function getReclaimedSoilOutline(x,y,z,seed,{radiusX=.48,radiusZ=.21,direction=[1,0]}={}){
  const r=Alea(seed,'root-pocket-outline'),a=r()*Math.PI*2,tx=direction[0]/(Math.hypot(...direction)||1),tz=direction[1]/(Math.hypot(...direction)||1),nx=-tz,nz=tx;
  // A convex hull of irregular radial samples retains robust pavement cuts
  // while removing the repeated perfect ellipse. All points stay in the budget.
  const points=Array.from({length:18},(_,i)=>{const theta=i*Math.PI/9+a+(r()-.5)*.15,radial=.70+r()*.30;return[Math.cos(theta)*radiusX*radial,Math.sin(theta)*radiusZ*radial];}).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const turn=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lower=[],upper=[];
  for(const p of points){while(lower.length>=2&&turn(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
  for(const p of points.slice().reverse()){while(upper.length>=2&&turn(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
  return lower.slice(0,-1).concat(upper.slice(0,-1)).map(([u,v])=>[x+tx*u+nx*v,y,z+tz*u+nz*v]);
}

export function appendReclaimedSoil(out,x,y,z,seed,{radiusX=.48,radiusZ=.21,direction=[1,0],stones=true,heightAt=null}={}){
  const surface=(x,z)=>heightAt?.(x,z)??y;
  const r=Alea(seed,'root-pocket-soil'),outline=getReclaimedSoilOutline(x,y,z,seed,{radiusX,radiusZ,direction}).map(p=>[p[0],surface(p[0],p[2]),p[2]]),middle=[x,surface(x,z)+.014,z],inner=outline.map(p=>{const xx=x+(p[0]-x)*.53,zz=z+(p[2]-z)*.53;return[xx,surface(xx,zz)+.016+r()*.012,zz];}),edge=outline.map(p=>[p[0],p[1]-.012,p[2]]);
  // Below-slab earth and small uplifted aggregate form an actual opening, not a decal.
  for(let i=0;i<outline.length;i++){const j=(i+1)%outline.length,color=[.055+r()*.025,.046+r()*.022,.032+r()*.018];if(out.obstructs([middle,inner[i],inner[j],edge[i],edge[j]]))continue;
    out.tri(middle,inner[j],inner[i],color,undefined,2);out.tri(inner[i],inner[j],edge[i],color,undefined,2);out.tri(edge[i],inner[j],edge[j],color,undefined,2);
  }
  if(stones)for(let i=0,count=2+Math.floor(r()*2);i<count;i++){
    const t=(r()-.5)*radiusX*.95,n=(r()-.5)*radiusZ*.60,tx=direction[0]/(Math.hypot(...direction)||1),tz=direction[1]/(Math.hypot(...direction)||1),size=Math.min(radiusZ*.24,.035+r()*.035);
    const rim=outline[Math.floor(r()*outline.length)],sx=i===0?x+(rim[0]-x)*.72:x+tx*t-tz*n,sz=i===0?z+(rim[2]-z)*.72:z+tz*t+tx*n,scale=i===0?size*.64:size,shade=.8+r()*.45;out.stone([sx,surface(sx,sz)+.015,sz],[scale*(1+r()*.5),scale*.68,scale],r()*Math.PI*2,Math.floor(r()*4),[.12*shade,.112*shade,.094*shade]);
  }
  out.soils.push({center:[x,y,z],radiusX,radiusZ,direction:[...direction],outline});return outline;
}

/** Production root contact samples the same visible terrain triangles as the
 * car and rejects paved footprints before emitting any plant or earth. */
export function createReclaimedSurfaceSampler(world){
  return(lot,x,z)=>{
    const c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0),wx=lot.x+x*c+z*s,wz=lot.z-x*s+z*c;
    if(countyStreetExcludes(world,wx,wz,.035)||world.surfaceContext?.()?.excludes(wx,wz,{height:.40,margin:.035}))return null;
    if(world.county?.candidates(wx,wz).some(q=>q.structure!=='deck'&&q.distance<q.width/2+.035))return null;
    return world.groundHeightAt(wx,wz)-(lot.y||0);
  };
}

/** A minority of buildings have one young rooted colony, not three facade ribbons. */
export function buildingReclamationGeometry(lot,surfaceAt=null){
  const random=Alea(lot.id??lot.index,lot.x,lot.z,'reclaimed-solid-v3');
  const out=new ReclaimedGeometry();if(random()>.32)return out.geometry();
  const masses=lot.housing?(lot.housing.bodies||[]).filter(b=>b.role==='residence'&&b.base<.05).map(b=>({x:b.x,y:b.base+b.h/2,z:b.z,w:b.w,h:b.h,d:b.d})):countyBuildingMassing(lot).masses;
  if(lot.housing){
    const protect=(x,z,front)=>out.protectedVolumes.push({min:[x-.9,-.25,z-(front?1.3:.35)],max:[x+.9,2.55,z+(front?.35:1.3)]});
    for(const x of lot.housing.entrances||[]){protect(x,-lot.depth/2,true);protect(x,lot.depth/2,false);}
    for(const b of lot.housing.bodies||[])if(b.role==='residence'&&b.base===0&&b.z!==0)protect(b.x,b.z+b.d/2,false);
  }else for(const f of countyBuildingMassing(lot).frontages.filter(f=>f.baseY<.05))out.protectedVolumes.push({min:[f.x-.95,-.25,f.z-1.4],max:[f.x+.95,2.6,f.z+.3]});
  const mass=masses.filter(m=>m.y-m.h/2<.05).sort((a,b)=>b.w*b.d-a.w*a.d)[0];if(!mass||mass.w<3.7)return out.geometry();
  const side=random()<.5?-1:1,front=mass.z-mass.d/2,base=[mass.x+side*(mass.w/2-.35-random()*.45),-.12,front-.28],height=Math.min(mass.h-.5,.65+random()*1.50),form=Math.floor(random()*3);
  const soil=getReclaimedSoilOutline(...base,lot.id,{radiusX:.48,radiusZ:.15});if(out.obstructs(soil.map(p=>[p[0],.3,p[2]])))return out.geometry();
  const heights=new Map(),sample=(x,z)=>{const key=x+','+z;if(!heights.has(key))heights.set(key,surfaceAt?surfaceAt(lot,x,z):-.12);return heights.get(key);};
  // All boundary and interior support samples must be soil, not merely the root.
  for(const point of [[base[0],base[2]],...soil.flatMap(p=>[[p[0],p[2]],[base[0]+(p[0]-base[0])*.5,base[2]+(p[2]-base[2])*.5]])])if(!Number.isFinite(sample(...point)))return out.geometry();
  const soilY=sample(base[0],base[2]);base[1]=soilY+.014;
  appendReclaimedSoil(out,base[0],soilY,base[2],lot.id,{radiusX:.48,radiusZ:.15,heightAt:sample});out.roots.push({position:base,normal:[0,0,-1],kind:'wall',height,form,soil:out.soils.at(-1)});
  let previous=base;const count=18+Math.floor(random()*11),phase=random()*6.28;
  for(let i=0;i<count;i++){
    const t=(i+1)/count,spine=[base[0]+Math.sin(t*3.4+phase)*.16*t,base[1]+t*height,base[2]-.035*Math.sin(t*4)],outward=(i%2?1:-1)*(.06+random()*.16)*Math.sin(t*Math.PI),tip=[spine[0]+outward,spine[1]+.015+random()*.06,spine[2]-.03-random()*.08];
    out.stem(previous,spine,[1,0,0],.010*(1-t*.7));out.stem(spine,tip,[1,0,0],.003);previous=spine;
    const yaw=(random()-.5)*.9,up=normalized([outward*.8,.40+random()*.30,-.28-random()*.35]),right=normalized([Math.cos(yaw),0,Math.sin(yaw)]),normal=normalized(cross(right,up)),shade=.77+random()*.33;
    out.leaf(tip,right,up,normal,.065+random()*.045,[.10*shade,.13*shade,.055*shade],form);
  }
  return out.geometry();
}

export function addBuildingReclamation(kit,lot,group){
  if(!kit.reclaimedLeaves||!Number.isFinite(lot.width)||!Number.isFinite(lot.depth)||!Number.isFinite(lot.height))return;
  const g=buildingReclamationGeometry(lot,kit.reclaimedSurfaceAt);if(!g.index.count){g.dispose();return;}
  const mesh=new THREE.Mesh(g,kit.reclaimedLeaves);mesh.name='Sparse rooted dimensional climbing plant';mesh.castShadow=true;mesh.receiveShadow=true;
  group.add(mesh);(group.userData.ownedGeometries||=[]).push(g);group.userData.reclaimedVegetation={triangles:g.index.count/3,colonies:g.userData.reclaimedRoots};
}

/** Actual small leaves on branching woody stems. All roots emerge from one
 * geometric earth pocket; width stays inside the reserved outer-edge margin. */
export function appendPathWeeds(out,x,y,z,seed,direction=[1,0]){
  const r=Alea(seed,'solid-seam-plant'),length=Math.hypot(...direction)||1,tx=direction[0]/length,tz=direction[1]/length,nx=-tz,nz=tx,form=Math.floor(r()*3),height=.16+r()*.23;
  appendReclaimedSoil(out,x,y,z,seed,{direction});out.roots.push({position:[x,y+.014,z],kind:'path',form,height,soil:out.soils.at(-1)});
  const stems=form===2?3:2;
  for(let k=0;k<stems;k++){
    const along=(k-(stems-1)/2)*.13,root=[x+tx*along,y+.018,z+tz*along],lean=(r()-.5)*.26,leaves=form===2?4:5;let previous=root;
    for(let i=0;i<leaves;i++){
      const t=(i+1)/leaves,spine=[root[0]+tx*lean*t*t,y+.018+height*t*(.82+r()*.16),root[2]+tz*lean*t*t];
      out.stem(previous,spine,[nx,0,nz],.005*(1-t*.65));previous=spine;
      const side=i%2?1:-1,angle=(r()-.5)*.6,up=normalized([nx*side*.62+tx*angle,.25+r()*.35,nz*side*.62+tz*angle]),right=[tx,0,tz],normal=normalized(cross(right,up)),tip=[spine[0]+nx*side*.023,spine[1],spine[2]+nz*side*.023],shade=.76+r()*.38;
      out.stem(spine,tip,right,.002);out.leaf(tip,right,up,normal,.055+r()*.035,[.10*shade,.13*shade,.055*shade],form);
    }
  }
}
