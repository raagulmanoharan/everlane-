import {GRASS_STANDIN_HANDOFF_GLSL} from '/src/grass-cover.js';

// Actual production handoff function executed on GPU, rather than inspecting
// shader strings. Snow/LOD transforms preserve roots and the XZ coverage.
export function checkGrassHandoff(){
 const gl=document.createElement('canvas').getContext('webgl2');if(!gl)throw Error('WebGL2 required');
 const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;};
 const vertex=compile(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 uniform vec3 point;uniform float distanceToViewer,snow;
 out vec3 worldPoint;out float heightScale;
 ${GRASS_STANDIN_HANDOFF_GLSL}
 void main(){
  vec3 transformed=point;heightScale=grassStandinHandoff(distanceToViewer);
  transformed.y*=heightScale;transformed.y*=1.-snow*.30;
  worldPoint=vec3(2.3,.6,2.3)*transformed+vec3(13.,7.,-29.);
  gl_Position=vec4(0.,0.,0.,1.);
 }`),fragment=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(1.);}');
 const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.transformFeedbackVaryings(program,['worldPoint','heightScale'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const feedback=gl.createTransformFeedback(),buffer=gl.createBuffer();gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,16,gl.DYNAMIC_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer);gl.enable(gl.RASTERIZER_DISCARD);
 const uniforms=Object.fromEntries(['point','distanceToViewer','snow'].map(k=>[k,gl.getUniformLocation(program,k)]));
 function sample(distance,snow,point){gl.uniform3fv(uniforms.point,point);gl.uniform1f(uniforms.distanceToViewer,distance);gl.uniform1f(uniforms.snow,snow);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,1);gl.endTransformFeedback();const result=new Float32Array(4);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,result);return result;}
 let rootError=0,footprintError=0,minimumScale=1,maximumStep=0,last=.75,samples=0;
 for(let i=0;i<=320;i++){
  const d=i/8,root=sample(d,1,[0,0,0]),tip=sample(d,0,[.2,.75,-.3]);samples++;
  rootError=Math.max(rootError,Math.hypot(root[0]-13,root[1]-7,root[2]+29));
  footprintError=Math.max(footprintError,Math.abs(tip[0]-13.46),Math.abs(tip[2]+29.69));
  if(tip[3]<last-1e-7)throw Error('Base handoff reverses height');minimumScale=Math.min(minimumScale,tip[3]);maximumStep=Math.max(maximumStep,tip[3]-last);last=tip[3];
 }
 const near=sample(0,0,[0,.75,0]),start=sample(18,0,[0,.75,0]),end=sample(30,0,[0,.75,0]);
 const startSlope=Math.abs(sample(18.01,0,[0,.75,0])[3]-start[3])/.01,endSlope=Math.abs(end[3]-sample(29.99,0,[0,.75,0])[3])/.01;
 if(rootError>1e-7||footprintError>2e-6||minimumScale<.749999||maximumStep>.004||Math.abs(near[1]-7-.3375)>1e-6||Math.abs(end[3]-1)>1e-7||startSlope>.001||endSlope>.001)throw Error('Grass handoff root/footprint/height/continuity regression');
 const result={passed:true,samples,rootError,footprintError,minimumScale,maximumStep,startSlope,endSlope,nearHeight:near[1]-7,farHeight:end[1]-7,glError:gl.getError()};
 gl.disable(gl.RASTERIZER_DISCARD);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.deleteTransformFeedback(feedback);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);gl.getExtension('WEBGL_lose_context')?.loseContext();if(result.glError)throw Error('Grass handoff GL error');return result;
}
