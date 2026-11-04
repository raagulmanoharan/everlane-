import * as THREE from 'three';

export const SPLASH_BUDGET=Object.freeze({side:12,cell:2,particlesPerCell:4,samplesPerUpdate:8});
const hash=(x,z,s)=>{let h=Math.imul(x,374761393)^Math.imul(z,668265263)^s;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};

/** Outdoor receiving surface only. Keep water, roofs and covered campus rooms
 * out of the splash field; a bridge deck uses its driving surface, not its bed. */
export function rainSurfaceAt(world,x,z,y){
 const road=world.driveSurfaceAt?.(x,z,y);
 if(world.buildingInfluence?.(x,z)&&!road)return null;
 const height=road?.surfaceY??world.groundHeightAt(x,z);
 // Road exclusion is a plant-placement contract, not a roof. The old blanket
 // authoredExcludes check suppressed every county road's rain interaction.
 // Upper decks really shelter the lower road while remaining valid receivers.
 if(world.county?.candidates(x,z).some(q=>q.surfaceY>height+.6))return null;
 for(const {plan,group} of world.authoredSiteInstances?.values()||[]){
  const dx=x-plan.x,dz=z-plan.z,lx=plan.c*dx-plan.s*dz,lz=plan.s*dx+plan.c*dz;
  const boxes=group.children?.[0]?.userData.authoredColliders||[];
  for(const b of boxes){
   if(plan.y+b.center[1]+b.halfExtents[1]<=height+.6)continue;
   const bx=lx-b.center[0],bz=lz-b.center[2],c=Math.cos(b.rotationY||0),s=Math.sin(b.rotationY||0);
   if(Math.abs(c*bx-s*bz)<b.halfExtents[0]&&Math.abs(s*bx+c*bz)<b.halfExtents[2])return null;
  }
 }
 const underpass=world.authored?.().underpassAt?.(z);
 if(underpass&&road?.id==='highway')return null;
 if(world.waterAt?.(x,z)&&!road)return null;
 return Number.isFinite(height)?height:null;
}

/** 576 GPU droplets, one draw. Recycled world-grid slots require at most eight
 * receiving-surface queries per update and no work when standing still/dry. */
export function createRainSplashes(world){
 const {side,cell,particlesPerCell,samplesPerUpdate}=SPLASH_BUDGET,slots=side*side,count=slots*particlesPerCell;
 const position=new Float32Array(count*3),motion=new Float32Array(count*4),keysX=new Int32Array(slots).fill(2147483647),keysZ=keysX.slice();
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('splashMotion',new THREE.BufferAttribute(motion,4).setUsage(THREE.DynamicDrawUsage));
 const uniforms={splashTime:{value:0},splashAnchor:{value:new THREE.Vector3()},splashAmount:{value:0}};
 const material=new THREE.PointsMaterial({color:0xb9c5cc,size:.026,transparent:true,opacity:.36,depthWrite:false});
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute vec4 splashMotion;uniform float splashTime,splashAmount;uniform vec3 splashAnchor;varying float splashFade;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   float seed=splashMotion.x,phase=fract(splashTime*(.55+seed*.45)+seed*17.),age=phase/.26;
   float radius=age*(.025+seed*.055),angle=splashMotion.y;
   transformed.xz+=vec2(cos(angle),sin(angle))*radius;
   transformed.y+=sin(clamp(age,0.,1.)*3.14159)*(.035+seed*.04);
   float distance=length(position.xz-splashAnchor.xz);
   splashFade=splashMotion.z*splashAmount*smoothstep(2.7,3.6,distance)*(1.-smoothstep(8.,12.,distance));
   splashFade*=1.-smoothstep(2.,4.,abs(position.y-splashAnchor.y));
   splashFade*=smoothstep(0.,.08,age)*(1.-smoothstep(.40,1.,age));
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float splashFade;').replace('#include <map_particle_fragment>',`#include <map_particle_fragment>
   diffuseColor.a*=splashFade*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5)));if(diffuseColor.a<.003)discard;`);
 };material.customProgramCacheKey=()=> 'terrain-rain-splashes-v1';
 const mesh=new THREE.Points(geometry,material);mesh.name='Sparse rain surface impacts';mesh.frustumCulled=false;mesh.visible=false;
 let cursor=0,lastX=Infinity,lastZ=Infinity,lastY=Infinity,queries=0,maxQueries=0,active=0;
 return {mesh,geometry,material,get state(){return {capacity:count,activeCells:active,surfaceQueries:queries,maxQueriesPerUpdate:maxQueries,drawCalls:mesh.visible?1:0};},
  update(time,anchor,amount){
   uniforms.splashTime.value=time;uniforms.splashAnchor.value.copy(anchor);uniforms.splashAmount.value=amount;mesh.visible=amount>.001;queries=0;if(!mesh.visible)return;
   if(Math.abs(anchor.y-lastY)>3){keysX.fill(2147483647);lastY=anchor.y;cursor=0;}
   const cx=Math.floor(anchor.x/cell),cz=Math.floor(anchor.z/cell);if(cx!==lastX||cz!==lastZ){cursor=0;lastX=cx;lastZ=cz;}
   let dirty=false;
   for(let scanned=0;scanned<slots&&queries<samplesPerUpdate;scanned++){
    const k=cursor++%slots,x=cx+(k%side)-side/2,z=cz+Math.floor(k/side)-side/2,slot=((z%side+side)%side)*side+(x%side+side)%side;
    if(keysX[slot]===x&&keysZ[slot]===z)continue;
    keysX[slot]=x;keysZ[slot]=z;queries++;dirty=true;
    const seed=hash(x,z,world.seed||0),wx=(x+.18+seed*.64)*cell,wz=(z+.18+hash(x,z,137+(world.seed||0))*.64)*cell;
    const height=rainSurfaceAt(world,wx,wz,anchor.y+1),enabled=height===null?0:1;
    active+=enabled-motion[slot*particlesPerCell*4+2];
    for(let j=0;j<particlesPerCell;j++){const i=slot*particlesPerCell+j;position.set([wx,(height??anchor.y)+.012,wz],i*3);motion.set([seed,j/particlesPerCell*Math.PI*2+seed*4.,enabled,0],i*4);}
   }
   maxQueries=Math.max(maxQueries,queries);if(dirty){geometry.attributes.position.needsUpdate=true;geometry.attributes.splashMotion.needsUpdate=true;}
  },dispose(){geometry.dispose();material.dispose();}};
}
