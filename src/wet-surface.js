// Shared world-metre depressions for asphalt and painted lines. Weather changes
// the fill level, never the pattern; rain normals animate without texture uploads.
export const wetSurfaceGLSL=/* glsl */`
 float wetHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float wetNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wetHash(i),wetHash(i+vec2(1.,0.)),f.x),mix(wetHash(i+vec2(0.,1.)),wetHash(i+1.),f.x),f.y);}
 float pooledWater(vec2 p,float wetness,float snow){
   vec2 warp=vec2(wetNoise(p*.083),wetNoise(p*.071+19.))*2.8;
   vec2 q=p+warp;
   float depression=wetNoise(q*vec2(.46,.28))*.50+wetNoise(q*1.13+31.)*.32+wetNoise(q*3.7+7.)*.18;
   float fill=smoothstep(.30,.95,wetness);
   return smoothstep(.77-fill*.24,.87-fill*.22,depression)*fill*(1.-snow);
 }
 float rainRipple(vec2 p,float time){
   vec2 q=p*1.8,cell=floor(q),f=fract(q)-.5;
   float seed=wetHash(cell),age=fract(time*(.7+seed*.3)+seed*17.);
   f-=vec2(wetHash(cell+9.),wetHash(cell+37.))*.32-.16;
   float r=length(f),ring=r-age*.43;
   float fade=(1.-smoothstep(.65,1.,age))*(1.-smoothstep(.32,.48,r));
   return sin(ring*85.)*exp(-abs(ring)*32.)*fade*.00016;
 }
`;
