import {float,vec2,vec3,mix,sin,smoothstep,positionWorld,positionGeometry,uv,fract,floor,abs,fwidth,max,positionViewDirection,normalViewGeometry,dot} from 'three/tsl';
import {atmosphereUniforms} from './atmosphere.js';
import {live,noise2,noiseHash,surfaceLayer} from './render/surface-nodes.js';
export {dressFront,coloniseTree,bankGutter} from './street-growth.js';
export function weatherStreetMaterial(materials,surface){
  const wet=live(surface.surfaceWetness),clock=live(atmosphereUniforms.clock);
  // A slight flutter at the free ends of the vertical ivy. Leaf litter stays put.
  const a=positionGeometry;
  const flex=smoothstep(.02,.49,uv().y).mul(float(1).sub(smoothstep(.49,.51,uv().x)));
  const phase=a.x.mul(.82).add(a.z.mul(.42)).add(clock.mul(1.75));
  materials.growth.positionNode=a.add(vec3(.026,0,.013).mul(flex).mul(sin(phase)));
  surfaceLayer(materials.growth,'wet-leaf',30,s=>({
    color:s.color.mul(float(1.34).sub(wet.mul(.22))),
    roughness:float(.95).sub(wet.mul(.21))
  }));
  // The existing sash scan has four by four windows. Match the glazing
  // to their reveals, leaving lintels, putty and the meeting rails matte.
  // Each bay derives its exposure from the building and bay number. No
  // new window meshes or reflection captures, including on the phone.
  const bay=uv().mul(4),local=fract(bay),span=abs(local.sub(.5));
  const footprint=max(fwidth(bay),vec2(.008));
  const pane=vec2(1).sub(smoothstep(vec2(.225,.355).sub(footprint.mul(.5)),
    vec2(.225,.355).add(footprint.mul(.5)),span));
  // Keep the fine vertical muntins visible at street distance. Resolve
  // to the mean transmission beyond the point they cover a pixel.
  const bars=smoothstep(.006,.016,abs(span.x.sub(.074)));
  const meeting=smoothstep(.012,.035,span.y).mul(mix(bars,.9,smoothstep(.014,.076,footprint.x)));
  const clear=pane.x.mul(pane.y).mul(meeting).mul(float(1).sub(smoothstep(.24,.72,max(footprint.x,footprint.y))));
  const block=floor(positionWorld.xz.sub(positionGeometry.xz).div(64).add(.5));
  const variation=noiseHash(floor(bay).add(block));
  const oblique=float(1).sub(abs(dot(normalViewGeometry,positionViewDirection))).clamp();
  const sky=live(atmosphereUniforms.daylight).mul(smoothstep(.06,.94,local.y).mul(.72).add(.28));
  const reflection=vec3(.083,.112,.14).mul(sky).mul(variation.mul(.92).add(.18)).mul(oblique.mul(1.25).add(.72));
  surfaceLayer(materials.brick,'sash',40,s=>({
    color:s.color.mul(1.13).add(reflection.mul(clear)),
    roughness:mix(s.roughness,variation.mul(.27).add(.24),clear)
  }));
  // Dirty rain trails follow gravity across the join between upper masonry
  // and the inset shutters. World space keeps neighbouring modules distinct.
  const p=positionWorld;
  const horizontal=p.x.add(p.z);
  const damp=noise2(vec2(horizontal.mul(.42),p.y.mul(.29)));
  const streak=noise2(vec2(horizontal.mul(3.2),p.y.mul(.17)));
  const stain=smoothstep(.34,.81,damp.mul(.62).add(streak.mul(.38)));
  for(const m of [materials.brick,materials.shop,materials.steel]){
    surfaceLayer(m,'runoff',32,s=>({
      color:s.color.mul(mix(vec3(.97,.93,.86),vec3(.36,.405,.29),stain))
        .mul(float(1).sub(wet.mul(.12))),
      roughness:mix(s.roughness,.89,stain)
    }));
  }
}
