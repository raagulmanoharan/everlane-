// Shared world-metre depressions for asphalt and painted lines. Weather changes
// the fill level, never the pattern; rain normals animate without texture uploads.
export const wetSurfaceGLSL=/* glsl */`
 float wetHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float wetNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wetHash(i),wetHash(i+vec2(1.,0.)),f.x),mix(wetHash(i+vec2(0.,1.)),wetHash(i+1.),f.x),f.y);}
 float pooledWater(vec2 p,float wetness,float snow){
   vec2 warp=vec2(wetNoise(p*.19),wetNoise(p*.17+19.))*1.3;
   vec2 q=p+warp;
   float depression=wetNoise(q*vec2(.92,.64))*.52+wetNoise(q*.31+31.)*.28+wetNoise(q*2.9+7.)*.20;
   float fill=smoothstep(.30,.95,wetness);
   return smoothstep(.79-fill*.18,.90-fill*.14,depression)*fill*(1.-snow);
 }
 // Sparse resurfacing, anchored in metres. Jittered rounded rectangles have
 // irregular edges; only a minority of cells contain a repair.
 float roadRepair(vec2 p){
   vec2 q=p/vec2(5.7,8.3),cell=floor(q),f=fract(q)-.5;
   float seed=wetHash(cell+71.);
   f-=vec2(wetHash(cell+13.),wetHash(cell+29.))*.20-.10;
   vec2 extent=vec2(.13+seed*.16,.10+wetHash(cell+57.)*.20);
   vec2 d=abs(f)-extent;
   float edge=length(max(d,0.))+min(max(d.x,d.y),0.);
   float jagged=(wetNoise(p*5.3)-.5)*.027;
   return (1.-smoothstep(-.018,.018,edge+jagged))*step(.77,seed);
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
