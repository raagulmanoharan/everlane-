import {dippedBeam} from './low-beam.js';
import {Frustum,Matrix4,Sphere,DirectionalLight,DirectionalLightNode,SpotLight,PointLight,SpotLightNode,PointLightNode,Vector3,Vector4} from 'three/webgpu';
import {If,Loop,Break,dot,vec3,smoothstep,getDistanceAttenuation,positionView,uniformArray} from 'three/tsl';

// One lighting loop for the county's fixed pool. Preserve each live light,
// target and intensity for the volume pass and fixture inspection. Only
// unshadowed, unprojected practicals participate.
const pools=new WeakMap();
export function groupPracticalLights(lights){
 const rows=Array.from({length:lights.length*4},()=>new Vector4());
 const block=uniformArray(rows,'vec4').onRenderUpdate(({camera})=>packPracticalLights(lights,rows,camera,true));
 for(const light of lights)pools.set(light,light===lights[0]?{block,count:lights.length}:null);
}

// Pack view-space data once per view, also for mirrors and photography.
// Skip dark slots without changing the scene light count or shader key.
const p=new Vector3(),axis=new Vector3();
const clip=new Matrix4(),frustum=new Frustum(),reach=new Sphere();
export function packPracticalLights(lights,rows,camera,filter=false){
 const cull=filter&&!camera.isArrayCamera;
 if(cull)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
   camera.coordinateSystem,camera.reversedDepth);
 let n=0;
 for(const light of lights){
  if(!light.visible||light.intensity<=0||!camera.layers.test(light.layers))continue;
  const {color,intensity,decay,distance}=light;
  p.setFromMatrixPosition(light.matrixWorld);
  // The cloud flash has a direction but no radial falloff. Leave the
  // shadow-casting sun on its native directional path.
  if(light.isDirectionalLight){
   axis.setFromMatrixPosition(light.target.matrixWorld).sub(p).negate().transformDirection(camera.matrixWorldInverse);
   rows[n].set(axis.x,axis.y,axis.z,0);
   rows[n+1].set(color.r*intensity,color.g*intensity,color.b*intensity,0);
   rows[n+2].set(0,0,0,0);
   rows[n+3].set(1,0,0,-1);
   n+=4;
   continue;
  }
  // Outside the cutoff the lighting equation returns exactly zero.
  // Include the whole influence sphere, even for a source behind the eye.
  if(cull&&distance>0&&!frustum.intersectsSphere(reach.set(p,distance+.01)))continue;
  if(light.isSpotLight){
   axis.setFromMatrixPosition(light.target.matrixWorld).sub(p).negate().transformDirection(camera.matrixWorldInverse);
   rows[n+2].set(axis.x,axis.y,axis.z,Math.cos(light.angle));
   if(light.beamUp){
    axis.copy(light.beamUp).transformDirection(camera.matrixWorldInverse);
    rows[n+3].set(axis.x,axis.y,axis.z,1);
   }else rows[n+3].set(Math.cos(light.angle*(1-light.penumbra)),1,0,0);
  }else{
   rows[n+2].set(0,0,0,0);
   rows[n+3].set(1,0,0,0);
  }
  p.applyMatrix4(camera.matrixWorldInverse);
  rows[n].set(p.x,p.y,p.z,distance);
  rows[n+1].set(color.r*intensity,color.g*intensity,color.b*intensity,decay);
  n+=4;
 }
 if(n<rows.length)rows[n].set(0,0,0,-1);
 return n/4;
}

export function groupedDirect(NodeClass){
 return class extends NodeClass {
  setup(builder){
   const group=pools.get(this.light);
   if(group===undefined)return super.setup(builder);
   if(!group)return;
   const {block,count}=group;
   const {lightingModel:model,reflectedLight,positionView:eye}=builder.context;
   Loop({start:0,end:count,name:'lampIndex'},({lampIndex})=>{
    const base=lampIndex.mul(4),source=block.element(base);
    If(source.w.lessThan(0),()=>Break());
    const offset=source.xyz.sub(eye||positionView),squared=dot(offset,offset);
    If(source.w.equal(0).or(squared.lessThan(source.w.mul(source.w))),()=>{
     const dist=squared.sqrt();
     const rgb=block.element(base.add(1)),cone=block.element(base.add(2)),shape=block.element(base.add(3));
     const distant=shape.w.lessThan(0);
     const direction=distant.select(source.xyz,offset.normalize());
     const forward=dot(direction,cone.xyz);
     const beam=shape.w.equal(1).select(
      dippedBeam(forward,dot(direction,shape.xyz).negate()),
      shape.y.equal(0).select(1,smoothstep(cone.w,shape.x,forward))
     );
     const attenuation=getDistanceAttenuation({lightDistance:dist,cutoffDistance:source.w,decayExponent:rgb.w});
     const color=rgb.xyz.mul(beam).mul(distant.select(1,attenuation));
     If(dot(color,vec3(1)).greaterThan(0),()=>{
      // Decay-zero spots simulate diffuse bounce from a broad surface.
      const saved=reflectedLight.directSpecular.toVar();
      const coat=model.clearcoatSpecularDirect?.toVar(),sheen=model.sheenSpecularDirect?.toVar();
      model.direct({lightDirection:direction,lightColor:color,lightNode:this,reflectedLight},builder);
      If(shape.y.greaterThan(0).and(rgb.w.equal(0)),()=>{
       reflectedLight.directSpecular.assign(saved);
       if(coat)model.clearcoatSpecularDirect.assign(coat);
       if(sheen)model.sheenSpecularDirect.assign(sheen);
      });
     });
    });
   });
  }
 };
}
export class PracticalSpotLight extends SpotLight {}
export class PracticalPointLight extends PointLight {}
PracticalSpotLight.registerNode(groupedDirect(SpotLightNode));
PracticalPointLight.registerNode(groupedDirect(PointLightNode));
export class FlashLight extends DirectionalLight {}
FlashLight.registerNode(groupedDirect(DirectionalLightNode));
