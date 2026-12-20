import {float,vec2,vec3,positionGeometry,positionWorld,normalWorldGeometry,cameraViewMatrix,mix,normalize,smoothstep,dot} from 'three/tsl';
import {rockProjector,wetStoneRoughness} from './terrain-sampling.js';
import {live,surfaceLayer,reliefNormal,noise2} from './surface-nodes.js';

// One surface for the instanced outcrops. Project at real scale so a large
// boulder exposes more stone instead of magnifying its UVs and moss fibres.
export function configureBankStone(material,world){
  const {surfaceWetness,surfaceSnow}=world.surfaceUniforms;
  const wet=live(surfaceWetness),snow=live(surfaceSnow);
  return surfaceLayer(material,'bank-stone',10,s=>{
    const n=normalize(normalWorldGeometry),p=positionWorld;
    const scan=rockProjector(world.rockWeatheringTexture,n,world.rockTexture);
    const {slope,data,color}=scan(p.mul(.27));
    const raised=smoothstep(.37,.71,data.b);
    const streak=noise2(vec2(p.x.mul(.58).add(p.z.mul(.83)),p.y.mul(.15)));
    const runoff=smoothstep(.36,.76,streak.add(float(1).sub(raised).mul(.23)));
    const shelf=smoothstep(.08,.80,n.y);
    const moss=smoothstep(.31,.75,shelf.mul(.74).add(streak.mul(.57)).sub(raised.mul(.19)));
    const luma=dot(color,vec3(.2126,.7152,.0722));
    const face=mix(vec3(luma),color,.28)
      .mul(mix(vec3(.43,.48,.52),vec3(2.2,2.12,2.02),raised))
      .mul(float(1).sub(wet.mul(runoff.mul(.33).add(.08))))
      // Bare facets bypass the moss texture and its baked root shade.
      .mul(mix(.46,1.08,smoothstep(-.18,.46,positionGeometry.y)));
    const stone=normalize(n.add(slope.sub(dot(slope,n).mul(n)).mul(1.36))).transformDirection(cameraViewMatrix);
    const normal=reliefNormal(stone,data.b.mul(.087));
    const frost=snow.mul(shelf);
    const roughness=wetStoneRoughness(data.a,wet,raised,runoff);
    return {
      color:mix(mix(face,s.color.mul(vec3(1.29,1.55,1.22)),moss),vec3(.78,.82,.82),frost),
      normal:normalize(mix(normal,s.normal,moss)),
      roughness:mix(mix(roughness,.86,moss),.96,frost)
    };
  });
}
