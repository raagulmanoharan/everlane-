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
  const material=new THREE.MeshPhysicalMaterial({
    name:'Weathered laminated glass',color:0xa4b3bb,metalness:0,roughness:.055,
    transparent:true,opacity:.095,side:THREE.DoubleSide,depthWrite:false,
    envMapIntensity:.9,ior:1.5,specularIntensity:1,forceSinglePass:true
  });
  material.customProgramCacheKey=()=> 'everwild-weather-glass-v8';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute vec3 glassPosition;
      attribute vec3 glassSurfaceNormal;
      varying vec3 vGlassPosition;
      varying vec3 vGlassSurfaceNormal;
    `).replace('#include <begin_vertex>',`#include <begin_vertex>
      vGlassPosition=glassPosition;
      vGlassSurfaceNormal=glassSurfaceNormal;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vGlassPosition;
      varying vec3 vGlassSurfaceNormal;
      uniform sampler2D glassScene;uniform vec2 glassResolution;uniform float glassRefraction;
      uniform vec3 glassMin,glassMax;
      uniform float glassTime,glassRain,glassWetness,glassSpeed,glassSourceDust;
      uniform vec3 glassWiperOrigin,glassWiperU,glassWiperV,glassWiperNormal;
      uniform vec2 glassWiperPivotA,glassWiperPivotB,glassWiperSize,glassWiperRadii,glassWiperBase;
      uniform float glassWiperPhase,glassWiperEnabled;
      float sweptGlass(vec2 p,vec2 pivot,float base,float radius){
        vec2 d=p-pivot;float a=atan(d.y,d.x)-base,r=length(d);
        float region=smoothstep(.28,.32,r)*(1.-smoothstep(radius-.025,radius,r))*smoothstep(-.02,.035,a)*(1.-smoothstep(1.15,1.2,a));
        float crossing=acos(clamp(1.-2.*a/1.1868,-1.,1.));
        float age=min(mod(glassWiperPhase-crossing+6.283185,6.283185),mod(glassWiperPhase-(6.283185-crossing)+6.283185,6.283185));
        float regrowth=smoothstep(.12,2.4,age);
        return mix(1.,mix(.08,.8,regrowth),region);
      }

      float glassHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float glassNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(glassHash(i),glassHash(i+vec2(1,0)),f.x),mix(glassHash(i+vec2(0,1)),glassHash(i+vec2(1,1)),f.x),f.y);}
      // A small persistent bead field, plus gravity-driven larger drops. The
      // amount fades in with precipitation, not merely with overcast skies.
      vec3 glassDrops(vec2 uv,float moving,float scale,float population){
        // Jittered, mostly empty cells at unrelated scales avoid a wallpaper
        // pattern. A long-tailed size distribution leaves a few large beads.
        vec2 grid=uv*vec2(scale,scale*.81);
        grid.y+=glassTime*moving*(.10+glassSpeed*.0007);
        vec2 cell=floor(grid),f=fract(grid)-.5;
        float seed=glassHash(cell+scale);
        vec2 centre=vec2(glassHash(cell+17.3),glassHash(cell+41.9))-.5;
        centre*=.73;
        vec2 d=f-centre;
        float variance=glassHash(cell+81.2);
        d.x*=mix(.8,1.22,variance);
        d.y*=mix(.86,1.15,seed)*(1.-moving*.28);
        // The small narrowing towards the top breaks perfectly oval beads.
        d.x*=1.+clamp(d.y*2.,-.3,.3);
        float radius=.028+pow(seed,3.)*.16;
        float dist=length(d);
        float bead=1.-smoothstep(radius*.15,radius,dist);
        float rim=(1.-smoothstep(radius*.72,radius*1.03,dist))*(1.-bead);
        float trail=(1.-smoothstep(.004,.014,abs(d.x)))*(1.-smoothstep(.025,.25,d.y))*step(0.,d.y)*moving*.13;
        float exists=step(1.-population,glassHash(cell+127.1));
        float footprint=max(length(dFdx(grid)),length(dFdy(grid)));
        return vec3(bead,rim,trail)*exists*(1.-smoothstep(.3,1.,footprint));
      }

    `).replace('#include <color_fragment>',`#include <color_fragment>
      float uploadedDust=clamp(diffuseColor.a/max(opacity,.001),0.,1.)*glassSourceDust;
      vec3 glassExtent=max(glassMax-glassMin,vec3(.01));
      float glassSide=step(abs(vGlassSurfaceNormal.z),abs(vGlassSurfaceNormal.x));
      vec2 glassUV=mix(vGlassPosition.xy,vGlassPosition.zy,glassSide);
      float glassY=(vGlassPosition.y-glassMin.y)/glassExtent.y;
      float glassEdge=pow(1.-smoothstep(.025,.22,glassY),2.)*.85+pow(smoothstep(.83,.99,glassY),2.)*.35;
      float glassMottle=glassNoise(glassUV*27.)*glassNoise(glassUV*6.1+19.);
      float glassSmudge=pow(glassNoise(glassUV*vec2(6.2,18.7)+5.),4.)*.38;
      float glassDirt=clamp(glassEdge*(.4+glassMottle*.7)+glassSmudge,0.,1.);
      // Tiny isolated mineral specks, deliberately sparse across the clear area.
      float glassSpeck=smoothstep(.88,.98,glassNoise(glassUV*320.))*.14;
      vec3 glassBeads=(glassDrops(glassUV,0.,25.,.38)+glassDrops(glassUV+vec2(1.7,6.4),0.,67.,.19)*.38)*glassWetness;
      vec3 glassMoving=glassDrops(glassUV+vec2(3.6,2.1),1.,19.,.23)*glassRain;
      vec3 glassLocal=vGlassPosition-glassWiperOrigin;
      vec2 glassPlane=vec2(dot(glassLocal,glassWiperU),dot(glassLocal,glassWiperV));
      float glassOnWindshield=(1.-smoothstep(.05,.085,abs(dot(glassLocal,glassWiperNormal))))*smoothstep(.55,.75,abs(dot(normalize(vGlassSurfaceNormal),glassWiperNormal)));
      glassOnWindshield*=1.-smoothstep(glassWiperSize.x*.5,glassWiperSize.x*.5+.02,abs(glassPlane.x));
      glassOnWindshield*=1.-smoothstep(glassWiperSize.y*.5,glassWiperSize.y*.5+.02,abs(glassPlane.y));
      float glassCleared=min(sweptGlass(glassPlane,glassWiperPivotA,glassWiperBase.x,glassWiperRadii.x),sweptGlass(glassPlane,glassWiperPivotB,glassWiperBase.y,glassWiperRadii.y));
      float glassWipeMask=mix(1.,glassCleared,glassOnWindshield*glassWiperEnabled);
      // Edge deposits follow the actual windshield frame, including its sides.
      float frameEdge=pow(clamp(max(abs(glassPlane.x)/(glassWiperSize.x*.5),abs(glassPlane.y)/(glassWiperSize.y*.5)),0.,1.),9.);
      glassDirt=clamp(glassDirt+glassOnWindshield*frameEdge*(.25+glassMottle*.5),0.,1.);
      glassBeads*=glassWipeMask;glassMoving*=glassWipeMask;
      float glassHeight=(glassBeads.x+glassMoving.x)*.00028+(glassBeads.z+glassMoving.z)*.00006;
      float glassRim=glassBeads.y+glassMoving.y;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.25,.19),glassDirt*.40);
      diffuseColor.a=clamp(opacity+uploadedDust*.13+glassDirt*.11+glassSpeck+glassRim*.065+glassMoving.z*.055,.0,.5);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+glassDirt*.20+glassSmudge*.25,.025,.29);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 glassQx=dFdx(-vViewPosition),glassQy=dFdy(-vViewPosition);
      vec3 glassRx=cross(glassQy,normal),glassRy=cross(normal,glassQx);
      float glassDet=dot(glassQx,glassRx);
      vec3 glassGradient=sign(glassDet)*(dFdx(glassHeight)*glassRx+dFdy(glassHeight)*glassRy);
      normal=normalize(max(abs(glassDet),1.e-10)*normal-glassGradient);
      // Grazing angles catch the sky while straight-ahead vision stays clear.
      float glassFresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
      diffuseColor.a=min(.57,diffuseColor.a+glassFresnel*.13);
    `).replace('#include <opaque_fragment>',`
      if(glassRefraction>.5){
        vec2 screenUV=gl_FragCoord.xy/glassResolution;
        // One framebuffer copy, no second scene render. Distortion is attached
        // to window-space wear; the dashboard is never given a screen overlay.
        vec2 ripple=vec2(dFdx(glassHeight),dFdy(glassHeight))*1600.;
        ripple+=vec2(sin(glassUV.y*23.),cos(glassUV.x*19.))*.00012;
        ripple=clamp(ripple,vec2(-.003),vec2(.003));
        vec2 fringe=vec2(.65)/glassResolution*(.25+frameEdge+glassRim*.5);
        vec3 transmitted;
        transmitted.r=texture2D(glassScene,clamp(screenUV+ripple+fringe,.001,.999)).r;
        transmitted.g=texture2D(glassScene,clamp(screenUV+ripple,.001,.999)).g;
        transmitted.b=texture2D(glassScene,clamp(screenUV+ripple-fringe,.001,.999)).b;
        float coating=clamp(glassDirt*.22+uploadedDust*.13+glassSpeck+glassRim*.12,.0,.32);
        // The physical specular term already includes dielectric Fresnel.
        // Scaling it by a second tiny coating alpha erased the windshield's
        // sky reflections. Keep the reflected energy and attenuate transmission.
        float reflectance=.04+.96*pow(1.-abs(dot(normal,normalize(vViewPosition))),5.);
        outgoingLight=transmitted*vec3(.965,.985,.976)*(1.-reflectance)*(1.-coating)
          +totalSpecular+totalDiffuse*coating+vec3(.075,.082,.067)*glassDirt;
        diffuseColor.a=1.;
      }
      #include <opaque_fragment>
    `);
  };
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
