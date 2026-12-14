import {MeshStandardNodeMaterial} from './render/materials.js';
import {SpotLight,SpotLightNode} from 'three/webgpu';
import {smoothstep,mix,texture,materialReference,uv} from 'three/tsl';
import * as THREE from 'three';

// Keep the visible fog beam concentrated. Real sealed-beam optics also send a
// small amount of light into a broad near-road skirt; a single cone has none.
export const HEADLAMP_PROFILE=Object.freeze({range:155,coneAngle:.60,penumbra:.94,spillAngle:1.22,spillWeight:.045,peakIntensity:1750,lensIntensity:24,aimDrop:.025,extraShadowMaps:0});
// Physical inverse-square falloff is now native, with a dedicated light node.
const coreCos=Math.cos(HEADLAMP_PROFILE.coneAngle),corePenumbraCos=Math.cos(HEADLAMP_PROFILE.coneAngle*(1-HEADLAMP_PROFILE.penumbra)),spillCos=Math.cos(HEADLAMP_PROFILE.spillAngle);
export function headlampAngularResponse(angleCos){
  const core=THREE.MathUtils.smoothstep(angleCos,coreCos,corePenumbraCos),skirt=THREE.MathUtils.smoothstep(angleCos,spillCos,corePenumbraCos);
  return core*(1-HEADLAMP_PROFILE.spillWeight)+skirt*HEADLAMP_PROFILE.spillWeight;
}
class FittedLowBeamNode extends SpotLightNode {
 static get type(){return 'FittedLowBeamNode';}
 getSpotAttenuation(builder,angleCosine){
  return mix(smoothstep(coreCos,corePenumbraCos,angleCosine),smoothstep(spillCos,corePenumbraCos,angleCosine),HEADLAMP_PROFILE.spillWeight);
 }
}
class FittedLowBeam extends SpotLight {}
export function installHeadlampPhotometry(){FittedLowBeam.registerNode(FittedLowBeamNode);}
// The outer sealed-beam lenses of the uploaded sedan. Faces are measured in
// its baked model geometry; cropping retains the original lens UV artwork.
const fittings=[{id:'left',side:-1,faces:[3771,3774,3775,3776]},{id:'right',side:1,faces:[3305,3306,3307,3308]}];

function clippedLens(geometry,fit){
  const position=geometry.attributes.position,normal=geometry.attributes.normal,uv=geometry.attributes.uv,index=geometry.index;
  const triangles=[],vertices=[];
  const interpolate=(a,b,t)=>({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),uv:a.uv.clone().lerp(b.uv,t)});
  for(const face of fit.faces){
    let polygon=[0,1,2].map(i=>{const k=index.getX(face*3+i);return {p:new THREE.Vector3().fromBufferAttribute(position,k),n:new THREE.Vector3().fromBufferAttribute(normal,k),uv:new THREE.Vector2().fromBufferAttribute(uv,k)};});
    triangles.push(polygon);
    for(const [axis,limit,sign] of [['x',fit.side<0?-.795:.655,1],['x',fit.side<0?-.655:.795,-1],['y',.628,1],['y',.780,-1]]){
      const next=[];
      for(let i=0;i<polygon.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length],da=(a.p[axis]-limit)*sign,db=(b.p[axis]-limit)*sign;
        if(da>=0)next.push(a);
        if((da>=0)!==(db>=0))next.push(interpolate(a,b,da/(da-db)));
      }
      polygon=next;
    }
    for(let i=1;i<polygon.length-1;i++){
      const a=polygon[0],b=polygon[i],c=polygon[i+1];
      const outward=new THREE.Vector3().subVectors(b.p,a.p).cross(new THREE.Vector3().subVectors(c.p,a.p));
      vertices.push(...(outward.z<0?[a,b,c]:[a,c,b]));
    }
  }
  if(!vertices.length)throw Error('Headlamp lens no longer matches the uploaded car');
  const bounds=new THREE.Box3().setFromPoints(vertices.map(v=>v.p)),center=bounds.getCenter(new THREE.Vector3());
  const flat=p=>new THREE.Vector3(p.x,p.y,0),bary=new THREE.Vector3(),surface=new THREE.Vector3(),outward=new THREE.Vector3();let found=false;
  for(const [a,b,c] of triangles){
    THREE.Triangle.getBarycoord(flat(center),flat(a.p),flat(b.p),flat(c.p),bary);
    if(bary.x<-.00001||bary.y<-.00001||bary.z<-.00001)continue;
    surface.copy(a.p).multiplyScalar(bary.x).addScaledVector(b.p,bary.y).addScaledVector(c.p,bary.z);
    outward.subVectors(b.p,a.p).cross(new THREE.Vector3().subVectors(c.p,a.p)).normalize();if(outward.z>0)outward.negate();found=true;break;
  }
  if(!found)throw Error('Headlamp optical center is outside the lens');
  return {vertices,surface,outward,bounds};
}

export function createHeadlamps(cabin,bodyGeometry,bodyTexture){
  installHeadlampPhotometry();
  const lenses=fittings.map(fit=>({...fit,...clippedLens(bodyGeometry,fit)}));
  const points=[],normals=[],uvs=[];
  for(const lens of lenses)for(const v of lens.vertices){points.push(...v.p.clone().addScaledVector(lens.outward,.004).toArray());normals.push(...v.n.toArray());uvs.push(...v.uv.toArray());}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.computeBoundingSphere();
  const material=new MeshStandardNodeMaterial({name:'Original halogen lens glass',map:bodyTexture,color:0x555555,emissive:0xffe2b5,emissiveMap:bodyTexture,emissiveIntensity:0,roughness:.28,metalness:.05,depthWrite:true});
  // The car atlas records unlit, dirty glass; multiplying emission directly by
  // those dark texels extinguished the bulb even while its SpotLight was on.
  // Retain the glass detail but give the lit diffuser an HDR transmission floor,
  // so the existing bloom sees a real luminous source at each beam origin.
  material.emissiveNode=materialReference('emissive','color').mul(materialReference('emissiveIntensity','float')).mul(texture(bodyTexture,uv()).rgb.mul(.6).add(.4));
  const glass=new THREE.Mesh(geometry,material);glass.name='Fitted headlamp lenses';cabin.add(glass);
  const direction=new THREE.Vector3(0,-HEADLAMP_PROFILE.aimDrop,-1).normalize();
  const lights=lenses.map(lens=>{
    // angle/penumbra describe the strong core for the shared volume-light
    // collector. Surface shading adds the weak skirt through its native light node.
    const light=new FittedLowBeam(0xffe2b5,0,HEADLAMP_PROFILE.range,HEADLAMP_PROFILE.coneAngle,HEADLAMP_PROFILE.penumbra,2);
    light.userData.photometry='fitted-low-beam-with-near-road-skirt';
    light.name=`Fitted ${lens.id} low beam`;light.position.copy(lens.surface).addScaledVector(lens.outward,.008);
    light.target.position.copy(light.position).addScaledVector(direction,70);cabin.add(light,light.target);return light;
  });
  const beams=lights.map(()=>({origin:new THREE.Vector3(),direction:new THREE.Vector3()})),target=new THREE.Vector3();let level=0,broken=0;
  function setBroken(mask){broken=mask;setLevel(level);}
  function updateWorld(){cabin.updateMatrixWorld(true);for(let i=0;i<2;i++){lights[i].getWorldPosition(beams[i].origin);lights[i].target.getWorldPosition(target);beams[i].direction.subVectors(target,beams[i].origin).normalize();beams[i].broken=!!(broken&(1<<i));if(beams[i].broken)beams[i].direction.set(0,0,0);}}
  function setLevel(value){level=THREE.MathUtils.clamp(Number.isFinite(value)?value:0,0,1);for(let i=0;i<lights.length;i++)lights[i].intensity=broken&(1<<i)?0:HEADLAMP_PROFILE.peakIntensity*level;material.emissiveIntensity=HEADLAMP_PROFILE.lensIntensity*level;}
  updateWorld();
  return {lights,beams,setLevel,setBroken,updateWorld,get level(){return level;},get state(){return {level,broken,profile:HEADLAMP_PROFILE,photometry:'core plus 4.5 percent smooth near-road skirt',physicalDistanceDecay:2,lightNode:'FittedLowBeamNode',lensDrawCalls:1,origins:beams.map(b=>b.origin.toArray()),directions:beams.map(b=>b.direction.toArray()),lensCenters:lenses.map(l=>l.surface.toArray()),emissiveIntensity:material.emissiveIntensity,shadowMaps:0};},dispose(){for(const light of lights)cabin.remove(light,light.target);cabin.remove(glass);geometry.dispose();material.dispose();}};
}
