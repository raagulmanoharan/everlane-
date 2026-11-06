import {WeatherGlassMaterial,configureGlass} from './render/glass-nodes.js';
import * as THREE from 'three';

/** A lightweight weathered-glass surface on the authored window geometry.
 * Droplets perturb reflections on the glass itself: they never cover the dashboard
 * or follow the camera. All coordinates are in cabin metres, so looking around
 * reveals the same imperfections from a different angle.
 */
export function createWeatherGlass({renderer,camera}={}) {
  const uniforms={
    glassScene:{value:null},glassResolution:{value:new THREE.Vector2(1,1)},glassRefraction:{value:0},glassSourceDust:{value:0},glassTime:{value:0},glassRain:{value:0},glassWetness:{value:0},glassSpeed:{value:0},
    glassMin:{value:new THREE.Vector3(-1,.75,-1.5)},glassMax:{value:new THREE.Vector3(1,1.4,1.5)},
    glassWiperOrigin:{value:new THREE.Vector3()},glassWiperU:{value:new THREE.Vector3(1,0,0)},glassWiperV:{value:new THREE.Vector3(0,1,0)},glassWiperNormal:{value:new THREE.Vector3(0,0,1)},
    glassWiperSize:{value:new THREE.Vector2(1.35,.73)},glassWiperRadii:{value:new THREE.Vector2(.80,.84)},glassWiperBase:{value:new THREE.Vector2(.10,.31)},glassWiperPivotA:{value:new THREE.Vector2()},glassWiperPivotB:{value:new THREE.Vector2()},glassWiperPhase:{value:0},glassWiperEnabled:{value:0}
  };
  const bounds=new THREE.Box3(), boundMeshes=new Set();
  let lastRain=0, wetness=0,wiperPhase=0,wiperAngle=0,sceneCopy=null,copyCount=0;
  const bufferSize=new THREE.Vector2();
  const wipers=[];
  const material=new WeatherGlassMaterial({
    name:'Weathered laminated glass',color:0xa4b3bb,metalness:0,roughness:.055,
    transparent:true,opacity:.095,side:THREE.DoubleSide,depthWrite:false,
    envMapIntensity:.9,ior:1.5,specularIntensity:1,forceSinglePass:true
  });
  configureGlass(material,uniforms);
  return {
    material,
    setSourceTexture(texture){material.map=texture;uniforms.glassSourceDust.value=texture?1:0;material.needsUpdate=true;},
    attachWipers(definitions,surface){
      wipers.length=0;
      const origin=new THREE.Vector3().fromArray(surface.center),u=new THREE.Vector3().fromArray(surface.u),v=new THREE.Vector3().fromArray(surface.v);
      uniforms.glassWiperSize.value.set(surface.width,surface.height);
      uniforms.glassWiperRadii.value.fromArray(surface.wiperRadii||[.80,.84]);uniforms.glassWiperBase.value.fromArray(surface.wiperBase||[.10,.31]);
      uniforms.glassWiperOrigin.value.copy(origin);uniforms.glassWiperU.value.copy(u);uniforms.glassWiperV.value.copy(v);uniforms.glassWiperNormal.value.fromArray(surface.normalOut);
      for(const def of definitions){
        const axis=def.axis.isVector3?def.axis.clone():new THREE.Vector3().fromArray(def.axis);
        const pivot=def.pivot.isVector3?def.pivot.clone():new THREE.Vector3().fromArray(def.pivot);
        wipers.push({group:def.group,axis:axis.normalize(),rest:def.group.quaternion.clone()});
        const local=pivot.sub(origin),target=wipers.length===1?uniforms.glassWiperPivotA:uniforms.glassWiperPivotB;
        target.value.set(local.dot(u),local.dot(v));
      }
    },
    bindMesh(mesh,root){
      root.updateMatrixWorld(true);mesh.updateWorldMatrix(true,false);
      const transform=new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
      const normalMatrix=new THREE.Matrix3().getNormalMatrix(transform);
      const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
      const pp=new Float32Array(pos.count*3),nn=new Float32Array(pos.count*3),p=new THREE.Vector3(),n=new THREE.Vector3();
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(transform);p.toArray(pp,i*3);bounds.expandByPoint(p);
        n.fromBufferAttribute(norm,i).applyMatrix3(normalMatrix).normalize();n.toArray(nn,i*3);
      }
      mesh.geometry.setAttribute('glassPosition',new THREE.BufferAttribute(pp,3));
      mesh.geometry.setAttribute('glassSurfaceNormal',new THREE.BufferAttribute(nn,3));
      uniforms.glassMin.value.copy(bounds.min);uniforms.glassMax.value.copy(bounds.max);boundMeshes.add(mesh.uuid);
      mesh.renderOrder=2;
      mesh.onBeforeRender=(r,scene,view)=>{
        uniforms.glassRefraction.value=0;
        if(!renderer||view!==camera)return;
        const target=r.getRenderTarget();
        if(target)bufferSize.set(target.width,target.height);else r.getDrawingBufferSize(bufferSize);
        if(!sceneCopy||sceneCopy.image.width!==bufferSize.x||sceneCopy.image.height!==bufferSize.y){
          sceneCopy?.dispose();sceneCopy=new THREE.FramebufferTexture(bufferSize.x,bufferSize.y);
          sceneCopy.type=target?.texture.type||THREE.UnsignedByteType;
          sceneCopy.minFilter=sceneCopy.magFilter=THREE.LinearFilter;
        }
        r.copyFramebufferToTexture(sceneCopy);copyCount++;
        uniforms.glassScene.value=sceneCopy;uniforms.glassResolution.value.copy(bufferSize);uniforms.glassRefraction.value=1;
      };
    },
    update(speed,dt,weather={}){
      const amount=Number.isFinite(weather.weatherAmount)?weather.weatherAmount:0;
      lastRain=Number.isFinite(weather.rainIntensity)?weather.rainIntensity:THREE.MathUtils.clamp((amount-.42)/.5,0,1)*(1-(weather.snowBlend||0));
      // Residual droplets evaporate more slowly than rain starts; the initial
      // overcast view has clean, dry central glass with quiet edge wear.
      const target=Number.isFinite(weather.wetness)?weather.wetness:lastRain;
      wetness+= (target-wetness)*(1-Math.exp(-Math.max(dt,0)/(target>wetness?2:35)));
      uniforms.glassTime.value+=Math.max(dt,0);
      uniforms.glassRain.value=lastRain;uniforms.glassWetness.value=wetness;
      uniforms.glassSpeed.value=Math.abs(speed);
      if(wipers.length){
        if(lastRain>.015){
          wiperPhase=(wiperPhase+Math.max(dt,0)*(.9+lastRain*2.3))%(Math.PI*2);
          wiperAngle=(.5-.5*Math.cos(wiperPhase))*THREE.MathUtils.degToRad(68);
        }else{
          wiperAngle*=Math.exp(-Math.max(dt,0)*7);
          if(wiperAngle<.001){wiperAngle=0;wiperPhase=0;}
        }
        for(const wiper of wipers)wiper.group.quaternion.copy(wiper.rest).multiply(new THREE.Quaternion().setFromAxisAngle(wiper.axis,-wiperAngle));
        uniforms.glassWiperPhase.value=wiperPhase;uniforms.glassWiperEnabled.value=lastRain>.015?1:0;
      }
    },
    get state(){return{rain:lastRain,wetness,wipers:wipers.length,wipersActive:wipers.length>0&&lastRain>.015,wiperAngle,wiperMeshAngles:wipers.map(w=>{const q=w.rest.clone().invert().multiply(w.group.quaternion);return 2*Math.atan2(q.x*w.axis.x+q.y*w.axis.y+q.z*w.axis.z,q.w);}),meshCount:boundMeshes.size,shader:'weathered-laminated-glass',refractionCopies:copyCount,refraction:uniforms.glassRefraction.value, time:uniforms.glassTime.value};}
  };
}
