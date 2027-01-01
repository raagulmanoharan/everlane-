import {LightingModel} from 'three/webgpu';
import {Fn,vec3,float,dot,max,mix,normalize,normalWorld,normalView,positionViewDirection,
 diffuseColor,roughness,materialEnvRotation,materialEnvIntensity} from 'three/tsl';
import fit from './sky-irradiance.json' with {type:'json'};

// Order-two irradiance of the real overcast panorama, divided by pi.
// Evaluate after normal mapping. Weather, time and probe yaw stay live.
const sky=Fn(([n])=>{
 const {x,y,z}=n;
 const basis=[float(1),x,y,z,x.mul(y),y.mul(z),x.mul(z),x.mul(x).sub(z.mul(z)),y.mul(y).mul(3).sub(1)];
 return max(vec3(0),basis.reduce((sum,b,i)=>sum.add(vec3(...fit[i]).mul(b)),vec3(0)));
},{n:'vec3',return:'vec3'});

// Nonmetal vegetation and land only. Keep the actual shadowed sun, rain,
// local lights and the dipped beam. The broad dielectric highlight uses
// the Schlick masking approximation to Smith with a GGX distribution.
export class RoughLandscapeLight extends LightingModel{
 direct({lightDirection,lightColor,reflectedLight}){
   const n=normalView,v=positionViewDirection,l=lightDirection;
   const nl=dot(n,l).clamp(),nv=dot(n,v).clamp(),h=normalize(l.add(v)),nh=dot(n,h).clamp();
   const a=roughness.mul(roughness),a2=a.mul(a);
   const d=nh.mul(nh).mul(a2.sub(1)).add(1);
   const k=roughness.add(1).pow2().mul(.125);
   const visibility=mix(k,1,nl).mul(mix(k,1,nv));
   const fresnel=float(1).sub(dot(v,h).clamp()).pow(5).mul(.96).add(.04);
   const incident=lightColor.mul(nl).mul(1/Math.PI);
   reflectedLight.directDiffuse.addAssign(incident.mul(diffuseColor.rgb));
   reflectedLight.directSpecular.addAssign(incident.mul(fresnel.mul(a2).mul(.25).div(max(.00001,d.mul(d).mul(visibility)))));
 }
 indirect(builder){
   const {irradiance,iblIrradiance,ambientOcclusion,reflectedLight}=builder.context;
   const incident=sky(materialEnvRotation.mul(normalWorld)).mul(materialEnvIntensity);
   iblIrradiance.addAssign(incident.mul(Math.PI));
   reflectedLight.indirectDiffuse.addAssign(irradiance.mul(1/Math.PI).add(incident).mul(diffuseColor.rgb).mul(ambientOcclusion));
   // Broad sky reflection on the damp substrate, with a grazing lobe.
   const edge=float(1).sub(dot(normalView,positionViewDirection).clamp()).pow(4);
   const reflectance=mix(.04,.013,roughness).add(edge.mul(float(1).sub(roughness)).mul(.16));
   reflectedLight.indirectSpecular.addAssign(incident.mul(reflectance).mul(ambientOcclusion));
 }
}
