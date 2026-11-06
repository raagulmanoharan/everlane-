import {vec2, vec3, float, positionWorld, abs, max, min, dot, mix, smoothstep, select} from 'three/tsl';
import {surfaceLayer,live,footprint,reliefNormal} from './surface-nodes.js';
import {geometryAttribute,surfaceNoise as noise,terrainSample} from './terrain-sampling.js';
import {sourceReference} from './material-inputs.js';

export function valleyTrack(material,wetness,{dirt=false,soilMap=null,edgeMap=null}={}){
 const p=positionWorld.xz,distance=geometryAttribute('trackDistance','vec2',vec2(0,1000)),edge=abs(distance.x),half=distance.y,wet=live(wetness||{value:.8}),patch=noise(p.mul(.16)),marginNoise=noise(p.mul(.43).add(vec2(19,7))),marginPatch=smoothstep(.23,.77,patch.mul(.65).add(marginNoise.mul(.35)));
 const lane=select(half.greaterThan(2.8),half.mul(.5),0),wander=noise(p.mul(.095)).sub(.5).mul(.13),limit=min(.58,max(.02,half.sub(lane).sub(.82).sub(wander).sub(.34).sub(.06))),ragged=min(limit,marginPatch.mul(limit).mul(.82).add(.04).add(noise(p.mul(1.1)).mul(.12)));
 material.maskNode=edge.lessThanEqual(half.sub(ragged));
 const rutDistance=abs(abs(edge.sub(lane)).sub(.82).sub(wander)),ruts=float(1).sub(smoothstep(.13,.34,rutDistance)).mul(noise(p.mul(.31)).mul(.44).add(.56)),center=float(1).sub(smoothstep(.22,.85,edge)).mul(smoothstep(.42,.72,noise(p.mul(.23))));
 const margin=smoothstep(half.sub(marginPatch.mul(1.25).add(.40)),half.sub(ragged),edge),soil=edgeMap||soilMap||material.map;
 surfaceLayer(material,'valley-track',22,s=>{
  const luma=dot(s.color,vec3(.2126,.7152,.0722));let color=mix(s.color,vec3(luma).mul(vec3(1.07,1.03,.96)),dirt?.25:.58).mul(float(.90).sub(ruts.mul(.27)).sub(wet.mul(.13)).add(patch.mul(.24)));
  let earth=terrainSample(soil,p.mul(.5)).mul(sourceReference('color','color'));earth=mix(earth,vec3(dot(earth,vec3(.2126,.7152,.0722))).mul(vec3(1.03,1,.94)),.30).mul(float(1).sub(wet.mul(.28))).mul(marginNoise.mul(.1).add(.9));
  color=mix(color,earth,margin.mul(marginPatch.mul(.28).add(.72)).mul(float(1).sub(ruts.mul(.72))));color=mix(color,color.mul(vec3(.73,.77,.59)),center.mul(.52));
  const fine=noise(p.mul(23)).mul(.012).mul(float(1).sub(smoothstep(.018,.10,footprint(p)))),height=fine.add(noise(p.mul(2.8)).mul(.026)).sub(ruts.mul(.026)).add(margin.mul(noise(p.mul(3.1))).mul(.013));
  return {color,roughness:float(.94).sub(wet.mul(ruts.mul(noise(p.mul(.37)).mul(.22).add(.32)).add(margin.mul(.16)))).clamp(.36,.97),normal:reliefNormal(s.normal,height)};
 });
}
