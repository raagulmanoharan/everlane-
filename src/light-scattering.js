export const dustDensityGLSL = `
uniform float dustClock,dustTextureAmount;
float aerosolHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float aerosolNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(aerosolHash(i),aerosolHash(i+vec3(1,0,0)),f.x),mix(aerosolHash(i+vec3(0,1,0)),aerosolHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(aerosolHash(i+vec3(0,0,1)),aerosolHash(i+vec3(1,0,1)),f.x),mix(aerosolHash(i+vec3(0,1,1)),aerosolHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float aerosolDensity(vec3 world){vec3 p=world-vec3(dustClock*.07,0.,dustClock*.025);float density=.62+aerosolNoise(p*.18)*.65+aerosolNoise(p*.8)*.20;return mix(1.,density,dustTextureAmount);}
`;

// Match the real SpotLight apertures, clipping both forward cones at scene
// depth. Two samples per lamp retain the existing four density-sample budget.
export const headlampScatteringGLSL = `
uniform vec3 beamOrigin[2],beamDirection[2];
uniform vec2 beamCosines;uniform float beamRange,beamStrength;
vec2 headlampInterval(vec3 offset,vec3 ray,vec3 axis,float end){
  float od=dot(offset,axis),rd=dot(ray,axis),lo=0.,hi=end;
  if(abs(rd)<.00001){if(od<.015||od>beamRange)return vec2(0.);}
  else{float a=(.015-od)/rd,b=(beamRange-od)/rd;lo=max(lo,min(a,b));hi=min(hi,max(a,b));}
  if(hi<=lo)return vec2(0.);
  float c2=beamCosines.x*beamCosines.x;
  float a=rd*rd-c2,b=2.*(od*rd-c2*dot(offset,ray)),c=od*od-c2*dot(offset,offset);
  if(abs(a)<.000001){
    if(abs(b)<.000001){if(c<0.)return vec2(0.);}
    else if(b>0.)lo=max(lo,-c/b);else hi=min(hi,-c/b);
  }else{
    float disc=b*b-4.*a*c;
    if(disc<0.){if(a<0.)return vec2(0.);}
    else{
      float root=sqrt(max(0.,disc)),r0=(-b-root)/(2.*a),r1=(-b+root)/(2.*a),entry=min(r0,r1),exit=max(r0,r1);
      if(a<0.){lo=max(lo,entry);hi=min(hi,exit);}
      else if(lo<entry)hi=min(hi,entry);else lo=max(lo,exit);
    }
  }
  return hi>lo?vec2(lo,hi):vec2(0.);
}
float headlampCone(vec3 ray,float end,vec3 origin,vec3 axis){
  vec3 offset=eye-origin;vec2 interval=headlampInterval(offset,ray,axis,end);
  if(interval.y<=interval.x)return 0.;
  float sum=0.;
  for(int i=0;i<2;i++){
    float t=mix(interval.x,interval.y,(float(i)+.5)*.5);vec3 q=offset+ray*t;
    float distance=max(length(q),.001),cone=smoothstep(beamCosines.x,beamCosines.y,dot(q,axis)/distance);
    float attenuation=pow(1.-pow(clamp(distance/beamRange,0.,1.),4.),2.)/(1.+distance*distance*.012);
    sum+=cone*attenuation*aerosolDensity(eye+ray*t);
  }
  return sum*(interval.y-interval.x)*.5;
}
`;

// Integrate only the ray/cone intersection, rather than sampling the entire
// camera ray (which misses thin distant beams). Clip at the scene's depth hit.
export const beaconScatteringGLSL = `
uniform vec3 beaconOrigin,beaconDirection;
uniform float beaconStrength;
float beaconInterval(vec3 ray,vec3 offset,vec3 axis,float lo,float hi){
  if(hi<=lo)return 0.;
  float sum=0.;
  for(int i=0;i<4;i++){
    float t=mix(lo,hi,(float(i)+.5)/4.);
    vec3 p=offset+ray*t;float axial=dot(p,axis);
    float radial=length(p-axis*axial)/max(.4,axial*.0953);
    float feather=1.-smoothstep(.48,1.,radial);
    float attenuation=exp(-t*.0025)/pow(1.+axial*.012,2.);
    sum+=feather*attenuation*aerosolDensity(offset+ray*t+beaconOrigin);
  }
  return sum*(hi-lo)*.25;
}
float beaconCone(vec3 ray,float end,vec3 axis){
  vec3 offset=eye-beaconOrigin;
  float od=dot(offset,axis),rd=dot(ray,axis);
  float lo=0.,hi=end;
  if(abs(rd)<.00001){if(od<4.||od>400.)return 0.;}
  else {float a=(4.-od)/rd,b=(400.-od)/rd;lo=max(lo,min(a,b));hi=min(hi,max(a,b));}
  if(hi<=lo)return 0.;
  float c2=.991002; // cos(.095)^2: matches the surface SpotLight aperture.
  float a=rd*rd-c2,b=2.*(od*rd-c2*dot(offset,ray)),c=od*od-c2*dot(offset,offset);
  if(abs(a)<.000001){
    if(abs(b)<.000001)return c>=0.?beaconInterval(ray,offset,axis,lo,hi):0.;
    float root=-c/b;if(b>0.)lo=max(lo,root);else hi=min(hi,root);
    return beaconInterval(ray,offset,axis,lo,hi);
  }
  float disc=b*b-4.*a*c;
  if(disc<0.)return a>0.?beaconInterval(ray,offset,axis,lo,hi):0.;
  float r=sqrt(max(0.,disc)),r0=(-b-r)/(2.*a),r1=(-b+r)/(2.*a);
  float entry=min(r0,r1),exit=max(r0,r1);
  if(a<0.)return beaconInterval(ray,offset,axis,max(lo,entry),min(hi,exit));
  return beaconInterval(ray,offset,axis,lo,min(hi,entry))+beaconInterval(ray,offset,axis,max(lo,exit),hi);
}
`;
