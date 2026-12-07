import {Group,Mesh,MeshBasicMaterial,SphereGeometry} from 'three';

const seconds=2.2;
// The two barely visible glows occupy the shoulder of the actual lower road.
// No forward lighting, collider, billboard or screen-space camera effect.
export function amberLightPose(under,direction,t){
 const u=Math.max(0,Math.min(1,t/seconds)),shoulder=5.15;
 const x=under.x+(direction<0?-1:1)*(17.5+u*4.4),norm=t/seconds;
 const opacity=norm<0||norm>=1?0:Math.min(1,norm/.15,(1-norm)/.35)*.88;
 return {x,y:under.y+.68,z:under.z+shoulder,opacity};
}
export function createSecondBellLights(scene,under){
 const group=new Group(),geometry=new SphereGeometry(.085,6,4);
 const material=new MeshBasicMaterial({color:0xe3a34f,transparent:true,opacity:0,depthTest:true,depthWrite:false,fog:true,toneMapped:true});
 for(const z of [-.54,.54]){const point=new Mesh(geometry,material);point.position.z=z;group.add(point);}
 group.visible=false;group.name='Second Bell afterimage';scene.add(group);
 let time=Infinity,dir=-1;
 return {
  play(direction){time=0;dir=direction;},
  update(dt){
   if(!Number.isFinite(time))return;time+=Math.max(0,Math.min(.1,dt));
   const pose=amberLightPose(under,dir,time);
   if(time>=seconds){time=Infinity;group.visible=false;return;}
   group.position.set(pose.x,pose.y,pose.z);material.opacity=pose.opacity;group.visible=pose.opacity>0;
  },
  dispose(){group.removeFromParent();geometry.dispose();material.dispose();},
  get active(){return group.visible;},
 };
}
