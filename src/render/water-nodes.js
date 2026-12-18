import {sourceNormal as materialNormal,sourceColor as materialColor} from './material-inputs.js';
import {Fn,vec2,vec3,vec4,float,sin,cos,exp,dot,max,normalize,mix,smoothstep,texture,attribute,positionWorld,cameraViewMatrix,atan,asin,fwidth} from 'three/tsl';
import {live,sampleLive} from './surface-nodes.js';
import {scenicSkyRadiance} from './sky-nodes.js';

export function applyWaterSpectrum(material,uniforms,waves){
  const time=live(uniforms.waterClock),wind=live(uniforms.waterWind),rain=live(uniforms.waterRain),p=positionWorld.xz;
  // Small pools without bathymetry use a real geometry-aware fallback node,
  // rather than relying on WebGL's defaultAttributeValues state.
  // Attribute selection must happen during build because one shared material
  // can be used by both surveyed shore meshes and small authored basins.
  material.userData.waterDepthFallback=8;
  const bathymetry=Fn(([],builder)=>{
    return builder.geometry.hasAttribute('waterDepth')?waterDepthAttribute:float(8);
  })();
  const shallow=exp(max(bathymetry,0).mul(-.85));
  // Vary the wind on a much larger scale than the capillary ripples.
  // Filter subpixel wavelets before they turn into distant stripes.
  const fetch=sin(p.x.mul(.026).add(p.y.mul(.011)).sub(time.mul(.053)))
    .mul(sin(p.y.mul(.039).sub(p.x.mul(.018)).add(time.mul(.036)))).mul(.5).add(.5);
  const footprint=fwidth(p),unresolved=smoothstep(.8,5,max(footprint.x,footprint.y));
  material.colorNode=vec4(mix(materialColor.rgb,vec3(.048,.06,.049),shallow.mul(.48)),materialColor.a);
  material.roughnessNode=wind.mul(.065).add(rain.mul(.045)).add(shallow.mul(.068))
    .add(.186).add(fetch.mul(.075)).add(unresolved.mul(.08)).clamp(.18,.46);
  material.normalNode=Fn(()=>{
    const drift=sin(dot(p,vec2(.011,.007)).add(time.mul(.019))).mul(1.7).add(sin(dot(p,vec2(-.004,.013)).sub(time.mul(.011))).mul(.8));
    const gradient=vec2(0).toVar();
    for(const w of waves){
      const k=vec2(w.kx,w.kz),phase=dot(p,k).add(time.mul(w.speed)).add(drift);
      const resolved=float(1).sub(smoothstep(.65,2.8,fwidth(phase)));
      gradient.addAssign(k.mul(cos(phase)).mul(w.amplitude).mul(resolved));
    }
    gradient.mulAssign(wind.mul(.8).add(.55).mul(fetch.mul(.21).add(.24)));
    const rotate=q=>vec2(q.x.mul(.8).add(q.y.mul(.6)),q.y.mul(.8).sub(q.x.mul(.6)));
    const a=texture(uniforms.waterRipple.value,p.mul(.039).add(vec2(time.mul(.009),time.mul(-.004)))).rg.mul(2).sub(1);
    const b=texture(uniforms.waterRipple.value,rotate(p).mul(.071).add(vec2(time.mul(-.006),time.mul(.012)))).ba.mul(2).sub(1);
    gradient.addAssign(a.add(rotate(b).mul(.72)).mul(wind.mul(.13).add(rain.mul(.035)).add(.27)));
    gradient.mulAssign(smoothstep(0,1.4,max(bathymetry,0)).mul(.55).add(.45).mul(float(1).sub(unresolved.mul(.85))));
    const viewGradient=cameraViewMatrix.mul(vec4(gradient.x,0,gradient.y,0)).xyz;
    return normalize(materialNormal.sub(viewGradient));
  })();
}

const waterDepthAttribute=attribute('waterDepth','float');

export function applyWaterSky(material,u){
  // EnvironmentNode supplies the reflection direction for the specular lobe
  // and the surface normal for diffuse irradiance. GGX/Fresnel remains native.
  material.envNode=Fn(([],builder)=>{
    const d=normalize(builder.context.getUV()),s=normalize(live(u.waterSkySun,'vec3'));
    const coords=vec2(atan(d.x,d.z.negate()).div(Math.PI*2).add(.5),asin(d.y.clamp(0,1)).div(Math.PI/2));
    const field=mix(sampleLive(u.waterSkyPrevious,coords),sampleLive(u.waterSkyCurrent,coords),live(u.waterSkyBlend));
    return scenicSkyRadiance(d,s,live(u.waterSkyFogColor,'color'),field,live(u.waterSkyWeather),live(u.waterSkyMist),live(u.waterSkyLightning),live(u.waterSkyLightningDirection,'vec3'),u.panorama?texture(u.panorama,coords.add(vec2(.018,0))).level(2).rgb:field.rgb,u.panorama?1:0);
  })();
  material.needsUpdate=true;
}
