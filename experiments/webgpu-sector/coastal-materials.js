import * as T from 'three/webgpu';
import {texture,positionWorld as p,normalWorld as n,normalView,positionView,vec2,vec3,vec4,float,mix,smoothstep,sin,mx_noise_float,triplanarTexture,cameraViewMatrix,normalMap} from 'three/tsl';

// Metre-scale projections survive merged architecture and irregular rock UVs.
export function projected(map,scale=.4){return triplanarTexture(texture(map),null,null,float(scale),p,n);}
function brokenProjection(map,scale){
 const alternate=triplanarTexture(texture(map),null,null,float(scale*.731),p.add(vec3(73,29,113)),n);
 const blend=smoothstep(.22,.78,mx_noise_float(p.mul(.037)).mul(.5).add(.5));
 return mix(projected(map,scale),alternate,blend);
}
export function projectedNormal(map,scale=.4,strength=.7){
 const unpack=uv=>{const q=texture(map,uv).xyz.mul(2).sub(1);return vec3(q.xy.mul(strength),q.z);};
 const x=unpack(p.yz.mul(scale)),y=unpack(p.zx.mul(scale)),z=unpack(p.xy.mul(scale));
 let w=n.abs().pow(4);w=w.div(w.x.add(w.y).add(w.z).max(.001));
 const nx=vec3(x.z.mul(n.x),x.x.add(n.y),x.y.add(n.z));
 const ny=vec3(y.y.add(n.x),y.z.mul(n.y),y.x.add(n.z));
 const nz=vec3(z.x.add(n.x),z.y.add(n.y),z.z.mul(n.z));
 return cameraViewMatrix.mul(vec4(nx.mul(w.x).add(ny.mul(w.y)).add(nz.mul(w.z)).normalize(),0)).xyz.normalize();
}
export function createCoastalMaterials(t,waterLevel){
 const broad=mx_noise_float(p.mul(.067)).mul(.5).add(.5),micro=mx_noise_float(p.mul(3.1)).mul(.5).add(.5);
 const damp=smoothstep(waterLevel+.2,waterLevel+3.3,p.y.add(broad.mul(.8))).oneMinus();
 const moss=smoothstep(.32,.75,n.y).mul(smoothstep(.44,.65,broad)).mul(smoothstep(waterLevel+.2,waterLevel+2.8,p.y));
 const rock=new T.MeshPhysicalNodeMaterial({roughness:.8,clearcoat:.25,clearcoatRoughness:.26});
 rock.colorNode=mix(projected(t.rock,.44).rgb.mul(vec3(.45,.51,.53)),vec3(.035,.047,.022),moss.mul(.56)).mul(mix(.48,1,damp.oneMinus()));
 rock.normalNode=projectedNormal(t.rockN,.44,.95);rock.roughnessNode=projected(t.rockR,.44).r.mul(mix(.37,.94,damp.oneMinus())).clamp(.22,.95);
 const terrain=new T.MeshPhysicalNodeMaterial({roughness:.9,clearcoat:.06,clearcoatRoughness:.34});
 const steep=smoothstep(.23,.68,n.y.oneMinus()),altitude=smoothstep(24,75,p.y),rockMask=steep.max(altitude.mul(smoothstep(.36,.64,broad)));
 const earth=brokenProjection(t.soil,.38).rgb.mul(vec3(.28,.30,.22)),distanceFade=smoothstep(70,280,positionView.z.negate()),large=mx_noise_float(p.mul(.009)).mul(.5).add(.5);
 terrain.colorNode=mix(earth,brokenProjection(t.rock,.18).rgb.mul(.38),rockMask).mul(mix(.65,1.12,broad)).mul(mix(.66,1.12,large)).mul(mix(.55,1,damp.oneMinus()));
 const distantAlbedo=mix(vec3(.026,.037,.024),vec3(.067,.071,.064),rockMask).mul(mix(.60,1.25,large)).mul(mix(.84,1.13,broad));
 terrain.colorNode=mix(terrain.colorNode,distantAlbedo,distanceFade.mul(.88));
 terrain.normalNode=mix(mix(projectedNormal(t.soilN,.38,.8),projectedNormal(t.rockN,.18,.65),rockMask).normalize(),normalView,distanceFade).normalize();
 terrain.roughnessNode=mix(.9,projected(t.rockR,.18).r.mul(.22).add(.72),rockMask).mul(mix(.58,1,damp.oneMinus())).clamp(.27,.96);
 const cache=new Map();
 function convert(old){
  if(old.isNodeMaterial)return old;if(cache.has(old))return cache.get(old);
  const m=new T.MeshPhysicalNodeMaterial();
  for(const k of ['map','normalMap','normalScale','roughnessMap','bumpMap','bumpScale','alphaMap','alphaTest','side','transparent','opacity','depthWrite','vertexColors','metalness','roughness','emissiveMap','emissiveIntensity'])if(old[k]!==undefined)m[k]=old[k];
  m.color.copy(old.color);m.emissive.copy(old.emissive);
  const print=old.userData.surveyPrint||old.map?.isCanvasTexture;
  if(!print&&!old.transparent&&old.emissive.getHex()===0&&(old.map||old.roughness>.6)){
   const metallic=(old.metalness||0)>.35;
   const stains=mx_noise_float(vec3(p.x.mul(1.3),p.y.mul(.045),p.z.mul(1.3))).mul(.5).add(.5);
   const runoff=smoothstep(.58,.79,stains).mul(n.y.abs().oneMinus());
   const low=smoothstep(.2,2.4,p.y.add(broad)).oneMinus();
   const albedo=projected(t.concrete,metallic?.9:.50).rgb;
   if(metallic){
    const rust=smoothstep(.57,.74,stains).mul(.46);
    m.colorNode=mix(albedo.mul(old.color).mul(.75),vec3(.10,.047,.021),rust).mul(mix(.6,1,broad));
    m.normalNode=projectedNormal(t.concreteN,.9,.18);
    m.roughnessNode=mix(.37,.78,rust);m.clearcoat=.14;m.clearcoatRoughness=.3;
   }else{
    m.colorNode=albedo.mul(old.color).mul(mix(.78,1.04,broad)).mul(mix(1,.82,runoff)).mul(mix(vec3(1),vec3(.40,.45,.35),low.mul(.55).max(damp)));
    m.normalNode=projectedNormal(t.concreteN,.50,.92);
    m.roughnessNode=projected(t.concreteR,.50).r.mul(mix(.54,.95,broad)).clamp(.28,.97);
    m.clearcoatNode=smoothstep(.55,.73,broad).mul(n.y.max(0)).mul(.52);m.clearcoatRoughness=.22;
   }
  }
  cache.set(old,m);return m;
 }
 return{terrain,rock,convert,cache};
}
