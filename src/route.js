import {createLandscape} from './landscape.js';
import Alea from 'alea';

// Amplitudes and knot spacing define hard bounds, not just typical values.
const BENDS = { stream: 'bends', amplitude: 34, spacing: 110 };
const WANDER = { stream: 'wander', amplitude: 18, spacing: 720 };
const HILLS = { stream: 'hills', amplitude: 6, spacing: 600 };
const ROLLS = { stream: 'rolls', amplitude: 1, spacing: 180 };
const WIDTH = { stream: 'width', amplitude: 2.2, spacing: 1700 };
const BASE_HEIGHT = 18;
const CACHE_LIMIT = 192;
const SAMPLE_LIMIT = 1024;
const MAX_CURVATURE = 4 * BENDS.amplitude / BENDS.spacing ** 2
  + 4 * WANDER.amplitude / WANDER.spacing ** 2;

export const ROUTE_LIMITS = Object.freeze({
  corridorHalfWidth: BENDS.amplitude + WANDER.amplitude,
  minimumElevation: BASE_HEIGHT - HILLS.amplitude - ROLLS.amplitude,
  maximumElevation: BASE_HEIGHT + 80 + HILLS.amplitude + ROLLS.amplitude,
  maximumGrade: 80 / 1800 + 2 * HILLS.amplitude / HILLS.spacing + 2 * ROLLS.amplitude / ROLLS.spacing,
  maximumCurvature: MAX_CURVATURE,
  minimumTurnRadius: 1 / MAX_CURVATURE,
  cacheLimit: CACHE_LIMIT,
  sampleCacheLimit: SAMPLE_LIMIT * 2,
});

/**
 * A random-access road through the world's existing north/south corridor.
 * Forward travel is decreasing z. Knots are seeded individually so unloading,
 * revisiting, or generating chunks in another order cannot change the road.
 * Terrain and water guide deterministic local choices within that corridor;
 * rejected trials repel later trials, rather than recording a global path history.
 */
export function createRoute(seed = 'everwild', {centerline=null}={}) {
  const seedKey = String(seed);
  const cache = new Map(),landscape=createLandscape(seedKey),decisions=new Map(),bridgeCache=new Map(),bridgeCells=new Map(),sampleCaches=[];
  // Terrain samples often have distinct z values within the same spline span.
  // The four independently seeded knots are identical throughout that span.
  const activeKnots=new Map();
  // Terrain, grass and colliders repeatedly ask for exactly the same road
  // coordinates. Reuse those values without quantizing or changing the route.
  function memoizeSample(sample){
    const values=new Map();sampleCaches.push(values);
    return z=>{
      const cached=values.get(z);if(cached!==undefined)return cached;
      const value=sample(z);if(values.size>=SAMPLE_LIMIT)values.delete(values.keys().next().value);values.set(z,value);return value;
    };
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  // Seeded road districts have different turn rhythms. Cubic knot blending
  // preserves continuous position, heading and curvature at district joins.
  function character(index){
    const district=Math.floor(index/18),random=Alea('everwild-road-character-v1',seedKey,String(district));
    const pick=random(),kind=pick<.27?'straight':pick<.62?'sweeping':'winding';
    return {kind,district,phase:random()*Math.PI*2,period:kind==='winding'?2.1+random()*1.4:6+random()*4,amplitude:.72+random()*.25,offset:(random()-.5)*.45};
  }
  function desiredBend(index){
    const c=character(index),local=index-c.district*18;
    return c.kind==='straight'?c.offset:c.amplitude*Math.sin(c.phase+local*Math.PI/c.period);
  }
  // Each control point can be reconstructed independently, preserving random
  // access and stable chunk generation while considering a terrain horizon.
  function selectBend(index,baseline){
    const z=index*BENDS.spacing,wander=spline(WANDER,z),rejected=[],candidates=[],perturbation=character(index).kind==='straight'?.08:.30;
    for(let j=0;j<9;j++){
      const draw=j===0?baseline:clamp(baseline+(Alea('everwild-candidate-v2',seedKey,String(index),String(j))()*2-1)*perturbation,-1,1);
      const x=draw*BENDS.amplitude+wander,h=landscape.rawHeight(x,z);
      const along=Math.abs(landscape.rawHeight(x,z+45)-landscape.rawHeight(x,z-45))/90;
      const lateral=Math.abs(landscape.rawHeight(x+16,z)-landscape.rawHeight(x-16,z))/32;
      let water=0;for(const dz of [-85,0,85])if(landscape.lakeAt(x,z+dz))water++;
      const blocked=water>0||along>.16||lateral>.22;
      // Rejected candidates repel subsequent trials. This is local to one
      // deterministic search and is bounded; no persistent global path history.
      const repulsion=rejected.reduce((sum,r)=>sum+Math.max(0,1-Math.abs(x-r)/24)*.32,0);
      const score=along*4+lateral*2+Math.abs(draw-baseline)*.12+water*4+repulsion;
      candidates.push({draw,x,along,lateral,water,repulsion,score,blocked});
      if(blocked)rejected.push(x);
    }
    candidates.sort((a,b)=>Number(a.blocked)-Number(b.blocked)||a.score-b.score||a.draw-b.draw);
    const chosen=candidates[0];if(decisions.size>=CACHE_LIMIT)decisions.delete(decisions.keys().next().value);
    decisions.set(index,{index,z,chosen:{...chosen},rejected:rejected.length,candidates:candidates.length});return chosen.draw;
  }

  function knot(stream, index) {
    const key = `${stream}:${index}`;
    if (cache.has(key)) return cache.get(key);
    const initial = Alea('everwild-route-v1', seedKey, stream, String(index))() * 2 - 1;
    const value=stream===BENDS.stream?selectBend(index,desiredBend(index)):stream===HILLS.stream?clamp((landscape.rawHeight(center(index*HILLS.spacing),index*HILLS.spacing)-landscape.uplift(index*HILLS.spacing)-BASE_HEIGHT)/HILLS.amplitude,-1,1):initial;
    // FIFO eviction changes performance only: every value is independently seeded.
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(key, value);
    return value;
  }

  function spline(config, z, order = 0) {
    if (!Number.isFinite(z)) throw new RangeError('Route coordinate must be finite.');
    const u = z / config.spacing;
    const i = Math.floor(u);
    const t = u - i;
    let span=activeKnots.get(config.stream);
    if(!span||span.index!==i){
      span={index:i,a:knot(config.stream,i-1),b:knot(config.stream,i),c:knot(config.stream,i+1),d:knot(config.stream,i+2)};
      activeKnots.set(config.stream,span);
    }
    const {a,b,c,d}=span;
    if (order === 1) {
      return config.amplitude / config.spacing * (
        -((1 - t) ** 2) * a / 2
        + (1.5 * t * t - 2 * t) * b
        + (-1.5 * t * t + t + 0.5) * c
        + t * t * d / 2
      );
    }
    if (order === 2) {
      return config.amplitude / config.spacing ** 2 * (
        (1 - t) * a + (3 * t - 2) * b + (1 - 3 * t) * c + t * d
      );
    }
    return config.amplitude / 6 * (
      (1 - t) ** 3 * a
      + (3 * t ** 3 - 6 * t * t + 4) * b
      + (-3 * t ** 3 + 3 * t * t + 3 * t + 1) * c
      + t ** 3 * d
    );
  }

  const centreDetail=centerline ? .12 : 1;
  const center = memoizeSample(z => (centerline?centerline(z):0)+centreDetail*(spline(BENDS, z) + spline(WANDER, z)));
  const height = memoizeSample(z => BASE_HEIGHT + landscape.uplift(z) + spline(HILLS, z) + spline(ROLLS, z));
  const derivative = z => (centerline?centerline(z,1):0)+centreDetail*(spline(BENDS, z, 1) + spline(WANDER, z, 1));
  const secondDerivative = z => (centerline?centerline(z,2):0)+centreDetail*(spline(BENDS, z, 2) + spline(WANDER, z, 2));
  const heightDerivative = z => landscape.uplift(z,1) + spline(HILLS, z, 1) + spline(ROLLS, z, 1);
  const heightSecondDerivative = z => landscape.uplift(z,2) + spline(HILLS, z, 2) + spline(ROLLS, z, 2);
  // True longitudinal grade divides elevation change by horizontal arc length.
  const crossSection = (z,weights={}) => {
    const village=Math.min(1,Math.max(0,weights.village||0)),mountain=Math.min(1,Math.max(0,weights.mountain||0));
    const varied=8.55+spline(WIDTH,z),rural=Math.max(6.8,Math.min(9.8,varied));
    const halfWidth=rural*(1-village-mountain)+4.9*village+7.6*mountain;
    return {halfWidth,kind:village>.55?'village':mountain>.55?'mountain':halfWidth>9.05?'highway':'country'};
  };
  const grade = z => heightDerivative(z) / Math.hypot(1, derivative(z));
  const curvature = z => Math.abs(secondDerivative(z)) / (1 + derivative(z) ** 2) ** 1.5;

  // Evaluate bounded candidate crossings and search outward for dry, gentle
  // landing sites. A lake can only span a finite interval in the z corridor.
  function bridgeFor(lake){
    if(bridgeCache.has(lake.id))return bridgeCache.get(lake.id);
    const step=4,lo=Math.floor((lake.z-lake.rz*1.2-16)/step)*step,hi=Math.ceil((lake.z+lake.rz*1.2+16)/step)*step;
    let first=Infinity,last=-Infinity;
    for(let z=lo;z<=hi;z+=step)if(landscape.distance(lake,center(z),z)<.99){first=Math.min(first,z);last=Math.max(last,z);}
    let plan=null;
    if(Number.isFinite(first)){
      const landing=(edge,dir)=>{for(let offset=0;offset<=64;offset+=step){const z=edge+dir*offset,x=center(z),slope=Math.abs(landscape.rawHeight(center(z+10),z+10)-landscape.rawHeight(center(z-10),z-10))/20;if(landscape.distance(lake,x,z)>1.12&&slope<.18&&Math.abs(grade(z))<.08&&curvature(z)<MAX_CURVATURE+.000001)return z;}return null;};
      const start=landing(first,-1),end=landing(last,1);
      if(start!==null&&end!==null&&end-start<=360&&height((start+end)/2)>lake.level+5)
        plan=Object.freeze({id:`bridge:${lake.id}`,lakeId:lake.id,start,end,span:end-start,waterLevel:lake.level,kind:end-start<30?'culvert':'bridge'});
    }
    if(bridgeCache.size>=128)bridgeCache.delete(bridgeCache.keys().next().value);bridgeCache.set(lake.id,plan);return plan;
  }
  function bridgesNear(z){
    const cell=Math.floor(z/256);if(bridgeCells.has(cell))return bridgeCells.get(cell);
    const middle=cell*256+128,plans=landscape.lakesNear(centerline?center(middle):0,middle,420).map(bridgeFor).filter(Boolean);
    if(bridgeCells.size>=32)bridgeCells.delete(bridgeCells.keys().next().value);bridgeCells.set(cell,plans);return plans;
  }
  function bridgeAt(z){if(!Number.isFinite(z))throw new RangeError('Bridge coordinate must be finite');return bridgesNear(z).find(p=>z>=p.start&&z<=p.end)||null;}

  return Object.freeze({
    seed: seedKey,
    landscape,bridgeAt,bridgesNear,
    characterAt(z){if(!Number.isFinite(z))throw new RangeError('Route coordinate must be finite');return character(Math.floor(z/BENDS.spacing));},
    selection(index){knot(BENDS.stream,index);if(!decisions.has(index)){selectBend(index,desiredBend(index));}return decisions.get(index);},
    limits: ROUTE_LIMITS,
    center,
    height,
    derivative,
    secondDerivative,
    heightDerivative,
    heightSecondDerivative,
    crossSection,
    grade,
    curvature,
    sample(z) {
      return { x: center(z), y: height(z), z, dx: derivative(z), dy: heightDerivative(z),
        grade: grade(z), curvature: curvature(z) };
    },
    get cacheSize() { return cache.size; },
    get sampleCacheSize() { return sampleCaches.reduce((size,c)=>size+c.size,0); },
    clearCache() { cache.clear(); activeKnots.clear(); decisions.clear();bridgeCache.clear();bridgeCells.clear();for(const samples of sampleCaches)samples.clear(); },
  });
}
