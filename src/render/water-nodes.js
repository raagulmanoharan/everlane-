import {sourceNormal as materialNormal,sourceColor as materialColor} from './material-inputs.js';
import {Fn,vec2,vec3,vec4,float,sin,cos,exp,dot,max,normalize,mix,smoothstep,texture,attribute,positionWorld,modelWorldMatrix,cameraViewMatrix,atan,asin,fwidth} from 'three/tsl';
import {live,sampleLive,footprint} from './surface-nodes.js';
import {scenicSkyRadiance} from './sky-nodes.js';

export function applyWaterSpectrum(material,uniforms,waves){
  const time=live(uniforms.waterClock),wind=live(uniforms.waterWind),rain=live(uniforms.waterRain),p=positionWorld.xz;
  // Small pools without bathymetry use a real geometry-aware fallback node,
  // rather than relying on WebGL's defaultAttributeValues state.
  // Attribute selection must happen during build because one shared material
  // can be used by both surveyed shore meshes and small authored basins.
  material.userData.waterDepthFallback=8;
  const bathymetry=Fn((_inputs,builder)=>{
    return builder.geometry.hasAttribute('waterDepth')?waterDepthAttribute:float(8);
  })();
  // World-space wave groups travel at different speeds. Advect short crests
  // across the longer ones and rotate their slopes back into world space.
  const band=(q)=>texture(uniforms.waterRipple.value,q).mul(2).sub(1);
  const turn=(q,c,s)=>vec2(q.x.mul(c).sub(q.y.mul(s)),q.y.mul(c).add(q.x.mul(s)));
  const swell=band(p.mul(.0079).sub(time.mul(vec2(.013,.004))));
  const chop=band(turn(p,.91,.415).mul(.044).sub(time.mul(vec2(.028,.013))).add(swell.ab.mul(.067)));
  const ripple=band(turn(p,.84,-.543).mul(.19).sub(time.mul(vec2(.057,.017))).add(chop.ab.mul(.054)));
  const gust=swell.a.mul(.71).add(chop.a.mul(.29));
  const depth=max(bathymetry,0).mul(gust.mul(.7).add(1));
  const shallow=exp(depth.mul(-.56));
  const exposure=smoothstep(.1,3.5,depth).mul(.48).add(.52);
  const energy=wind.mul(.74).add(.69).mul(gust.mul(.72).add(1)).mul(exposure);

  // Dark troughs, grey-green light through a thinner water column, and a
  // small amount of aeration on the strongest windward crests. Keep these
  // in reflected light so they follow the same cycle as land and sky.
  const crest=swell.b.mul(.47).add(chop.b.mul(.77)).add(ripple.b.mul(.32));
  const body=mix(materialColor.rgb.mul(vec3(.49,.68,.78)),vec3(.043,.071,.059),shallow);
  const scatter=crest.mul(.53).add(gust.mul(.36)).add(1);
  const unresolved=smoothstep(.04,1.3,footprint(p));
  const whitecaps=smoothstep(.39,.81,crest).mul(smoothstep(.27,.87,wind));
  const margin=float(1).sub(smoothstep(.16,1.65,depth));
  // The 10-ring depth mesh misses the narrow island shelf. Recover the
  // local survey frame from the beacon offsets and the rigid site rotation.
  // As in islandShelf(), the centre is three metres along local -Z from the
  // optic. Follow the irregular ledge and outer revetment around it.
  const shoal=Fn((_inputs,builder)=>{
    if(!builder.geometry.hasAttribute('waterLandmark'))return margin;
    const x=dot(landmark.xy,modelWorldMatrix.element(0).xz).negate();
    const z=float(3).sub(dot(landmark.xy,modelWorldMatrix.element(2).xz));
    const radius=vec2(x.div(25),z.div(24)).length();
    const rock=sin(x.add(14).mul(.31).add(z.add(76).mul(.13))).mul(.065)
      .add(cos(z.add(76).mul(.54).sub(x.add(14).mul(.21))).mul(.05)).add(.13);
    const edge=radius.sub(rock.mul(smoothstep(.72,1,radius)));
    const shelf=smoothstep(.77,.94,edge).mul(float(1).sub(smoothstep(.95,1.16,edge)));
    const keeper=float(1).sub(smoothstep(7,9,landmark.w));
    return mix(margin,shelf,keeper.mul(float(1).sub(smoothstep(1.2,1.6,radius))));
  })();
  // The broad wave group selects which rocks are breaking. Only the
  // narrow, advancing face whitens. Leave a lower-contrast trail behind
  // it, fading fine breakup as the crest falls below the pixel footprint.
  const group=smoothstep(-.20,.32,swell.b.mul(.70).add(gust).add(wind.mul(.18)));
  const face=chop.b.add(swell.b.mul(.37)).add(ripple.a.mul(.29));
  const lip=smoothstep(.02,.28,face).mul(float(1).sub(smoothstep(.29,.60,face)));
  const lace=smoothstep(-.11,.36,chop.a.add(ripple.b.mul(.59)));
  const broken=lip.mul(lace.mul(.68).add(.32)).add(lace.mul(.13));
  const wash=shoal.mul(group).mul(mix(broken,.16,unresolved)).mul(wind.mul(.41).add(.34));
  const foam=wash.add(whitecaps.mul(.14)).clamp();
  const shingle=mix(vec3(.044,.051,.042),vec3(.139,.133,.094),smoothstep(-.24,.29,gust.add(ripple.b)));
  const colour=mix(body.mul(scatter),shingle,shallow.mul(.57));
  material.colorNode=vec4(mix(colour,vec3(.42,.48,.46),foam),materialColor.a);
  // Transfer unresolved slope energy to the specular lobe as the mip
  // filter removes ripples. This keeps glints broad and stable in motion.
  material.roughnessNode=wind.mul(.063).add(rain.mul(.044)).add(shallow.mul(.035))
    .add(gust.mul(.092)).add(unresolved.mul(.064)).add(foam.mul(.45)).add(.19).clamp(.18,.57);
  material.normalNode=Fn(()=>{
    const drift=sin(dot(p,vec2(.011,.007)).add(time.mul(.019))).mul(1.7).add(sin(dot(p,vec2(-.004,.013)).sub(time.mul(.011))).mul(.8));
    const gradient=vec2(0).toVar();
    for(const w of waves){
      const k=vec2(w.kx,w.kz),phase=dot(p,k).add(time.mul(w.speed)).add(drift);
      const resolved=float(1).sub(smoothstep(.65,2.8,fwidth(phase)));
      gradient.addAssign(k.mul(cos(phase)).mul(w.amplitude).mul(resolved));
    }
    gradient.mulAssign(.34);
    gradient.addAssign(swell.rg.mul(.16));
    gradient.addAssign(turn(chop.rg,.91,-.415).mul(.235));
    gradient.addAssign(turn(ripple.rg,.84,.543).mul(rain.mul(.067).add(.155)));
    gradient.mulAssign(energy.mul(shoal.mul(.24).add(1)).mul(float(1).sub(foam.mul(.5))));
    const viewGradient=cameraViewMatrix.mul(vec4(gradient.x,0,gradient.y,0)).xyz;
    return normalize(materialNormal.sub(viewGradient));
  })();
}

const waterDepthAttribute=attribute('waterDepth','float');

// Intersect the wave-reflected direction with the dominant vertical
// silhouette. Glints share the same broken horizon as the sun and clouds.
// No render-to-texture, extra camera, screen dependence or CPU raycasts.
const landmark=attribute('waterLandmark','vec4');
function shoreRadiance(sky,d){
  const v=landmark.xy,ray=d.xz;
  const depth=dot(ray,v).div(max(dot(ray,ray),.001));
  const miss=v.sub(ray.mul(depth)),r=landmark.w;
  const height=d.y.mul(depth);
  const span=dot(miss,miss).div(r.mul(r));
  const facing=smoothstep(0,4,depth).mul(smoothstep(-3,.4,height));
  const cover=float(1).sub(smoothstep(.4,1.7,span)).mul(facing);
  const silhouette=cover.mul(float(1).sub(smoothstep(-2,4,height.sub(landmark.z))));
  const optic=float(1).sub(smoothstep(7,8,r)).mul(cover)
    .mul(exp(height.sub(landmark.z).mul(height.sub(landmark.z)).mul(-.12))).mul(exp(span.mul(-1.4)));
  return mix(sky,vec3(.027,.033,.039),silhouette.mul(.92))
    .add(vec3(2.6,1.85,1.16).mul(optic));
}

export function applyWaterSky(material,u){
  // EnvironmentNode supplies the reflection direction for the specular lobe
  // and the surface normal for diffuse irradiance. GGX/Fresnel remains native.
  material.envNode=Fn((_inputs,builder)=>{
    const d=normalize(builder.context.getUV()),s=normalize(live(u.waterSkySun,'vec3'));
    const coords=vec2(atan(d.x,d.z.negate()).div(Math.PI*2).add(.5),asin(d.y.clamp(0,1)).div(Math.PI/2));
    const field=mix(sampleLive(u.waterSkyPrevious,coords),sampleLive(u.waterSkyCurrent,coords),live(u.waterSkyBlend));
    const sky=scenicSkyRadiance(d,s,live(u.waterSkyFogColor,'color'),field,live(u.waterSkyWeather),live(u.waterSkyMist),live(u.waterSkyLightning),live(u.waterSkyLightningDirection,'vec3'),u.panorama?texture(u.panorama,coords.add(vec2(.018,0))).level(2).rgb:field.rgb,u.panorama?1:0);
    // A wave looking below the horizon sees another face of water. Restore
    // sky fill attenuated by the land HDR probe gain, rolling off its solar
    // core because the directional light already supplies the direct glint.
    const visible=smoothstep(-.08,.095,d.y);
    const luminance=dot(sky,vec3(.2126,.7152,.0722));
    const radiance=sky.mul(visible.mul(2.18).add(.34)).div(luminance.mul(.47).add(1));
    return builder.geometry.hasAttribute('waterLandmark')?shoreRadiance(radiance,d):radiance;
  })();
  material.needsUpdate=true;
}
