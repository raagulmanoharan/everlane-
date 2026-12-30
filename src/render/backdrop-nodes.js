import {vec2, vec3, mat3, float, positionWorld, normalWorldGeometry, cameraViewMatrix, attribute, normalize, abs, max, mix, smoothstep} from 'three/tsl';
import {surfaceLayer,live,reliefNormal} from './surface-nodes.js';
import {surfaceNoise as noise,weatheredRock,terrainSample} from './terrain-sampling.js';
export function configureBackdrop(m,{cutout,rock:map,grass:grassMap,snow,weathering}){
 const q=positionWorld,p=q.xz,n=abs(normalize(normalWorldGeometry)),slope=float(1).sub(n.y),cut=live(cutout,'vec4');
 m.maskNode=p.x.lessThanEqual(cut.x).or(p.y.lessThanEqual(cut.y)).or(p.x.greaterThanEqual(cut.z)).or(p.y.greaterThanEqual(cut.w));
 const warp=vec2(noise(p.mul(.0017)),noise(p.mul(.0023).add(17))).sub(.5);
 const macro=noise(p.mul(.0013).add(q.y.mul(.0007))),mineral=noise(p.mul(.0061).add(warp.mul(1.3))),mapped=weatheredRock(weathering,q,normalWorldGeometry,map),strata=noise(vec2(q.x.mul(.004).add(q.z.mul(.002)),q.y.mul(.016)).add(warp.mul(2)));
 const rock=mapped.color.mul(mix(vec3(1.02,1.09,1.14),vec3(1.26,1.19,1.07),macro.mul(.65))).mul(smoothstep(.33,.69,mapped.height).mul(1.54).add(.29)).mul(strata.mul(.22).add(mineral.mul(.16)).add(.72));
 const concavity=attribute('mountainConcavity','float'),cavity=concavity.clamp(),grass=terrainSample(grassMap,p.mul(.035)).mul(vec3(.36,.43,.31)),exposed=max(smoothstep(.06,.25,slope),smoothstep(350,1050,q.y));
 const canopyWarp=vec2(noise(p.mul(.009)),noise(p.mul(.011).add(39))).mul(9),crown=noise(p.add(canopyWarp).mul(.095)),canopy=crown.mul(.30).add(.57).mul(noise(p.mul(.018)).mul(.28).add(.72));
 const treeline=float(1).sub(smoothstep(noise(p.mul(.001)).mul(350).add(1050),1700,q.y)),grove=smoothstep(.32,.68,noise(p.mul(.0041).add(warp.mul(2)))),sheltered=float(1).sub(smoothstep(.035,.25,concavity.negate())),cover=treeline.mul(float(1).sub(smoothstep(.12,.32,slope))).mul(smoothstep(500,750,abs(p.x))).mul(sheltered).mul(grove.mul(.68).add(.12));
 let land=mix(grass,rock,exposed);land=mix(land,vec3(.052,.085,.059).mul(canopy),cover.mul(.75));
 const scree=cavity.mul(float(1).sub(smoothstep(.15,.48,slope))).mul(float(1).sub(treeline));land=mix(land,rock.mul(vec3(.80,.79,.75)),scree.mul(.45)).mul(float(1).sub(cavity.mul(.24)));
 // Keep broad differences between lit rock ribs and wooded gullies
 // after fine rock textures have filtered down to a single mip.
 const aspect=normalize(normalWorldGeometry).xz.dot(vec2(-.76,.61));
 const ribs=smoothstep(.28,.72,strata.mul(.34).add(mineral.mul(.41)).add(macro.mul(.25)).add(aspect.mul(.28)));
 const shoulder=mix(vec3(.54,.65,.59),vec3(1.68,1.48,1.25),ribs);
 const gullies=smoothstep(.26,.73,mineral.mul(.45).add(crown.mul(.25)).add(strata.mul(.30)).sub(cavity.mul(.34)));
 land=land.mul(shoulder).mul(float(1).sub(cavity.mul(.27)));
 // Distant facets lose their micro normals in the mip tail. Keep the
 // sunward flanks and the shaded sides of the same drainage distinguishable.
 land=land.add(mix(vec3(.022,.031,.018),vec3(.27,.242,.187),ribs.mul(gullies)).mul(float(1).sub(cover.mul(.65))));
 const snowline=noise(p.mul(.0006)).mul(600).add(3000).sub(live(snow).mul(1600)),retention=smoothstep(.35,.85,n.y.add(cavity.mul(.22)).add(mineral.sub(.5).mul(.16))),ice=smoothstep(snowline,snowline.add(450),q.y).mul(retention),relief=exposed.mul(float(1).sub(cover)).mul(float(1).sub(ice));
 surfaceLayer(m,'mountain-rock',22,s=>({color:s.color.mul(mix(land,vec3(.57,.63,.67),ice.mul(.92))),normal:reliefNormal(normalize(mix(s.normal,mat3(cameraViewMatrix).mul(mapped.normal),relief.mul(.85))),mapped.height.mul(1.6).mul(relief)),roughness:mix(1,mapped.roughness,relief)}));
}
