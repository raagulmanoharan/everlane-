import * as THREE from 'three';
import {hillHash as hash} from './sad-hill-layout.js';

export function buildSadHillTribute(t,grave,wood,ground){
 const {add,material,ownTexture,root}=t;
 const timber=material({map:wood.map,normalMap:wood.normalMap,normalScale:wood.normalScale.clone(),roughnessMap:wood.roughnessMap,color:0xe8e6dd,roughness:.95,defines:{PERSISTENT_SCENERY:1}});timber.userData.preserveUv=true;
 timber.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float bareWood=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=clamp(mix(diffuseColor.rgb,vec3(bareWood),.65)*2.45+vec3(.016),vec3(0.),vec3(.72));`);};
 timber.customProgramCacheKey=()=> 'sad-hill-tribute-bare-wood-v1';
 const x=grave.x+Math.sin(grave.angle)*.84,z=grave.z+Math.cos(grave.angle)*.84,y=ground(x,z)-.035;
 const angle=grave.angle+Math.PI,q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.018,angle,-.045));
 const pose=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(1,1,1));
 const post=new THREE.BoxGeometry(.22,1.48,.13);post.translate(0,.65,-.055);
 const pu=post.attributes.uv,pv=post.attributes.position;
 for(let i=0;i<pv.count;i++)pu.setXY(i,.28+pv.getX(i)*.12,.12+(pv.getY(i)+.09)*.48);
 post.applyMatrix4(pose);add(post,timber);
 const shape=new THREE.Shape(),outline=[[-.71,-.13],[-.63,-.23],[.63,-.21],[.72,-.14],[.69,.16],[.58,.23],[.29,.205],[.245,.174],[.21,.208],[-.12,.22],[-.29,.20],[-.60,.21],[-.72,.12]];
 shape.moveTo(...outline[0]);for(const p of outline.slice(1))shape.lineTo(...p);shape.closePath();
 const plank=new THREE.ExtrudeGeometry(shape,{depth:.058,bevelEnabled:true,bevelSegments:1,bevelSize:.009,bevelThickness:.006,steps:1});
 const a=plank.attributes.position,u=plank.attributes.uv;
 for(let i=0;i<a.count;i++)u.setXY(i,.31+a.getY(i)*.12,.12+(a.getX(i)+.72)*.50);
 plank.translate(0,1.015,.015);plank.applyMatrix4(pose);add(plank,timber);

 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=384;const c=canvas.getContext('2d');
 c.fillStyle='#ffffff';c.textAlign='center';c.textBaseline='middle';
 const paint=(text,y,size,seed)=>{
  const advance=880/text.length;c.font=`900 ${size}px Arial`;
  for(let i=0;i<text.length;i++){c.save();c.translate(72+(i+.5)*advance,y+(hash(i+seed)-.5)*10);c.rotate((hash(i+seed+33)-.5)*.09);c.scale(.85+hash(i+seed+19)*.17,.96+hash(i+seed+7)*.12);c.fillText(text[i],0,0,advance*.97);c.restore();}
 };
 paint('ARCH STANTON',116,94,17);paint('3 FEBRUARY 1862',263,79,73);
 // Fine loss of paint follows the timber grain; the inscription stays legible.
 c.globalCompositeOperation='destination-out';
 for(let i=0;i<600;i++){c.globalAlpha=.12+hash(i+281)*.4;c.fillRect(hash(i)*1024,hash(i+43)*384,1+hash(i+91)*15,.3+hash(i+177)*1.7);}
 c.globalAlpha=1;c.globalCompositeOperation='source-over';
 const texture=ownTexture(new THREE.CanvasTexture(canvas));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
 const ink=material({map:texture,color:0x171610,roughness:.97,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,defines:{PERSISTENT_SCENERY:1}});ink.userData.preserveUv=true;
 const face=new THREE.PlaneGeometry(1.31,.40);face.translate(0,1.015,.081);face.applyMatrix4(pose);add(face,ink);
 root.userData.sadHillTribute={graveId:grave.id,text:'ARCH STANTON',date:'3 FEBRUARY 1862',x,y,z,angle};
}
