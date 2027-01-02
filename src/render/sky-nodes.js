import {Fn, Loop, If, Break, vec3, vec4, float, uv, sin, cos, sqrt, abs, max, min, dot, normalize, mix, smoothstep, exp, pow, texture3D} from 'three/tsl';
import {live} from './surface-nodes.js';

// The same linear radiance is used by the visible sky and water reflections.
export const scenicSkyRadiance=Fn(([d,s,fogColor,field,weather,mist,lightning,lightningDirection,plate,hasPlate])=>{
  const daylight=smoothstep(-.13,.22,s.y),opacity=float(1).sub(field.r);
  const upper=fogColor.mul(mix(.88,3.5,daylight)).mul(float(1).sub(field.a.mul(.12)));
  const bodyLight=mix(.40,.38,daylight).add(field.g.div(max(opacity,.001)).mul(mix(.22,3.1,daylight))).add(field.b.div(max(opacity,.001)).mul(mix(.20,.38,daylight)));
  const cloud=fogColor.mul(bodyLight).mul(float(1).sub(weather.mul(.08)));
  const col=mix(upper,cloud,opacity).toVar();
  const lightDir=mix(normalize(vec3(s.x.negate(),.55,s.z.negate())),s,daylight),halo=pow(max(dot(d,lightDir),0),12);
  col.addAssign(fogColor.mul(halo).mul(field.r.mul(.10).add(field.g.mul(.06))));
  // The low gap in the cloud deck admits warm light after a squall.
  // Use the solar vector shared with the shadow camera and the water BRDF.
  const clear=float(1).sub(smoothstep(.30,.93,weather));
  const breakLight=clear.mul(smoothstep(-.05,.16,s.y));
  const facing=max(0,dot(d,s)),glow=pow(facing,14);
  const detail=dot(plate,vec3(.2126,.7152,.0722));
  // The photographed deck carries the continuous cloud shapes. Modulate
  // it with integrated light, without carving dark holes in its underside.
  const illumination=field.g.mul(.33).add(field.r.mul(.18)).add(.85);
  const deck=vec3(.67,.77,.86).mul(detail.mul(.84).add(.19)).mul(illumination);
  const plateWeight=daylight.mul(hasPlate).mul(mix(.91,.68,clear));
  col.assign(mix(col,deck,plateWeight));
  const opening=smoothstep(.17,.48,detail).mul(hasPlate).add(.105);
  col.addAssign(vec3(1,.395,.105).mul(glow.mul(1.6).add(pow(facing,180).mul(7)).add(pow(facing,2800).mul(18))).mul(breakLight).mul(opening));
  // Match the long path through suspended water where the rain curtain
  // meets the sky. The reflected horizon uses the same angular falloff.
  const squall=smoothstep(.47,.94,weather).mul(smoothstep(.3,.77,mist));
  const veil=mix(vec3(.014,.021,.035),vec3(.51,.595,.66),daylight);
  const horizon=mix(fogColor,veil,squall).add(vec3(.41,.19,.074).mul(breakLight).mul(glow));
  const visibility=float(1).sub(exp(max(d.y,0).pow(2).negate().div(mist.mul(.003).add(.001).add(squall.mul(mix(.036,.014,daylight))))));
  col.assign(mix(horizon,col,visibility));
  // Warm under-light on the lower deck, strongest on the solar
  // bearing. Use the same radiance for sky, water and the car capture.
  const lowSun=breakLight.mul(float(1).sub(smoothstep(.14,.32,s.y)));
  const rim=lowSun.mul(smoothstep(.014,.12,d.y)).mul(float(1).sub(smoothstep(.12,.56,d.y)));
  col.addAssign(vec3(.63,.252,.061).mul(rim).mul(glow.add(.16)).mul(illumination));
  // Forward scatter through thinner folds of the rain cloud. The same
  // moving cloud field lights the horizon, its reflection and the car.
  const gap=mix(field.r,detail,hasPlate).mul(field.g.mul(.75).add(.93));
  const spread=smoothstep(.10,.72,gap).mul(.27).add(.10);
  const silver=squall.mul(daylight).mul(halo).mul(spread);
  col.addAssign(vec3(1.38,1.23,1.07).mul(silver).mul(visibility.mul(.86).add(.14)));
  const flashSpread=pow(max(dot(d,normalize(lightningDirection)),0),5);
  col.addAssign(vec3(.48,.56,.72).mul(lightning).mul(flashSpread.mul(.9).add(.12)).mul(opacity.mul(.65).add(.35)).mul(smoothstep(-.04,.18,d.y)));
  return col;
});

export const volumePhase=Fn(([cosine,g])=>float(1).sub(g.mul(g)).div(pow(max(.04,g.mul(g).add(1).sub(g.mul(cosine).mul(2))),1.5)));
export const volumeTransmission=Fn(([extinction,distance])=>exp(max(extinction,0).mul(max(distance,0)).negate()));
export function volumeGrain(densityMap,clock){
  return Fn(([p,scale])=>{
    const wind=vec3(clock.mul(.85),0,clock.mul(.27)),q=p.add(wind).mul(scale);
    return texture3D(densityMap,q).level(0).r.add(.5)
      .mul(texture3D(densityMap,q.mul(.5).add(vec3(.31,.07,.73))).level(0).r.add(.5))
      .mul(texture3D(densityMap,p.add(wind.mul(1.7)).mul(scale).mul(.2).add(vec3(.17,.41,.23))).level(0).r.add(.5));
  });
}

/** Stable midpoint integral into the bounded, amortized cloud panorama. */
export function cloudPanorama(uniforms,steps=64){
  const clock=live(uniforms.clock),origin=live(uniforms.origin,'vec3'),sun=live(uniforms.sun,'vec3'),cover=live(uniforms.cloudCover),weather=live(uniforms.weather);
  const noise=uniforms.densityMap.value,radius=float(600000);
  const wind=vec3(clock.mul(5.7),0,clock.mul(2.3));
  const shellHeight=Fn(([p])=>{
    const offset=p.xz.sub(origin.xz),horizontal=dot(offset,offset),radial=radius.add(p.y);
    return p.y.add(horizontal.div(sqrt(radial.mul(radial).add(horizontal)).add(radial)));
  });
  const hitShell=Fn(([ro,rd,height])=>{
    const b=radius.add(ro.y).mul(rd.y),delta=height.sub(ro.y).mul(radius.mul(2).add(height).add(ro.y));
    return delta.div(sqrt(max(0,b.mul(b).add(delta))).add(b));
  });
  const density=Fn(([p])=>{
    const base=max(950,origin.y.add(320)),h=shellHeight(p).sub(base).div(1450);
    const profile=smoothstep(0,.10,h).mul(float(1).sub(smoothstep(.65,1,h))),drift=p.add(wind);
    const q=vec3(drift.x.mul(.88).add(drift.z.mul(.48)),drift.y,drift.z.mul(.88).sub(drift.x.mul(.48))).mul(vec3(.00020,.00055,.00031));
    // Stretch the lower cloud along the prevailing wind. A continuous
    // lower layer closes the gaps as cover increases.
    const shape=texture3D(noise,q.mul(vec3(.48,1,.74))).level(0).r;
    const wisps=texture3D(noise,q.mul(1.36)).level(0).g;
    const threshold=mix(.53,.27,cover).add(float(1).sub(profile).mul(.09));
    const body=smoothstep(threshold,threshold.add(.38),mix(shape,wisps,.14));
    const stratus=smoothstep(.57,.98,cover),layered=body.mul(.41).add(mix(.18,.33,smoothstep(.12,.48,h)));
    return mix(body,layered,stratus).mul(profile);
  });
  return Fn(()=>{
    const az=uv().x.sub(.5).mul(Math.PI*2),el=uv().y.mul(Math.PI/2);
    const rd=vec3(sin(az).mul(cos(el)),sin(el),cos(az).negate().mul(cos(el))),ro=origin,base=max(950,origin.y.add(320));
    const start=hitShell(ro,rd,base),end=min(hitShell(ro,rd,base.add(1450)),start.add(13500)),stepLength=end.sub(start).div(steps);
    const lightDir=normalize(vec3(sun.x,max(.45,abs(sun.y)),sun.z));
    const trans=float(1).toVar(),energy=float(0).toVar(),heightLight=float(0).toVar();
    Loop(steps,({i})=>{
      const p=ro.add(rd.mul(start.add(float(i).add(.5).mul(stepLength)))),den=density(p);
      If(den.greaterThan(.002),()=>{
        const shadow=density(p.add(lightDir.mul(220))).mul(.60).add(density(p.add(lightDir.mul(620))).mul(.40));
        const light=exp(shadow.mul(-3.8)),alpha=float(1).sub(volumeTransmission(den.mul(weather.mul(.0012).add(.0038)),stepLength));
        const weight=trans.mul(alpha).toVar();
        energy.addAssign(weight.mul(light).mul(min(volumePhase(dot(rd,lightDir),.35),3).mul(.12).add(.78)));
        heightLight.addAssign(weight.mul(shellHeight(p).sub(base).div(1450).clamp()));
        trans.mulAssign(float(1).sub(alpha));If(trans.lessThan(.015),()=>Break());
      });
    });
    const high=ro.add(rd.mul(hitShell(ro,rd,base.add(3900)))),veil=texture3D(noise,high.add(wind.mul(.37)).mul(vec3(.000045,.00012,.000045))).level(0).r;
    return vec4(trans,energy,heightLight,smoothstep(.28,.69,veil));
  })();
}
