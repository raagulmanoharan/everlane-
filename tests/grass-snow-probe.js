import {GRASS_WIND_GLSL} from '/src/grass-wind.js';

// GPU regression: the same bend must transform the physical snowfall normal
// and the softened lighting normal without evaluating a second gust field.
export function checkGrassSnowNormals(){
 const gl=document.createElement('canvas').getContext('webgl2');
 if(!gl)throw Error('WebGL2 is required for physical grass snow regression');
 const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;};
 const vertex=compile(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 uniform vec3 physical,lighting,point;
 uniform float wind,seconds;
 out vec3 realBent,lightBent,wrapperBent;
 ${GRASS_WIND_GLSL}
 void main(){
  mat3 normalFrame;vec3 offset,otherOffset;
  grassWindFrame(vec3(13.,0.,-29.),mat3(1.),point,vec2(.92,.39),seconds,wind,offset,normalFrame);
  realBent=normalize(normalFrame*physical);lightBent=normalize(normalFrame*lighting);
  grassWindDeform(vec3(13.,0.,-29.),mat3(1.),point,physical,vec2(.92,.39),seconds,wind,otherOffset,wrapperBent);
  gl_Position=vec4(0.,0.,0.,1.);
 }`);
 const fragment=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(1.);}');
 const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.transformFeedbackVaryings(program,['realBent','lightBent','wrapperBent'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const feedback=gl.createTransformFeedback(),buffer=gl.createBuffer();gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,36,gl.DYNAMIC_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer);gl.enable(gl.RASTERIZER_DISCARD);
 const names=['physical','lighting','point','wind','seconds'],uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
 function sample(normal,wind,time=13320){
  gl.uniform3fv(uniforms.physical,normal);gl.uniform3fv(uniforms.lighting,[.2,1,.1]);gl.uniform3fv(uniforms.point,[.1,.8,.2]);gl.uniform1f(uniforms.wind,wind);gl.uniform1f(uniforms.seconds,time);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,1);gl.endTransformFeedback();const out=new Float32Array(9);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out);return out;
 }
 const vertical=sample([1,0,0],0),upper=sample([0,1,0],0),underside=sample([0,-1,0],0);
 if(Math.abs(vertical[1])>1e-7||vertical[4]<.9||upper[1]<.9999||underside[1]>-.9999)throw Error('Physical snowfall orientation was confused with rounded lighting normals');
 let maximumWrapperError=0,maximumNormalLengthError=0,samples=0;
 for(const normal of [[1,0,0],[0,1,0],[0,-1,0],[.4,.3,.7]])for(const wind of [0,.35,.85])for(const time of [0,13320,99720]){
  const out=sample(normal,wind,time);maximumWrapperError=Math.max(maximumWrapperError,Math.hypot(out[0]-out[6],out[1]-out[7],out[2]-out[8]));maximumNormalLengthError=Math.max(maximumNormalLengthError,Math.abs(Math.hypot(...out.slice(0,3))-1));samples++;
 }
 if(maximumWrapperError>1e-6||maximumNormalLengthError>1e-6)throw Error('Wind normal-frame wrapper regression');
 const result={passed:true,samples,physicalVerticalUp:vertical[1],roundedVerticalUp:vertical[4],upperFaceUp:upper[1],undersideUp:underside[1],maximumWrapperError,maximumNormalLengthError,glError:gl.getError(),scope:'Actual GPU GLSL frame/wrapper and physical orientation, not final world visual acceptance'};
 if(result.glError!==0)throw Error('Grass snow GPU regression GL error');
 gl.disable(gl.RASTERIZER_DISCARD);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.deleteTransformFeedback(feedback);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);gl.getExtension('WEBGL_lose_context')?.loseContext();return result;
}
