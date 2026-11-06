// A destination may connect to any baked regional road, not only the legacy
// north/south trunk. This immutable sampled section is shared by the baker,
// signs, saved destination links and native driving checks.
const cache = new WeakMap();
export function siteReceivingRoad(world, plan) {
  if (!plan?.receivingRoad) return world;
  if (world.receivingPlan === plan) return world;
  world=world.receivingWorld||world;
  let worlds = cache.get(plan);
  if (!worlds) cache.set(plan, worlds = new WeakMap());
  if (worlds.has(world)) return worlds.get(world);
  const road = plan.receivingRoad, points = road.points;
  let previousZ, previousSample;
  const sample = z => {
    if (z === previousZ) return previousSample;
    let lo = 0, hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].z > z) hi = mid; else lo = mid;
    }
    const a = points[lo], b = points[hi];
    const t = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z)));
    previousZ=z;
    return previousSample={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z,
      s:a.s+(b.s-a.s)*t,halfWidth:road.width/2*Math.hypot(b.x-a.x,b.z-a.z)/(b.z-a.z)};
  };
  const result = Object.create(world);
  result.receivingPlan=plan;
  result.receivingWorld=world;
  for(const name of ['heightAt','groundHeightAt','authored','landscape'])
    if(typeof world[name]==='function')result[name]=world[name].bind(world);
  result.roadCenter = z => sample(z).x;
  result.roadHeight = z => sample(z).y;
  result.roadHalfWidth = z => sample(z).halfWidth;
  result.receivingSample = sample;
  result.receivingHeightAt=(x,z)=>{
    const q=world.county.nearest(x,z,{radius:32});
    return q?.edge===road.id?q.y:sample(z).y;
  };
  // Clip access pavement against the real receiving carriageway, with its
  // profiled crown height. Never borrow the distant legacy trunk profile.
  result.highwayProfile = z => {
    const q=sample(z);
    return [-1,1].map(side=>{
      const x=q.x+side*q.halfWidth;
      const surface=world.county.candidates(x,z).find(r=>r.edge===road.id);
      return [x,surface?.surfaceY??q.y+.055,z];
    });
  };
  worlds.set(world, result);
  return result;
}

export function destinationStart(world, plan, advance = 140) {
  const road = siteReceivingRoad(world, plan);
  const entrance = plan.journey.junctions.find(j => j.edge === 'main');
  const z = entrance.z + advance;
  return {x:road.roadCenter(z)-1.8,z,y:road.roadHeight(z),
    yaw:Math.atan((road.roadCenter(z+1)-road.roadCenter(z-1))/2)};
}
