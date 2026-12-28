import {abs,uv,normalLocal,positionGeometry,modelViewMatrix,cameraProjectionMatrix,
  vec4,vec2,vec3,float,mix,smoothstep} from 'three/tsl';
import {surfaceLayer,live,finishSampler} from './surface-nodes.js';

// A minimum projected diameter and progressive index ranges follow the
// approach in Strada's bridges.js (Leonxlnx, MIT, 49c6e86). The actual
// survey, steelwork, finishes and mesh are specific to Saw Creek.
export function dressCreekBridge(material,world){
  const gauge=uv().x,stone=uv().y;
  // Avoid a strobing one-pixel rope. Only main ropes and hangers carry a
  // radius. Rivets, general steelwork and masonry have gauge zero.
  const depth=modelViewMatrix.mul(vec4(positionGeometry,1)).z.negate().max(0);
  const spread=depth.mul(.00208).div(cameraProjectionMatrix.element(1).y.abs().max(.01))
    .sub(gauge).clamp(0,.163).mul(smoothstep(.01,.04,gauge));
  material.positionNode=positionGeometry.add(normalLocal.mul(spread));

  // Local metres keep stains stable at county coordinates. Reuse the county
  // concrete scan for pitting on stone and lighter speckle on the paint.
  const p=positionGeometry,n=abs(normalLocal);
  const plane=n.y.greaterThan(.65).select(p.xz,n.x.greaterThan(.6).select(p.zy,p.xy));
  const grit=finishSampler(plane.div(2.1))(world.architecture.surfaces.concrete.color).g;
  const streak=finishSampler(vec2(p.x.add(p.z.mul(.619)),p.y).mul(vec2(.89,.134)))(world.architecture.surfaces.metal.color).r;
  const wet=live(world.surfaceUniforms.surfaceWetness);
  surfaceLayer(material,'creek-weather',24,s=>{
    const speckle=grit.sub(.24).mul(mix(.44,1.38,stone)).add(.996).clamp(.62,1.5);
    const rust=smoothstep(.32,.68,streak.add(grit.mul(.48))).mul(float(1).sub(stone)).mul(.49);
    const stains=smoothstep(.1,.44,streak).mul(stone).mul(.41);
    const shade=s.color.mul(speckle).mul(float(1).sub(stains)).mul(float(1).sub(wet.mul(.11)));
    return {color:mix(shade,shade.mul(vec3(1.56,.66,.39)),rust),
      roughness:mix(.57,.89,stone).sub(wet.mul(.14)).add(grit.mul(.074)),
      metalness:float(1).sub(stone).mul(.24)};
  });
}
