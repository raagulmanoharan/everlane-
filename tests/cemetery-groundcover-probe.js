import * as THREE from 'three';
import {loadEZGrass} from '/src/ez-grass.js';
import {configureGrassCover} from '/src/grass-cover.js';
import {GRASS_WIND_GLSL} from '/src/grass-wind.js';
import {installHeightFog,updateHeightFog} from '/src/atmosphere.js';
import {installMaterialPatina} from '/src/material-patina.js';

// Actual generated production GLSL is evaluated on the GPU. This is a bounded
// transform/compilation regression, not a substitute for the final game view.
export async function checkCemeteryGroundcover(){
 installHeightFog();installMaterialPatina();updateHeightFog(13320);
 const asset=await loadEZGrass(),renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(240,160);
 const material=new THREE.MeshStandardMaterial({map:asset.map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.38,roughness:.88});
 material.userData.grassUniforms={time:{value:13320},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.65}};
 const world={grass:{material},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.86},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};
 configureGrassCover(world);world.grassCemetery.value.set(0,0,156);
 let generated='';const configure=material.onBeforeCompile;material.onBeforeCompile=shader=>{configure(shader);generated=shader.vertexShader;};
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x68727a,.025);scene.add(new THREE.HemisphereLight(0xb8c5d4,0x333024,1.6));
 const camera=new THREE.PerspectiveCamera(58,1.5,.05,180);camera.position.set(0,1.6,4);camera.lookAt(0,.4,-3);world.grassViewer.value.copy(camera.position);
 const mesh=new THREE.InstancedMesh(asset.geometry,material,12),matrix=new THREE.Matrix4(),white=new THREE.Color(1,1,1);
 for(let i=0;i<12;i++){mesh.setMatrixAt(i,matrix.makeTranslation(i%4-1.5,0,-Math.floor(i/4)*1.2));mesh.setColorAt(i,white);}scene.add(mesh);
 for(const snow of [0,.88666,1]){world.surfaceUniforms.surfaceSnow.value=snow;renderer.render(scene,camera);}
 const gl=renderer.getContext(),productionPrograms=renderer.info.programs.map(p=>({runnable:p.diagnostics?.runnable!==false}));
 if(gl.getError()!==0||productionPrograms.some(p=>!p.runnable))throw Error('Production grass shader failed');
 const start=generated.indexOf('float cemeteryAspect='),end=generated.indexOf('grassWindDeform(',start);
 if(start<0||end<0)throw Error('Actual cemetery profile not present in production shader');
 const profile=generated.slice(start,end);
 const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;};
 const vertex=compile(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 uniform vec3 position,grassRoot,grassCemetery,objectNormal;
 uniform vec2 grassRibbonOffset;
 uniform float seconds,snow,strength;
 out vec3 shape,bent,bentNormal;
 ${GRASS_WIND_GLSL}
 void main(){${profile}
  vec3 offset;grassWindDeform(grassRoot,mat3(1.),grassProfilePosition,objectNormal,vec2(.92,.39),seconds,strength,offset,bentNormal);
  shape=grassProfilePosition;bent=shape+offset;bent.y*=1.-snow*.50;gl_Position=vec4(0,0,0,1);
 }`);
 const fragment=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(1);}');
 const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.transformFeedbackVaryings(program,['shape','bent','bentNormal'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const feedback=gl.createTransformFeedback(),buffer=gl.createBuffer();gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,36,gl.DYNAMIC_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer);gl.enable(gl.RASTERIZER_DISCARD);
 const names=['position','grassRoot','grassCemetery','objectNormal','grassRibbonOffset','seconds','snow','strength'],uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)])),p=asset.geometry.attributes.position,n=asset.geometry.attributes.normal,r=asset.geometry.attributes.grassRibbonOffset;
 function sample(index,{distance=0,enabled=true,time=13320,snow=0,strength=.65}={}){
  gl.uniform3f(uniforms.position,p.getX(index),p.getY(index),p.getZ(index));gl.uniform3f(uniforms.grassRoot,distance,0,0);gl.uniform3f(uniforms.grassCemetery,0,0,enabled?156:0);gl.uniform3f(uniforms.objectNormal,n.getX(index),n.getY(index),n.getZ(index));gl.uniform2f(uniforms.grassRibbonOffset,r.getX(index),r.getY(index));gl.uniform1f(uniforms.seconds,time);gl.uniform1f(uniforms.snow,snow);gl.uniform1f(uniforms.strength,strength);
  gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,1);gl.endTransformFeedback();const data=new Float32Array(9);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data);return data;
 }
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));let maxRootCenterError=0,maxBoundaryStep=0,maxMotionStep=0,maxSnowStep=0,outsideSamples=0;
 for(const d of [156,180,350])for(const snow of [0,.88666,1])for(let i=0;i<p.count;i++){
  const actual=sample(i,{distance:d,snow}),unchanged=sample(i,{distance:d,snow,enabled:false});if(actual.some((v,j)=>v!==unchanged[j]))throw Error('Outside-cemetery transforms changed');outsideSamples++;
 }
 for(let ribbon=0;ribbon<6;ribbon++){
  const base=ribbon*5;
  for(const [a,b]of [[base,base+1],[base+2,base+3]]){
   const left=sample(a),right=sample(b),oldWidth=Math.hypot(p.getX(a)-p.getX(b),p.getZ(a)-p.getZ(b)),newWidth=Math.hypot(left[0]-right[0],left[2]-right[2]);
   if(Math.abs(newWidth/oldWidth-.58)>1e-6)throw Error('Ribbon does not narrow around its own centerline');
   const center=[(left[0]+right[0])/2,(left[2]+right[2])/2],original=[(p.getX(a)+p.getX(b))/2,(p.getZ(a)+p.getZ(b))/2];maxRootCenterError=Math.max(maxRootCenterError,distance(center,original));
  }
  const tip=sample(base+4);if(Math.abs(tip[1]/p.getY(base+4)-1.18)>1e-6)throw Error('Basal height must increase only 18 percent');
  for(const snow of [0,.88666,1])for(const time of [0,13320,99720])for(const edge of [base,base+1]){
   const out=sample(edge,{snow,time});if(out[4]!==0||distance([...out.slice(0,3)],[...out.slice(3,6)])!==0)throw Error('Wind/snow moves the rooted cross-section');
  }
 }
 for(const edge of [128,156])for(let i=0;i<p.count;i++)maxBoundaryStep=Math.max(maxBoundaryStep,distance([...sample(i,{distance:edge-.001}).slice(3,6)],[...sample(i,{distance:edge+.001}).slice(3,6)]));
 for(let i=0;i<p.count;i++)for(const time of [0,13320,99720]){
  maxMotionStep=Math.max(maxMotionStep,distance([...sample(i,{time}).slice(3,6)],[...sample(i,{time:time+1/60}).slice(3,6)]));
  maxSnowStep=Math.max(maxSnowStep,distance([...sample(i,{snow:.886}).slice(3,6)],[...sample(i,{snow:.887}).slice(3,6)]));
 }
 if(maxRootCenterError>1e-7||maxBoundaryStep>.001||maxMotionStep>.004||maxSnowStep>.0007)throw Error(JSON.stringify({maxRootCenterError,maxBoundaryStep,maxMotionStep,maxSnowStep}));
 const extension=gl.getExtension('WEBGL_debug_renderer_info'),result={passed:true,scope:'Production global chunks plus actual generated cemetery-profile GLSL transform feedback; final game composition separate',renderer:extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),hardwareFpsMeasured:false,productionPrograms,sharedAttributeBytes:r.array.byteLength,triangles:asset.geometry.index.count/3,outsideSamples,maxRootCenterError,maxBoundaryStep,maxMotionStep,maxSnowStep,glError:gl.getError()};
 gl.disable(gl.RASTERIZER_DISCARD);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.deleteTransformFeedback(feedback);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);mesh.dispose();material.dispose();renderer.dispose();renderer.forceContextLoss();return result;
}
