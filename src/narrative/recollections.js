// Two local images. No scene capture, video, lights or additional passes.
import {CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {abs,cameraPosition,float,floor,length,max,mix,modelWorldMatrixInverse,positionLocal,
  sin,smoothstep,uniform,vec2,vec3,vec4} from 'three/tsl';
import {surfaceNoise} from '../render/terrain-sampling.js';
import {sitePoint} from '../authored-sites.js';
import {roadStation} from './turnouts.js';

// The pool is still empty. A wet hollow in the apron sees an earlier
// summer across it. Intersect the reflected viewing ray with the far rail
// for correct parallax even when the car or camera is moving.
export function summer(plan){
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false});
  const geometry=new PlaneGeometry(13.6,10.4).rotateX(-Math.PI/2).translate(0,0,-39.5);
  const mesh=new Mesh(geometry,material),amount=uniform(0),clock=uniform(0);
  mesh.name='Blue Hour · afternoon in the rain';
  mesh.position.set(plan.x,plan.y+.06,plan.z);mesh.rotation.y=plan.angle;
  const p=positionLocal.xz,eye=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz;
  const forward=p.y.sub(eye.z),t=float(-12).sub(p.y).div(max(.2,forward));
  const surface=surfaceNoise(p.mul(4.2));
  const wind=sin(p.y.mul(24).add(sin(p.x.mul(3))).add(clock.mul(3)));
  const hit=vec2(p.x.add(p.x.sub(eye.x).mul(t)),eye.y.mul(t)).add(vec2(surface.mul(.092),wind.mul(.06)));
  // The old pool deck has fixed sockets. Leave one empty. Each canvas
  // has its own tilt, width and sag, independent of time and camera.
  const bay=floor(hit.x.add(1.25).div(7));
  const phase=sin(bay.mul(2.32).add(1.2)),tilt=sin(bay.mul(1.78).sub(.36));
  const local=hit.x.sub(bay.mul(7).add(2.25)).add(phase.mul(.57));
  const dx=abs(local).mul(tilt.mul(.13).add(1.28));
  const y=hit.y.add(phase.mul(.23)).add(tilt.mul(.15).mul(local));
  const top=float(3.19).sub(dx.mul(.21)).sub(dx.mul(dx).mul(.067));
  const hem=sin(dx.mul(9)).mul(.048).add(2.21);
  const warm=vec3(.45,.29,.058),cream=vec3(.53,.48,.30);
  const rib=sin(dx.mul(6).div(float(3.24).sub(y).max(.50)));
  const cloth=mix(warm,cream,smoothstep(.13,.61,rib)).mul(tilt.mul(.16).add(.92));
  const canvas=smoothstep(.05,.8,abs(bay.sub(1)));
  const silk=smoothstep(-.05,.055,y.sub(hem))
    .mul(float(1).sub(smoothstep(0,.14,y.sub(top)))).mul(canvas);
  const pole=float(1).sub(smoothstep(.033,.095,dx)).mul(float(1).sub(smoothstep(2.3,2.5,y))).mul(canvas);
  const tiles=mix(vec3(.024,.081,.098),vec3(.076,.12,.135),smoothstep(.7,1.36,hit.y));
  const gold=length(hit.sub(vec2(-6.2,4.2)));
  const sun=float(1).sub(smoothstep(.2,3.6,gold));
  const shine=vec3(.52,.36,.16).mul(sun.pow(3)).add(surface.mul(.018)).add(wind.mul(.011));
  const border=length(p.sub(vec2(0,-39.5)).div(vec2(6.8,5.2))).add(surfaceNoise(p.mul(.73)).mul(.33));
  // Keep the cracked apron legible under the sky. Only the sun and
  // fabric should briefly stand out on the wet concrete.
  const patches=surfaceNoise(p.mul(1.8).add(.48)).mul(.48).add(.77);
  const sheen=mix(float(.46),float(.80),max(silk,sun)).mul(patches);
  material.colorNode=mix(mix(tiles,vec3(.34,.28,.17),pole),cloth,silk).add(shine);
  material.opacityNode=amount.mul(sheen).mul(float(1).sub(smoothstep(.70,1,border))).mul(smoothstep(.2,3,forward));
  return {mesh,update(age,strength){clock.value=age;amount.value=strength;mesh.visible=strength>.001;},
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}

// Project the stored approach to one real county road from the passenger
// side of the sedan. The station tape exists only while painting this still.
export function roadView(county,memories){
  for(let i=memories.length-1;i>=0;i--){
    const entry=memories[i];
    if(!Number.isFinite(entry.x)||!Number.isFinite(entry.z)||!entry.direction)continue;
    const q=county.nearest(entry.x,entry.z,{radius:10});
    if(!q||q.edge!==entry.road||q.distance>q.width*.5+3.25)continue;
    const road=q.road,index=q.index-road.start,direction=entry.direction;
    if(road.count<10)continue;
    // At the very start or end of a chart take a few stations back so
    // that even a memory of a stop looks down the same stretch of road.
    const start=direction>0?Math.max(1,Math.min(index,road.count-9)):Math.max(8,Math.min(index,road.count-2));
    const p=roadStation(county,q.edge,start,direction,Math.min(1.72,q.width*.25)+.39);
    if(!p)continue;
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw),emulsion=[];
    for(let j=1;j<=28;j++){
      const r=roadStation(county,q.edge,start+direction*j,direction);
      if(!r)break;
      const dx=r.x-p.x,dz=r.z-p.z,depth=-dx*s-dz*c;
      if(depth<2)break;
      const scale=197/depth,x=192+(dx*c-dz*s)*scale,y=92+(p.y+1.28-r.y)*scale;
      emulsion.push({x,y,scale,half:q.width*scale*.5});
    }
    if(emulsion.length>=4)return {road:q.edge,weather:entry.weather,emulsion};
  }
  return null;
}

function negative(view){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=192;
  const c=canvas.getContext?.('2d');
  if(!c)return null;
  const rain=/rain|storm|mist/i.test(view.weather||'');
  const sky=c.createLinearGradient(0,0,0,107);
  sky.addColorStop(0,rain?'#777d80':'#a8aca4');sky.addColorStop(1,'#ded6bc');
  c.fillStyle=sky;c.fillRect(0,0,384,192);
  function line(points,colour){
    c.beginPath();for(const p of points)c.lineTo(...p);
    c.closePath();c.fillStyle=colour;c.fill();
  }
  for(let n=0;n<3;n++){
    const ridge=[[0,192]];
    for(let x=0;x<=388;x+=2)ridge.push([x,55+n*14+Math.sin(x*.025-n)*11+Math.sin(x*.114)*1.8]);
    line([...ridge,[388,192]],['#89908c','#6d776f','#535d50'][n]);
  }
  const road=view.emulsion;
  // Extend the nearest section below the dashboard. The rest follows
  // the measured road width, gradient and bends.
  const first=road[0];
  road.unshift({x:192+4.6*(first.x-192),y:223,half:first.half*4.6,scale:first.scale*4.6});
  function edge(a,j,h=0){return [a.x+a.half*j,a.y-a.scale*h];}
  for(let i=road.length-1;i>0;i--){
    const b=road[i],a=road[i-1];
    const strip=(u,v,h,k,col)=>line([edge(a,u,h),edge(b,u,h),edge(b,v,k),edge(a,v,k)],col);
    strip(-1.12,1.12,0,0,'#837d6e');strip(-1,1,0,0,rain?'#51575b':'#555957');
    if(i%2)strip(-.018,.018,0,0,'#c0ad72');
    for(const side of [-1,1]){
      strip(.93*side,.956*side,0,0,'#afa896');
      if(rain)strip(.37*side,.63*side,0,0,'#59605f');
      const x=b.x+b.half*1.49*side,y=b.y,h=b.scale*(6+2*Math.sin(i*6.52));
      line([[x,y-h],[x-h*.25,y],[x+h*.25,y]],'#424d42');
      strip(1.035*side,1.035*side,.54,.8,'#928e7d');
      c.fillStyle='#595949';c.fillRect(b.x+side*b.half*1.045,b.y-.91*b.scale,.14*b.scale,.91*b.scale);
    }
  }
  const fog=c.createLinearGradient(0,55,0,142);
  fog.addColorStop(0,'#e6debf00');fog.addColorStop(.47,'#e6debf7e');fog.addColorStop(1,'#e6debf00');
  c.fillStyle=fog;c.fillRect(0,55,384,96);
  line([[0,0],[23,0],[50,140],[67,175],[0,188]],'#343c3c');
  line([[0,149],[67,161],[260,152],[384,155],[384,192],[0,192]],'#343939');
  line([[0,178],[138,165],[295,165],[384,170],[384,192],[0,192]],'#232b2b');
  for(let i=0;i<1200;i++){
    c.fillStyle=i%2?'#151d1915':'#fff6d813';
    c.fillRect((i*733.728)%384,(i*i*.1161)%192,1,1);
  }
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return map;
}

export function screening(county,plan,memories){
  const view=roadView(county,memories);
  if(!view)return null;
  const map=negative(view);
  if(!map&&typeof document!=='undefined')return null;
  const material=new MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:0});
  const geometry=new PlaneGeometry(80.8,40.1),mesh=new Mesh(geometry,material);
  const p=sitePoint(plan,0,81.31);
  mesh.name='Orchard · passenger side';
  mesh.position.set(p.x,plan.y+22.62,p.z);mesh.rotation.y=plan.angle+Math.PI;
  return {mesh,road:view.road,update(age,strength){
    material.opacity=strength*(1-.039*Math.sin(age*51));mesh.visible=strength>.001;},
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();map?.dispose();}};
}
