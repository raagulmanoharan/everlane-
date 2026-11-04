// Linear radiance shared by the visible cloud dome and its water reflection.
// This consumes the existing amortized cache; it neither raymarches nor bakes
// an environment map. Keeping one function prevents night water reflecting a
// separately darkened daytime HDR instead of the sky that is actually visible.
export const SKY_RADIANCE_GLSL=`
 vec3 scenicSkyRadiance(vec3 d,vec3 s,vec3 fogColor,vec4 field,float weather,float mist,float lightning,vec3 lightningDirection){
  float daylight=smoothstep(-.13,.22,s.y),opacity=1.-field.r;
  vec3 upper=fogColor*mix(.88,3.5,daylight)*(1.-field.a*.12);
  float bodyLight=mix(.40,.38,daylight)+field.g/max(opacity,.001)*mix(.22,3.1,daylight)+field.b/max(opacity,.001)*mix(.20,.38,daylight);
  vec3 cloud=fogColor*bodyLight*(1.-weather*.08);
  vec3 col=mix(upper,cloud,opacity);
  vec3 lightDir=mix(normalize(vec3(-s.x,.55,-s.z)),s,daylight);
  float halo=pow(max(dot(d,lightDir),0.),12.);
  col+=fogColor*halo*(field.r*.10+field.g*.06);
  float visibility=1.-exp(-max(d.y,0.)*max(d.y,0.)/(.018+mist*.020));
  col=mix(fogColor,col,visibility);
  float flashSpread=pow(max(dot(d,normalize(lightningDirection)),0.),5.);
  col+=vec3(.48,.56,.72)*lightning*(.12+flashSpread*.9)*(.35+opacity*.65)*smoothstep(-.04,.18,d.y);
  return col;
 }
`;
