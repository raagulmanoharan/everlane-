import * as THREE from 'three';
import {gustMediumGLSL,gustUniforms} from './gust-medium.js';

export const GUST_DUST_BUDGET=Object.freeze({side:16,cell:6,queries:4,particles:256});
const clamp=THREE.MathUtils.clamp;
function hash(x,z,s=0){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^s;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}

export function gustGroundAt(world,x,z){
  if(world.waterAt?.(x,z)||world.buildingInfluence?.(x,z)||world.authoredExcludes?.(x,z))return [0,0,0];
  if(world.authored?.().underpassAt?.(z)&&Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+4)return [0,0,0];
  const d=Math.abs(x-world.roadCenter(z))-world.roadHalfWidth(z),field=world.ruralFieldAt?.(z),woodland=world.forestAt?.(x,z,field)||0;
  const height=d<.4?world.roadSurfaceAt(x,z):world.groundHeightAt(x,z);
  if(!Number.isFinite(height))return [0,0,0];
  const paved=d<.4||world.branchExcludes?.(x,z,.5)||world.neighborhoodLaneAt?.(x,z)>0;
  const loose=field?.type==='barren'?.85:field?.type==='farmland'?.55:field?.type==='wild_field'?.12:.20;
  const emission=paved?0:d<4.5?.80:loose*(1-woodland*.9);
  return [height,emission,1];
}

/** Bounded, preallocated outdoor field. Terrain is sampled only as grid cells
 * enter the reserve: four queries per update, zero when stationary and warm. */
export function createPreRainDust(scene,world){
  const {side,cell,queries:budget,particles}=GUST_DUST_BUDGET,count=side*side,extent=side*cell;
  const data=new Uint16Array(count*4),keysX=new Int32Array(count).fill(2147483647),keysZ=keysX.slice(),cache=new Float32Array(count*3);
  const texture=new THREE.DataTexture(data,side,side,THREE.RGBAFormat,THREE.HalfFloatType);texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  const uniforms=gustUniforms();uniforms.gustGround.value=texture;uniforms.gustRegion.value.z=extent;
  Object.assign(uniforms,{gustTime:{value:0},gustEnergy:{value:0},gustDaylight:{value:1}});
  const positions=new Float32Array(particles*3),seeds=new Float32Array(particles);
  for(let i=0;i<particles;i++)seeds[i]=hash(i,117,world.seed||0);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('gustSeed',new THREE.BufferAttribute(seeds,1));
  const material=new THREE.ShaderMaterial({name:'PreRainGritAndLeaves',uniforms,transparent:true,depthWrite:false,depthTest:true,toneMapped:true,
    vertexShader:`${gustMediumGLSL}
      uniform float gustTime,gustEnergy,gustDaylight;attribute float gustSeed;varying float opacity,leaf,angle;varying vec3 tint;
      void main(){
        float s=gustSeed,phase=fract(gustTime*.11+s*17.);leaf=step(.84,s);angle=gustTime*(.9+s)+s*31.;
        vec3 p=position;vec4 source=gustSurface(p.xz);
        p.xz+=vec2(.916,.401)*phase*(6.+s*7.)+vec2(-.401,.916)*sin(phase*6.28+s*31.)*.55;
        vec4 floorSample=gustSurface(p.xz);p.y=floorSample.r+.055+sin(phase*3.14159)*(.10+leaf*.45);
        float distance=length(p-cameraPosition),edge=1.-smoothstep(19.,32.,length(p.xz-(gustRegion.xy+gustRegion.z*.5)));
        opacity=source.g*floorSample.b*floorSample.a*edge*smoothstep(2.5,5.,distance);
        opacity*=smoothstep(0.,.15,phase)*(1.-smoothstep(.70,1.,phase));
        opacity*=mix(gustAmounts.x*.5,gustEnergy*.7,leaf);
        tint=mix(vec3(.24,.23,.20),vec3(.24,.18,.11),leaf)*(.18+gustDaylight*.75);
        vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((leaf>.5?48.:12.)/max(1.,-view.z),.8,6.);
        if(opacity<.005)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`varying float opacity,leaf,angle;varying vec3 tint;
      void main(){vec2 q=gl_PointCoord-.5;float c=cos(angle),s=sin(angle);q=mat2(c,-s,s,c)*q;
        float shape=mix(length(q)*2.,abs(q.x)*3.4+abs(q.y)*1.4,leaf);
        float a=opacity*(1.-smoothstep(.4,1.,shape));if(a<.005)discard;gl_FragColor=vec4(tint,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new THREE.Points(geometry,material);mesh.name='Pre-rain loose grit and dead leaves';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  let lastX=Infinity,lastZ=Infinity,lastTime=null,dirty=true,complete=false,queries=0,maxQueries=0,totalQueries=0;
  const ring=(x,z)=>((z%side+side)%side)*side+(x%side+side)%side;
  return {uniforms,mesh,texture,geometry,material,
    async prewarm(renderer,camera){
      renderer.initTexture(texture);
      const warm=new THREE.Scene(),copy=mesh.clone(),target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
      const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
      copy.visible=true;warm.add(copy);
      try{
        await renderer.compileAsync(warm,camera);
        // compileAsync prepares the program but not vertex buffers. One hidden
        // loading-time draw uploads those too, avoiding first-gust allocation.
        renderer.setRenderTarget(target);renderer.render(warm,camera);
      }finally{renderer.setRenderTarget(previous,face,level);target.dispose();warm.clear();}
    },
    update(time,anchor,weather){
      const dt=lastTime===null?0:clamp(time-lastTime,0,.25);lastTime=time;
      const front=weather.gustFront||{},wind=weather.wind??.3;
      uniforms.gustTime.value=time;uniforms.gustDaylight.value=weather.daylight??1;
      uniforms.gustFlow.value.x+=dt*(.85+wind*3.6);uniforms.gustFlow.value.y+=dt*(.37+wind*1.58);
      uniforms.gustAmounts.value.set(front.dust||0,front.mist||0);
      uniforms.gustEnergy.value=(front.intensity||0)*(1-(weather.snowBlend||0))*(1-THREE.MathUtils.smoothstep(weather.rainIntensity||0,.06,.25));
      mesh.visible=uniforms.gustEnergy.value>.005;
      const cx=Math.floor(anchor.x/cell),cz=Math.floor(anchor.z/cell);queries=0;
      if(cx!==lastX||cz!==lastZ){lastX=cx;lastZ=cz;dirty=true;complete=false;}
      uniforms.gustRegion.value.set((cx-side/2)*cell,(cz-side/2)*cell,extent,cell);
      if(complete&&!dirty)return;
      let missing=0;
      for(let k=0;k<count;k++){
        const x=cx+k%side-side/2,z=cz+Math.floor(k/side)-side/2,slot=ring(x,z);
        if(keysX[slot]!==x||keysZ[slot]!==z){
          if(queries<budget){const sample=gustGroundAt(world,(x+.5)*cell,(z+.5)*cell);keysX[slot]=x;keysZ[slot]=z;cache.set(sample,slot*3);positions.set([(x+.2+hash(x,z,5)*.6)*cell,0,(z+.2+hash(x,z,7)*.6)*cell],slot*3);queries++;dirty=true;}
          else missing++;
        }
        const valid=keysX[slot]===x&&keysZ[slot]===z;
        for(let c=0;c<3;c++)data[k*4+c]=THREE.DataUtils.toHalfFloat(valid?cache[slot*3+c]:0);
        data[k*4+3]=valid?THREE.DataUtils.toHalfFloat(1):0;
      }
      totalQueries+=queries;maxQueries=Math.max(maxQueries,queries);complete=missing===0;
      if(dirty){texture.needsUpdate=true;geometry.attributes.position.needsUpdate=true;dirty=false;}
    },
    get state(){return {capacity:particles,textureSize:side,queries,maxQueries,totalQueries,complete,drawCalls:mesh.visible?1:0,dust:uniforms.gustAmounts.value.x,mist:uniforms.gustAmounts.value.y};},
    dispose(){scene.remove(mesh);geometry.dispose();material.dispose();texture.dispose();},
  };
}
