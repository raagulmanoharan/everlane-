// Runs in WebGL2: measure production GLSL, not a JavaScript imitation.
import {GRASS_WIND_GLSL} from '/src/grass-wind.js';
import {weatherWind} from '/src/climate.js';

export function checkGrassWind(){
  const gl=document.createElement('canvas').getContext('webgl2');
  const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const vertex=compile(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    uniform vec3 root,point;
    uniform mat3 frame;
    uniform float seconds,strength;
    out vec3 displacement,bentNormal;
    ${GRASS_WIND_GLSL}
    void main(){grassWindDeform(root,frame,point,normalize(vec3(.7,.7,.2)),vec2(.8,.35),seconds,strength,displacement,bentNormal);gl_Position=vec4(0,0,0,1);}`);
  const fragment=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(1);}');
  const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.transformFeedbackVaryings(program,['displacement','bentNormal'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,24,gl.DYNAMIC_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer);gl.enable(gl.RASTERIZER_DISCARD);
  const uniforms=Object.fromEntries(['root','point','frame','seconds','strength'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const identity=[1,0,0,0,1,0,0,0,1];
  function sample(t,h=1,root=[43,10,180],frame=identity,strength=.28+.52*weatherWind(.35,.76,t)){
    gl.uniform3fv(uniforms.root,root);gl.uniform3fv(uniforms.point,[.2,h,.1]);gl.uniformMatrix3fv(uniforms.frame,false,frame);gl.uniform1f(uniforms.seconds,t);gl.uniform1f(uniforms.strength,strength);
    gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,1);gl.endTransformFeedback();const data=new Float32Array(6);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data);return [...data];
  }
  const distance=(a,b)=>Math.hypot(...a.slice(0,3).map((v,i)=>v-b[i]));
  let maxStep=0,maxNormalStep=0,maxRoot=0,maxNeighbor=0,maxBend=0,oldMaxStep=0,maxOrientationError=0,maxLengthError=0;
  const old=t=>{const wind=weatherWind(.35,.76,t),phase=(43*.8+180*.35)*.075+t*(.7+wind*.7),bend=(.4+Math.sin(phase)*.42+Math.sin(phase*.43+1.7)*.18)*(.12+wind*.32);return [bend*.8,0,bend*.35];};
  // The old absoluteTime * changingSpeed defect worsens with session age.
  for(const start of [0,13320,99720]){
    let previous=sample(start),previousOld=old(start);
    for(let i=1;i<=240;i++){
      const t=start+i/60,p=sample(t),r=sample(t,0),near=sample(t,1,[43.5,10,180.25]);
      maxStep=Math.max(maxStep,distance(p,previous));maxNormalStep=Math.max(maxNormalStep,distance(p.slice(3),previous.slice(3)));maxRoot=Math.max(maxRoot,distance(r,[0,0,0]));maxNeighbor=Math.max(maxNeighbor,distance(p,near));maxBend=Math.max(maxBend,distance(p,[0,0,0]));oldMaxStep=Math.max(oldMaxStep,distance(old(t),previousOld));
      if(!p.every(Number.isFinite)||Math.abs(Math.hypot(...p.slice(3))-1)>.0001)throw Error('Non-finite or unnormalised grass normal');previous=p;previousOld=old(t);
    }
  }
  const base=sample(13322),rotate=(a,s)=>[Math.cos(a)*s[0],0,-Math.sin(a)*s[0],0,s[1],0,Math.sin(a)*s[2],0,Math.cos(a)*s[2]];
  for(const yaw of [0,.4,1.6,3.1,5])for(const scale of [[1,1,1],[1.7,.3,.9],[.7,1.3,1.6]]){
    const f=rotate(yaw,scale),p=sample(13322,1,[43,10,180],f),q=[0,1,2].map(i=>f[i]*p[0]+f[i+3]*p[1]+f[i+6]*p[2]);
    maxOrientationError=Math.max(maxOrientationError,distance(q,base.map(v=>v*scale[1])));
  }
  for(let t=0;t<12;t+=.4){let last=[0,0,0],length=0;for(let i=1;i<=20;i++){const h=i/20,p=sample(t,h);p[1]+=h;length+=distance(p,last);last=p;}maxLengthError=Math.max(maxLengthError,Math.abs(length-1));}
  if(distance(sample(13322,1,[43,10,180],identity,0),[0,0,0])!==0)throw Error('Zero wind must stay still');
  if(maxRoot!==0||maxStep>.004||maxNeighbor>.025||maxNormalStep>.012||maxOrientationError>.00001||maxLengthError>.006)throw Error(JSON.stringify({maxRoot,maxStep,maxNeighbor,maxNormalStep,maxOrientationError,maxLengthError}));
  const glError=gl.getError();gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);gl.getExtension('WEBGL_lose_context')?.loseContext();
  return {maxStep,maxNormalStep,maxRoot,maxNeighbor,maxBend,oldMaxStep,maxOrientationError,maxLengthError,glError};
}
