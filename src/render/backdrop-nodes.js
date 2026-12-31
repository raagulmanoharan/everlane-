import {vec2, vec3, mat3, float, positionWorld, normalWorldGeometry, cameraViewMatrix, attribute, normalize, abs, max, mix, smoothstep} from 'three/tsl';
import {surfaceLayer,live,reliefNormal} from './surface-nodes.js';
import {surfaceNoise as noise,weatheredRock,terrainSample} from './terrain-sampling.js';
export function configureBackdrop(m,{cutout,rock:map,grass:grassMap,snow,weathering}){
 const q=positionWorld,p=q.xz,n=abs(normalize(normalWorldGeometry)),slope=float(1).sub(n.y),cut=live(cutout,'vec4');
 m.maskNode=p.x.lessThanEqual(cut.x).or(p.y.lessThanEqual(cut.y)).or(p.x.greaterThanEqual(cut.z)).or(p.y.greaterThanEqual(cut.w));
 const warp=vec2(noise(p.mul(.0017)),noise(p.mul(.0023).add(17))).sub(.5);
 const macro=noise(p.mul(.0013).add(q.y.mul(.0007))),mineral=noise(p.mul(.0061).add(warp.mul(1.3))),mapped=weatheredRock(weathering,q,normalWorldGeometry,map),strata=noise(vec2(q.x.mul(.004).add(q.z.mul(.002)),q.y.mul(.016)).add(warp.mul(2)));
 const rock=mapped.color.mul(mix(vec3(1.02,1.09,1.14),vec3(1.26,1.19,1.07),macro.mul(.65))).mul(smoothstep(.33,.69,mapped.height).mul(.30).add(.85)).mul(strata.mul(.08).add(mineral.mul(.05)).add(.93));
 const concavity=attribute('mountainConcavity','float'),cavity=concavity.clamp(),grass=terrainSample(grassMap,p.mul(.035)).mul(vec3(.36,.43,.31)),exposed=max(smoothstep(.06,.25,slope),smoothstep(350,1050,q.y));
 const canopyWarp=vec2(noise(p.mul(.009)),noise(p.mul(.011).add(39))).mul(9),crown=noise(p.add(canopyWarp).mul(.095)),canopy=crown.mul(.12).add(.66).mul(noise(p.mul(.018)).mul(.28).add(.72));
 const treeline=float(1).sub(smoothstep(noise(p.mul(.001)).mul(350).add(1050),1700,q.y)),grove=smoothstep(.32,.68,noise(p.mul(.0041).add(warp.mul(2)))),sheltered=float(1).sub(smoothstep(.035,.25,concavity.negate())),cover=treeline.mul(float(1).sub(smoothstep(.12,.32,slope))).mul(smoothstep(500,750,abs(p.x))).mul(sheltered).mul(grove.mul(.68).add(.12));
 let land=mix(grass,rock,exposed);land=mix(land,vec3(.052,.085,.059).mul(canopy),cover.mul(.75));
 const scree=cavity.mul(float(1).sub(smoothstep(.15,.48,slope))).mul(float(1).sub(treeline));land=mix(land,rock.mul(vec3(.80,.79,.75)),scree.mul(.45)).mul(float(1).sub(cavity.mul(.24)));
 // Let the folds of the mesh determine which faces catch the sky.
 // Use the baked drainage mask to keep the lee of the ridge in shade.
 const aspect=normalize(normalWorldGeometry).xz.dot(vec2(-.76,.61));
 const exposure=smoothstep(-.65,.65,aspect.add(n.y.mul(.14)).sub(cavity.mul(.21)));
 const daylight=mix(vec3(.69,.75,.76),vec3(1.19,1.15,1.08),exposure);
 const bounce=mix(vec3(.018,.028,.021),vec3(.123,.111,.085),exposure);
 land=land.mul(daylight).add(bounce.mul(float(1).sub(cover.mul(.76))));
 const snowline=noise(p.mul(.0006)).mul(600).add(3000).sub(live(snow).mul(1600)),retention=smoothstep(.35,.85,n.y.add(cavity.mul(.22)).add(mineral.sub(.5).mul(.16))),ice=smoothstep(snowline,snowline.add(450),q.y).mul(retention),relief=exposed.mul(float(1).sub(cover)).mul(float(1).sub(ice));
 surfaceLayer(m,'mountain-rock',22,s=>({color:s.color.mul(mix(land,vec3(.57,.63,.67),ice.mul(.92))),normal:reliefNormal(normalize(mix(s.normal,mat3(cameraViewMatrix).mul(mapped.normal),relief.mul(.33))),mapped.height.mul(.48).mul(relief)),roughness:mix(1,mapped.roughness,relief)}));
}
