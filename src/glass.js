import {glassRegion} from './render/glass-region.js';
import {WeatherGlassMaterial,configureGlass} from './render/glass-nodes.js';
import {blades,createWiperDrive} from './wiper-drive.js';
import {paneDepth,fitBlade} from './wiper-fit.js';
import * as THREE from 'three';

/** A lightweight weathered-glass surface on the authored window geometry.
 * Droplets perturb reflections on the glass itself: they never cover the dashboard
 * or follow the camera. All coordinates are in cabin metres, so looking around
 * reveals the same imperfections from a different angle.
 */
export function createWeatherGlass({renderer,camera,coachwork}={}) {
  const drive=createWiperDrive();
  const swept=new THREE.DataTexture(drive.track,256,1,THREE.RedFormat,THREE.UnsignedByteType);
  swept.minFilter=swept.magFilter=THREE.LinearFilter;swept.needsUpdate=true;
  const uniforms={
    glassScene:{value:null},glassRegion:{value:new THREE.Vector4(0,0,1,1)},glassRefraction:{value:0},glassSourceDust:{value:0},glassTime:{value:0},glassRain:{value:0},glassWetness:{value:0},glassRunoff:{value:0},
    glassMin:{value:new THREE.Vector3(-1,.75,-1.5)},glassMax:{value:new THREE.Vector3(1,1.4,1.5)},
    glassExterior:{value:0},
    glassWiperOrigin:{value:new THREE.Vector3()},glassWiperU:{value:new THREE.Vector3(1,0,0)},glassWiperV:{value:new THREE.Vector3(0,1,0)},glassWiperNormal:{value:new THREE.Vector3(0,0,1)},
    glassWiperSize:{value:new THREE.Vector2(1.35,.73)},glassWiperRadii:{value:new THREE.Vector2(.80,.84)},glassWiperBase:{value:new THREE.Vector2(.10,.31)},glassWiperPivotA:{value:new THREE.Vector2()},glassWiperPivotB:{value:new THREE.Vector2()},glassSweep:{value:swept}
  };
  const bounds=new THREE.Box3(), boundMeshes=new Map();
  let lastRain=0, wetness=0,wiperAngle=0,sceneCopy=null,copyCount=0,rememberedRain=0;
  let copiedRender=null,copiedTarget=null,copyBytes=0,disposed=false;
  const bufferSize=new THREE.Vector2(),region=glassRegion();
  const wiperRotation=new THREE.Quaternion();
  const wipers=[];
  const material=new WeatherGlassMaterial({
    name:'Weathered laminated glass',color:0xa4b3bb,metalness:0,roughness:.03,
    transparent:true,opacity:.04,side:THREE.DoubleSide,depthWrite:false,
    envMapIntensity:.9,ior:1.5,specularIntensity:1,forceSinglePass:true
  });
  configureGlass(material,uniforms,coachwork);
  const release=()=>{
    if(disposed)return;
    disposed=true;swept.dispose();sceneCopy?.dispose();sceneCopy=null;copiedTarget=null;copiedRender=null;
    uniforms.glassRefraction.value=0;
    for(const [mesh,binding] of boundMeshes){
      if(mesh.onBeforeRender===binding.render)mesh.onBeforeRender=binding.previousRender;
      if(mesh.renderOrder===2)mesh.renderOrder=binding.renderOrder;
      for(const [name,attribute] of Object.entries(binding.attributes)){
        if(binding.geometry.getAttribute(name)!==attribute)continue;
        const previous=binding.previousAttributes[name];
        if(previous)binding.geometry.setAttribute(name,previous);else binding.geometry.deleteAttribute(name);
      }
    }
    boundMeshes.clear();wipers.length=0;
    material.removeEventListener('dispose',release);
  };
  material.addEventListener('dispose',release);
  return {
    material,
    dispose(){if(!disposed)material.dispose();},
    setSourceTexture(texture){material.map=texture;uniforms.glassSourceDust.value=texture?1:0;material.needsUpdate=true;},
    control(single=false){
      if(single){drive.once();return 'Single wipe'}
      return drive.cycle();
    },
    setExterior(enabled){uniforms.glassExterior.value=enabled?1:0;},
    get sweep(){return drive.angle;},
    get wiperMode(){return drive.mode;},
    setWiperMode(mode){
      // Changing modes drops a queued single wipe. A moving blade still
      // finishes its return, including when the player skips mid-stroke.
      const initial=drive.mode;
      do { if(drive.cycle()===mode)return; } while(drive.mode!==initial);
    },
    recollect(rain=0){
      // A replay on a dry day needs beads without wetting the road or
      // writing moisture back into the driver's live weather simulation.
      rememberedRain=rain;
    },
    attachWipers(definitions,surface){
      wipers.length=0;
      const origin=new THREE.Vector3().fromArray(surface.center),u=new THREE.Vector3().fromArray(surface.u),v=new THREE.Vector3().fromArray(surface.v);
      uniforms.glassWiperSize.value.set(surface.width,surface.height);
      uniforms.glassWiperRadii.value.set(blades[0].outer,blades[1].outer);
      uniforms.glassWiperBase.value.set(blades[0].base,blades[1].base);
      const pane=boundMeshes.keys().next().value;
      const depth=pane&&paneDepth(pane.geometry,surface);
      uniforms.glassWiperOrigin.value.copy(origin);uniforms.glassWiperU.value.copy(u);uniforms.glassWiperV.value.copy(v);uniforms.glassWiperNormal.value.fromArray(surface.normalOut);
      for(const def of definitions){
        const axis=def.axis.isVector3?def.axis.clone():new THREE.Vector3().fromArray(def.axis);
        const pivot=def.pivot.isVector3?def.pivot.clone():new THREE.Vector3().fromArray(def.pivot);
        const fit=fitBlade(def.group.children[0],wipers.length,surface,pivot,depth);
        fit?.(0);
        wipers.push({fit,group:def.group,axis:axis.normalize(),rest:def.group.quaternion.clone()});
        const local=pivot.sub(origin),target=wipers.length===1?uniforms.glassWiperPivotA:uniforms.glassWiperPivotB;
        target.value.set(local.dot(u),local.dot(v));
      }
    },
    bindMesh(mesh,root){
      if(disposed)throw Error('Cannot bind a disposed weather-glass surface');
      if(boundMeshes.has(mesh))return;
      root.updateMatrixWorld(true);mesh.updateWorldMatrix(true,false);
      const transform=new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
      const normalMatrix=new THREE.Matrix3().getNormalMatrix(transform);
      const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
      const pp=new Float32Array(pos.count*3),nn=new Float32Array(pos.count*3),p=new THREE.Vector3(),n=new THREE.Vector3();
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(transform);p.toArray(pp,i*3);bounds.expandByPoint(p);
        n.fromBufferAttribute(norm,i).applyMatrix3(normalMatrix).normalize();n.toArray(nn,i*3);
      }
      const attributes={glassPosition:new THREE.BufferAttribute(pp,3),glassSurfaceNormal:new THREE.BufferAttribute(nn,3)};
      const binding={box:new THREE.Box3().setFromBufferAttribute(pos),geometry:mesh.geometry,previousRender:mesh.onBeforeRender,renderOrder:mesh.renderOrder,
        attributes,previousAttributes:{glassPosition:mesh.geometry.getAttribute('glassPosition'),glassSurfaceNormal:mesh.geometry.getAttribute('glassSurfaceNormal')}};
      for(const [name,attribute] of Object.entries(attributes))mesh.geometry.setAttribute(name,attribute);
      uniforms.glassMin.value.copy(bounds.min);uniforms.glassMax.value.copy(bounds.max);
      mesh.renderOrder=2;
      binding.render=function(r,scene,view,...args){
        binding.previousRender.call(this,r,scene,view,...args);
        uniforms.glassRefraction.value=0;
        // No offset is possible on dry glass. Let normal alpha blending transmit
        // the scene and avoid interrupting the render pass for an HDR copy.
        if(disposed||r!==renderer||view!==camera||(!wetness&&!lastRain&&!rememberedRain))return;
        const target=r.getRenderTarget();
        if(target)bufferSize.set(target.width,target.height);else r.getDrawingBufferSize(bufferSize);
        const type=target?.texture.type??THREE.UnsignedByteType;
        const format=target?.texture.format??THREE.RGBAFormat;
        const colorSpace=target?.texture.colorSpace??THREE.NoColorSpace;
        // Three's public cumulative render serial also changes for photo renders
        // and auxiliary views within one RAF. Capture before the first pane;
        // later panes must not copy/refract the already composited cabin glass.
        const serial=r.info?.render?.calls,knownSerial=Number.isFinite(serial);
        if(!knownSerial||copiedRender!==serial||copiedTarget!==target||!sceneCopy||
          sceneCopy.type!==type||sceneCopy.format!==format||sceneCopy.colorSpace!==colorSpace){
          const area=region(uniforms.glassExterior.value,boundMeshes,view,target,bufferSize.x,bufferSize.y);
          if(!sceneCopy||sceneCopy.image.width!==area.z||sceneCopy.image.height!==area.w||sceneCopy.type!==type||sceneCopy.format!==format||sceneCopy.colorSpace!==colorSpace){
            sceneCopy?.dispose();sceneCopy=new THREE.FramebufferTexture(area.z,area.w);
            sceneCopy.name='Cabin pre-glass scene';sceneCopy.type=type;sceneCopy.format=format;sceneCopy.colorSpace=colorSpace;
            sceneCopy.minFilter=sceneCopy.magFilter=THREE.LinearFilter;
          }
          r.copyFramebufferToTexture(sceneCopy,area);copyCount++;
          uniforms.glassRegion.value.copy(area);
          copyBytes+=area.z*area.w*(type===THREE.HalfFloatType?8:type===THREE.FloatType?16:4);
          copiedRender=knownSerial?serial:null;copiedTarget=target;
        }
        uniforms.glassScene.value=sceneCopy;uniforms.glassRefraction.value=1;
      };
      mesh.onBeforeRender=binding.render;boundMeshes.set(mesh,binding);
    },
    update(speed,dt,weather={}){
      const amount=Number.isFinite(weather.weatherAmount)?weather.weatherAmount:0;
      const rain=Number.isFinite(weather.rainIntensity)?weather.rainIntensity:THREE.MathUtils.clamp((amount-.42)/.5,0,1)*(1-(weather.snowBlend||0));
      lastRain=THREE.MathUtils.clamp(rain,0,1);
      // Road water persists long after the rain. Only precipitation replenishes
      // the beads on the glass, and airflow sheds them faster at speed (km/h).
      const seconds=lastRain>wetness?1.2:14/(1+Math.min(Math.abs(speed),120)/50);
      const elapsed=Math.max(dt,0);
      wetness+=(lastRain-wetness)*(1-Math.exp(-elapsed/seconds));
      if(lastRain===0&&wetness<.001)wetness=0;
      uniforms.glassTime.value+=elapsed;
      uniforms.glassRain.value=Math.max(lastRain,rememberedRain*.72);
      uniforms.glassWetness.value=Math.max(wetness,rememberedRain*.85);
      // Integrate flow instead of multiplying the current speed by elapsed
      // time. The latter jumped entire drop rows under late-run braking.
      uniforms.glassRunoff.value+=elapsed*(.39+Math.min(Math.abs(speed),140)*.004);
      if(wipers.length){
        if(drive.advance(elapsed,uniforms.glassRain.value,speed,uniforms.glassWetness.value,this.onWipe))swept.needsUpdate=true;
        wiperAngle=drive.angle;
        for(const wiper of wipers){
          wiper.group.quaternion.copy(wiper.rest).multiply(wiperRotation.setFromAxisAngle(wiper.axis,-wiperAngle));
          wiper.fit?.(wiperAngle);
        }
      }
    },
    get state(){return{rain:lastRain,wetness,wipers:wipers.length,wipersActive:wipers.length>0&&drive.active,wiperMode:drive.mode,wiperCycles:drive.cycles,wiperAngle,wiperMeshAngles:wipers.map(w=>{const q=w.rest.clone().invert().multiply(w.group.quaternion);return 2*Math.atan2(q.x*w.axis.x+q.y*w.axis.y+q.z*w.axis.z,q.w);}),meshCount:boundMeshes.size,shader:'weathered-laminated-glass',refractionCopies:copyCount,refractionCopyBytes:copyBytes,refractionBytes:sceneCopy?sceneCopy.image.width*sceneCopy.image.height*(sceneCopy.type===THREE.HalfFloatType?8:sceneCopy.type===THREE.FloatType?16:4):0,refraction:uniforms.glassRefraction.value, runoff:uniforms.glassRunoff.value,time:uniforms.glassTime.value};}
  };
}
