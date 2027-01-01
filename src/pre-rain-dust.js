import {particleSprite,preRainMaterial} from './render/weather-nodes.js';
import * as THREE from 'three/webgpu';
import {createWindfall} from './windfall.js';
import {gustUniforms} from './gust-medium.js';

export const GUST_DUST_BUDGET=Object.freeze({side:16,cell:6,queries:4,particles:256});
const clamp=THREE.MathUtils.clamp;
function hash(x,z,s=0){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^s;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}

export function gustGroundAt(world,x,z){
  if(world.waterAt?.(x,z))return [0,0,0];
  // County avenues can run at any heading. Never sample a parallel highway
  // as the floor or emit grit out of the asphalt in the middle of the street.
  const road=world.county?.nearest(x,z,{ground:true,radius:15});
  if(road&&road.distance<road.width*.5+.3)return [road.surfaceY,0,1];
  // The county's general exclusion also covers the road itself. Only use
  // it after admitting real pavement as a receiving surface.
  if(world.authoredExcludes?.(x,z)||world.buildingInfluence?.(x,z))return [0,0,0];
  if(world.authored?.().underpassAt?.(z)&&Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+4)return [0,0,0];
  const d=road?road.distance-road.width*.5:Math.abs(x-world.roadCenter(z))-world.roadHalfWidth(z),field=world.ruralFieldAt?.(z),woodland=world.forestAt?.(x,z,field)||0;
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
  const material=preRainMaterial(geometry,uniforms);
  const mesh=particleSprite(geometry,material);mesh.name='Pre-rain loose grit and dead leaves';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  let lastX=Infinity,lastZ=Infinity,lastTime=null,dirty=true,complete=false,queries=0,maxQueries=0,totalQueries=0;
  const ring=(x,z)=>((z%side+side)%side)*side+(x%side+side)%side;
  // Read the existing rolling height cache. Ignore missing neighbours and
  // water instead of interpolating across a valley to zero metres elevation.
  function ground(x,z){
    const a=x/cell-.5,b=z/cell-.5,i=Math.floor(a),j=Math.floor(b);
    let y=0,weight=0;
    for(let v=j;v<=j+1;v++)for(let u=i;u<=i+1;u++){
      const k=ring(u,v);
      if(keysX[k]!==u||keysZ[k]!==v||!cache[k*3+2])continue;
      const w=(1-Math.abs(a-u))*(1-Math.abs(b-v));
      weight+=w;y+=w*cache[k*3];
    }
    return weight>.52?y/weight:NaN;
  }
  const litter=world.windAtlas?createWindfall(scene,world.windAtlas,ground,world.seed):null;
  return {uniforms,mesh,texture,geometry,material,litter:litter?.mesh,
    async prewarm(renderer,camera){
      renderer.initTexture(texture);
      const warm=new THREE.Scene(),copy=mesh.clone(),target=new THREE.RenderTarget(1,1,{depthBuffer:false});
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
      // Dry grit under awnings and on the verge can still lift while the road
      // holds a film of water. Saturation and falling rain wash it out.
      const wet=weather.wetness??1;
      // A damp road is not representative of the loose windward verge.
      const dry=(1-.65*THREE.MathUtils.smoothstep(wet,.19,.69))*(1-THREE.MathUtils.smoothstep(wet,.81,.95));
      const wash=(1-(weather.snowBlend||0))*(1-THREE.MathUtils.smoothstep(weather.rainIntensity||0,.015,.13));
      // Leave the volume shader's fast path active for imperceptible gusts.
      const breeze=Math.max(0,THREE.MathUtils.smoothstep(wind,.22,.82)*dry*wash*(.48+.28*Math.sin(time*.84))-.005);
      uniforms.gustAmounts.value.set(Math.max(front.dust||0,breeze*.37),front.mist||0);
      uniforms.gustEnergy.value=Math.max(breeze,(front.intensity||0)*wash);
      litter?.update(dt,anchor,weather);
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
    get state(){return {capacity:particles,textureSize:side,queries,maxQueries,totalQueries,complete,drawCalls:(mesh.visible?1:0)+(litter?.mesh.visible?1:0),litter:litter?.state,dust:uniforms.gustAmounts.value.x,mist:uniforms.gustAmounts.value.y};},
    dispose(){litter?.dispose();scene.remove(mesh);mesh.geometry.dispose();geometry.dispose();material.dispose();texture.dispose();},
  };
}
