import {abs, dFdx, dFdy, dot, float, floor, fract, length, sin, smoothstep, vec2, vec3} from 'three/tsl';
import {noiseHash} from '../render/surface-nodes.js';

// The macro lens resolves water below the normal driving shader's footprint.
// Coordinates stay on the uploaded pane in metres, including during a pan.
function seed(p) {
  return vec3(noiseHash(p), noiseHash(p.add(vec2(5.71, 9.14))),
    noiseHash(p.add(vec2(36.8, 2.37)))).toVar();
}

function droplets(p, frequency, clock) {
  const grid = p.mul(frequency).toVar();
  const cell = floor(grid).toVar();
  const random = seed(cell);
  const centre = random.xy.mul(.68).add(.16);
  const delta = fract(grid).sub(centre).toVar();
  const radius = random.z.mul(random.z).mul(.125).add(.046);
  const life = fract(clock.mul(.19).add(random.x).add(random.y));
  const wet = smoothstep(.09, .24, life).mul(float(1).sub(smoothstep(.84, 1, life)));
  const dist = length(delta.mul(vec2(1.08, .89)));
  return float(1).sub(smoothstep(radius.mul(.15), radius, dist)).mul(wet);
}

function rivulet(p, clock, origin, offset, rate, span) {
  // Each bead drains down the pane, leaving a few centimetres of water.
  // The film pinches off in places. Only the leading bead casts a deep shadow.
  const path = p.y.mul(78).add(offset * 14).toVar();
  const bend = sin(path).mul(.0025).add(sin(path.mul(2.21)).mul(.0016))
    .add(sin(path.mul(5.57)).mul(.00037));
  const x = p.x.sub(origin).add(bend).toVar();
  const fall = fract(clock.sub(7.3).mul(rate).add(offset)).mul(.254);
  const y = p.y.sub(1.272).add(fall).toVar();
  const tail = smoothstep(0, .003, y).mul(float(1).sub(smoothstep(span * .32, span, y)));
  const pooling = smoothstep(-.55, .73, sin(path.mul(4.19)).add(sin(path.mul(7.13)).mul(.53)));
  const width = pooling.mul(.00105).add(.00055);
  const trace = float(1).sub(smoothstep(0, width, abs(x))).mul(tail).mul(pooling.mul(.26).add(.055));
  const bead = length(vec2(x, y.mul(.68)));
  return trace.max(float(1).sub(smoothstep(.00048, .0031, bead)).mul(.78));
}

export function rainCloseup(light, pane, clock, resolution) {
  const p = pane.xy;
  const running = rivulet(p, clock, .163, .50, .084, .057)
    .max(rivulet(p, clock, .287, .284, .112, .044)).toVar();
  const height = running.max(droplets(p, 93, clock))
    .max(droplets(p.add(vec2(1.7, .43)), 221, clock).mul(.58)).toVar();
  const slope = vec2(dFdx(height), dFdy(height)).mul(resolution.y.div(470));
  const edge = dot(slope, vec2(.24, .97)).toVar();
  const dark = height.mul(.67).add(smoothstep(.04, .35, edge.negate()).mul(.21));
  const glint = smoothstep(.015, .115, dFdx(running).mul(resolution.y.div(470))).mul(.092);
  const catchLight = smoothstep(.08, .39, edge).mul(.23).add(smoothstep(.32, .68, edge).mul(.74)).add(glint);
  const cloud = sin(p.x.mul(27).add(p.y.mul(8))).mul(.16).add(sin(p.y.mul(43)).mul(.08));
  return light.mul(float(1).add(cloud).sub(dark)).add(vec3(.85, .94, 1).mul(catchLight));
}
