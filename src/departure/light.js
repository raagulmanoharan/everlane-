import * as T from 'three';

// Opaque and cutout versions of the forward pass. Keep world space in metres relative to
// the survey origin. Textures come from the same scans as the county.
const vertexShader=`
attribute vec3 color;
varying vec3 n,p,tint;
varying vec2 st;
uniform float kind,clock;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 if(kind==4.)w.x+=.085*sin(w.z*.54+clock*1.8+w.x*.17)*smoothstep(1.,11.,w.y);
 p=w.xyz;
 st=uv;
 tint=color;
 n=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fragmentShader=`
varying vec3 n,p,tint;
varying vec2 st;
uniform sampler2D tex,asphalt,bump;
uniform float kind,clock,brake;
uniform vec3 car,axis;
const vec3 sun=vec3(.972,.188,-.14);
float hash(vec2 a){return fract(sin(dot(a,vec2(35.23,67.91)))*1379.91);}
float noise(vec2 a){
 vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 sky(vec3 d){
 float l=clamp(dot(d,sun),0.,1.);
 return mix(vec3(.255,.286,.316),vec3(.119,.155,.201),smoothstep(0.,.52,d.y))
  +vec3(.68,.43,.28)*(pow(l,24.)*.43+pow(l,164.)*.68);
}
void main(){
 vec3 ray=p-cameraPosition;
 float dist=length(ray);
 vec3 d=ray/dist,N=normalize(n);
 if(!gl_FrontFacing)N=-N;
 vec3 r=reflect(d,N),s=sky(d),c;
 if(kind==9.){
  vec2 a=d.xz/max(.05,d.y+.07);
  c=s*(.88+.15*noise(a*.74+clock*.005)+.06*noise(a*3.2));
 }else if(kind==1.){
  vec2 a=p.xz;
  vec2 u=a*.162;
  vec3 base=texture2D(asphalt,u).rgb;
  vec3 norm=texture2D(bump,u).xyz*2.-1.;
  float wet=smoothstep(.25,.85,noise(a*.41)*.68+noise(a*.079)*.32);
  float lane=abs(st.x),stripe=1.-smoothstep(.043,.079,abs(lane-.126));
  stripe*=1.-smoothstep(.5,.85,noise(a*8.)*.7+base.g*.6);
  float edge=1.-smoothstep(.03,.075,abs(lane-7.22));
  float dash=(1.-smoothstep(.035,.08,abs(lane-3.68)))*(1.-smoothstep(3.,3.14,mod(a.x,10.)));
  vec3 paint=vec3(.36,.345,.32)*max(edge,dash)*step(lane,8.)+mix(vec3(0.),vec3(.45,.32,.146),stripe);
  N=normalize(N+norm.xzy*vec3(.058,0.,.058)*(1.-wet*.72));
  r=reflect(d,N);
  float f=pow(1.-max(dot(-d,N),0.),4.);
  vec3 h=normalize(sun-d);
  float bloom=pow(max(0.,dot(N,h)),175.);
  float access=1.-.68*smoothstep(1.8,7.4,lane);
  c=base*.26+paint*.56+sky(r)*(.014+.15*f)*(.6+.58*wet)*access
      +vec3(.83,.54,.37)*bloom*(.33+wet*.57);
  c*=.72+.28*access;
  vec2 q=a-car.xz;
  float x=dot(q,axis.xz),z=dot(q,axis.zx*vec2(-1.,1.));
  c*=.23+.77*smoothstep(.35,1.,length(vec2(max(0.,abs(x)-1.68),max(0.,abs(z)-.55))));
  c+=vec3(.26,.014,.006)*exp(-abs(abs(z)-.71)*16.-abs(x+3.)*1.7)*brake;
 }else{
  vec4 albedo=texture2D(tex,st);
  #ifdef CUTOUT
  if(albedo.a<.36)discard;
  #endif
  float light=max(dot(N,sun),0.);
  c=albedo.rgb*tint*(vec3(.4,.43,.46)+N.y*.13+light*vec3(.52,.4,.29));
  if(kind==2.){
   c+=sky(r)*(.083+.16*pow(1.-abs(dot(d,N)),4.));
   c+=vec3(.46,.032,.012)*smoothstep(.17,.36,albedo.r-albedo.g)*(.55+brake);
  }
  if(kind==3.){
   float glint=smoothstep(.17,.64,r.y+.26*noise(r.xz*19.+car.x*.12));
   c=mix(albedo.rgb*.1,sky(r)*(.34+.56*glint),.24+.52*pow(1.-abs(dot(d,N)),3.));
  }
  if(kind==4.)c=albedo.rgb*tint*vec3(.75,.77,.69)*(.18+smoothstep(1.,16.,p.y)*.22+.26*max(dot(N,sun),0.));
  if(kind==8.)c=albedo.rgb*vec3(.41,.39,.34);
  if(kind==10.)c=vec3(.058,.004,.002)+albedo.rgb*(.85+1.6*brake);
  if(kind==11.)c=albedo.rgb*.88;
  if(kind==6.)c=texture2D(tex,p.xz*.146).rgb*vec3(.22,.3,.28);
  if(kind==7.)c+=sky(r)*.042;
 }
 float fog=1.-exp(-.0047*max(0.,dist-4.));
 if(kind!=9.)c=mix(c,s,fog*fog*.75+fog*.25);
 gl_FragColor=vec4(pow(max(vec3(0.),c*1.21/(1.+c*.72)),vec3(.45455)),kind==3.?.64:1.);
}`;
export function lighting(maps){
 const car={value:new T.Vector3()},axis={value:new T.Vector3()},clock={value:0},brake={value:0};
 const materials=[];
 function make(kind,tex){
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
   uniforms:{kind:{value:kind},tex:{value:tex},asphalt:{value:maps.asphalt},bump:{value:maps.bump},car,axis,clock,brake}});
  // Leave discard out of the opaque program so mobile tile GPUs
  // can reject hidden road and pavement fragments before shading.
  if(kind===4||kind===5)m.defines.CUTOUT=1;
  if(kind===3){m.transparent=true;m.depthWrite=false;}
  materials.push(m);return m;
 }
 return {make,materials,update(c,t,b){
  clock.value=t;brake.value=b?1:0;car.value.copy(c.position);axis.value.set(0,0,-1).applyQuaternion(c.quaternion);
 }};
}
