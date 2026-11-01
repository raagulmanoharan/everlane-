import * as THREE from 'three';
import {HEADLAMP_PROFILE} from './headlamps.js';

/** One fixed particle buffer. Dust is visible only where a real nearby light catches it. */
export function createLightDust(scene){
  const count=640,positions=new Float32Array(count*3),seeds=new Float32Array(count);let seed=0x5ead1234;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<count;i++){positions.set([random()*40,random()*16,random()*40],i*3);seeds[i]=random();}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('dustSeed',new THREE.BufferAttribute(seeds,1));
  const slots=8;
  const uniforms={eye:{value:new THREE.Vector3()},dustTime:{value:0},windStrength:{value:0},windOffset:{value:new THREE.Vector3()},dustAmount:{value:0},fogDensity:{value:.02},headOrigin:{value:[new THREE.Vector3(),new THREE.Vector3()]},headDirection:{value:[new THREE.Vector3(0,0,-1),new THREE.Vector3(0,0,-1)]},headCosines:{value:new THREE.Vector2(Math.cos(HEADLAMP_PROFILE.coneAngle),Math.cos(HEADLAMP_PROFILE.coneAngle*(1-HEADLAMP_PROFILE.penumbra)))},headRange:{value:HEADLAMP_PROFILE.range},headStrength:{value:0},sourcePosition:{value:Array.from({length:slots},()=>new THREE.Vector3())},sourceColor:{value:Array.from({length:slots},()=>new THREE.Color(0))},sourceDirection:{value:Array.from({length:slots},()=>new THREE.Vector3())},sourcePower:{value:new Float32Array(slots)},sourceCone:{value:new Float32Array(slots)}};
  const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:`attribute float dustSeed;uniform vec3 eye,headOrigin[2],headDirection[2];uniform vec2 headCosines;uniform vec3 windOffset;uniform float windStrength;uniform float dustTime,dustAmount,headStrength,headRange,fogDensity;
      uniform vec3 sourcePosition[8],sourceColor[8],sourceDirection[8];uniform float sourcePower[8],sourceCone[8];varying vec3 dustColor;varying float dustOpacity;
      void main(){
        vec3 drift=windOffset+vec3(sin(dustTime*.4+dustSeed*61.)*(.25+windStrength*.4),-dustTime*.025,sin(dustTime*.21+dustSeed*13.)*.25);
        vec3 p=mod(position+drift-eye+vec3(20.,8.,20.),vec3(40.,16.,40.))-vec3(20.,8.,20.)+eye;
        float distance=length(p-eye),edge=(1.-smoothstep(14.,20.,distance))*(1.-smoothstep(6.,8.,abs(p.y-eye.y)));vec3 light=vec3(0.);
        for(int i=0;i<8;i++){
          // Empty slots cannot contribute; avoid their cone and distance work.
          if(sourcePower[i]<=0.)continue;
          vec3 q=p-sourcePosition[i];float d2=max(dot(q,q),.7);float lightDistance=sqrt(d2);if(lightDistance>=26.)continue;float cone=1.;
          if(sourceCone[i]>0.)cone=smoothstep(sourceCone[i],min(.999,sourceCone[i]+.2),dot(normalize(q),sourceDirection[i]));
          light+=sourceColor[i]*min(2.,sourcePower[i]/d2*.035)*cone*(1.-smoothstep(18.,26.,lightDistance));
        }
        if(headStrength>0.)for(int i=0;i<2;i++){
          vec3 q=p-headOrigin[i];float d=max(length(q),.001),axial=dot(q,headDirection[i]);
          float cone=smoothstep(headCosines.x,headCosines.y,axial/d)*smoothstep(.015,.18,axial);
          float attenuation=pow(1.-pow(clamp(d/headRange,0.,1.),4.),2.)/(1.+d*d*.012);
          light+=vec3(1.,.78,.48)*headStrength*.5*cone*attenuation;
        }
        dustColor=min(light,vec3(1.8));dustOpacity=dustAmount*edge*smoothstep(1.8,3.8,distance)*exp(-pow(distance*fogDensity,2.))*(.35+dustSeed*.45);
        vec4 view=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;gl_PointSize=clamp((18.+dustSeed*12.)/max(1.,-view.z),.7,2.6);
      }`,
    fragmentShader:`varying vec3 dustColor;varying float dustOpacity;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float soft=exp(-r*r*4.)*(1.-smoothstep(.65,1.,r));gl_FragColor=vec4(dustColor,dustOpacity*soft);}`});
  const points=new THREE.Points(geometry,material);points.name='Light-caught airborne dust';points.frustumCulled=false;points.renderOrder=2;scene.add(points);
  let enabled=true,lastTime=null;
  const ordered=[],cameraPosition=new THREE.Vector3();
  const nearestFirst=(a,b)=>a.position.distanceToSquared(cameraPosition)-b.position.distanceToSquared(cameraPosition);
  return {set enabled(value){enabled=!!value;points.visible=enabled;},get enabled(){return enabled;},
    update(camera,state,sources,beams,headStrength){
      const seconds=lastTime===null?0:THREE.MathUtils.clamp((state.elapsed||0)-lastTime,0,.25);lastTime=state.elapsed||0;
      const wind=THREE.MathUtils.clamp(state.wind??.3,0,1);uniforms.windStrength.value=wind;
      uniforms.windOffset.value.x+=seconds*(.09+wind*2.8);uniforms.windOffset.value.z+=seconds*(.035+wind*.8);
      uniforms.eye.value.copy(camera.position);uniforms.dustTime.value=state.elapsed||0;
      uniforms.dustAmount.value=enabled?(1-THREE.MathUtils.smoothstep(state.daylight??1,.08,.5))*(.4-(state.weatherAmount||0)*.16):0;
      uniforms.fogDensity.value=state.fogDensity||.02;uniforms.headStrength.value=headStrength;
      for(let i=0;i<2;i++){uniforms.headOrigin.value[i].copy(beams[i].origin);uniforms.headDirection.value[i].copy(beams[i].direction);}
      ordered.length=0;cameraPosition.copy(camera.position);
      // Visible particles lie within 20 m of the eye, and sources contribute
      // only within 26 m of a particle. Beyond 46 m their contribution is zero.
      for(const light of sources)if(light.decay!==0&&light.intensity>1&&light.position.distanceToSquared(cameraPosition)<=46*46)ordered.push(light);
      ordered.sort(nearestFirst);
      for(let i=0;i<slots;i++){const l=ordered[i];uniforms.sourcePower.value[i]=l?.intensity||0;if(!l)continue;uniforms.sourcePosition.value[i].copy(l.position);uniforms.sourceColor.value[i].copy(l.color);uniforms.sourceCone.value[i]=l.isSpotLight?Math.cos(l.angle):0;if(l.isSpotLight)uniforms.sourceDirection.value[i].subVectors(l.target.position,l.position).normalize();}
      // The additive particles cannot affect the image without dust or light.
      points.visible=enabled&&uniforms.dustAmount.value>0&&(ordered.length>0||headStrength>0);
    },
    get state(){return{enabled,capacity:count,drawCalls:points.visible?1:0,amount:uniforms.dustAmount.value,sourceSlots:slots,headOrigins:uniforms.headOrigin.value.map(p=>p.toArray()),depthTest:true,wind:uniforms.windStrength.value};},
    dispose(){scene.remove(points);geometry.dispose();material.dispose();}};
}

/** Static lens imperfections; a shared mask, never a time-random screen overlay. */
export function createLensDustTexture(){
  const size=256,data=new Uint8Array(size*size);let seed=0xc01d9876;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<380;i++){
    const x=random()*size,y=random()*size,r=i<18?3+random()*7:.45+random()*1.4,stretch=i<18?1.8:1,power=i<18?.13:.12+random()*.65;
    for(let yy=Math.max(0,Math.floor(y-r*3));yy<Math.min(size,Math.ceil(y+r*3));yy++)for(let xx=Math.max(0,Math.floor(x-r*3*stretch));xx<Math.min(size,Math.ceil(x+r*3*stretch));xx++){
      const d=((xx-x)/(r*stretch))**2+((yy-y)/r)**2;
      data[yy*size+xx]=Math.min(255,data[yy*size+xx]+Math.round(255*power*Math.exp(-d*2.5)));
    }
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RedFormat);texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;return texture;
}
