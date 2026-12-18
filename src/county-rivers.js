// Shared river geography: the same samples drive water, banks, recovery and maps.
export function createRiverField(rivers = []) {
  const grid = new Map(),
    size = 1024,
    margin = 650;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  for (const river of rivers)
    for (let i = 1; i < river.points.length; i++) {
      const a = river.points[i - 1],
        b = river.points[i],
        reach = Math.max(a.width, b.width) / 2 + margin;
      const segment = { a, b, river };
      for (
        let x = Math.floor((Math.min(a.x, b.x) - reach) / size);
        x <= Math.floor((Math.max(a.x, b.x) + reach) / size);
        x++
      )
        for (
          let z = Math.floor((Math.min(a.z, b.z) - reach) / size);
          z <= Math.floor((Math.max(a.z, b.z) + reach) / size);
          z++
        ) {
          const key = `${x},${z}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(segment);
        }
    }
  function at(x, z, extra = 0, includePoint = false) {
    let best = null;
    for (const { a, b, river } of grid.get(
      `${Math.floor(x / size)},${Math.floor(z / size)}`,
    ) || []) {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1));
      const distance = Math.hypot(x - a.x - dx * t, z - a.z - dz * t),
        halfWidth = (a.width + (b.width - a.width) * t) / 2;
      if (
        distance > halfWidth + extra ||
        (best && distance - halfWidth >= best.distance - best.halfWidth)
      )
        continue;
      best = {
        distance,
        halfWidth,
        level: a.y + (b.y - a.y) * t,
        id: river.id,
      };
      if(includePoint){best.x=a.x+dx*t;best.z=a.z+dz*t;}
    }
    return best;
  }
  return {
    rivers,
    at,
    height(x, z, base) {
      const q = at(x, z, margin);
      if (!q) return base;
      const bank = q.distance - q.halfWidth,
        t = clamp(bank / 450),
        blend = t * t * (3 - 2 * t);
      const bed =
        q.level +
        (bank < 0 ? Math.max(-8, bank * 0.12) : Math.min(5, bank * 0.04));
      let h=bed+(base-bed)*blend;
      // The inlet built up a low gravel bar below the south shore road.
      // Let the headlands cut the view again between the two bridge spans.
      if(bank>0&&x>5220&&x<8450&&z<-45000&&z>-46280&&
         (q.id==='crescent'||q.id==='dawn-burn'||q.id==='otter')){
        const smooth=t=>{const u=clamp(t);return u*u*(3-2*u);};
        const open=smooth((-z-45000)/184)*smooth((z+46280)/320)*
          smooth((x-5220)/285)*smooth((8450-x)/460)*(1-smooth((bank-185)/230));
        const shelf=q.level+Math.min(4.7,bank*.046)+.78*Math.sin(x*.028+z*.016);
        h+=open*(Math.min(h,shelf)-h);
      }
      return h;
    },
  };
}
