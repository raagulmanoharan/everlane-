import {CylinderGeometry,Mesh,Vector3} from 'three';
import {MeshStandardNodeMaterial} from '../render/materials.js';
import {configureLocalView} from '../render/local-view.js';

// In the fitted sedan the eight unshared vertices of the front passenger
// window form two strips. Move down the actual guide rails, clipping the pane
// at the waist instead of translating it through the sheet metal. Leave the
// index intact so the very same glass can later travel with the door hinge.
export function windowPane(geometry,lip) {
  const index=geometry?.index, pos=geometry?.attributes?.position;
  if(!pos||index?.count!==78*3)return null;
  const indices=[...new Set(index.array.slice(70*3,74*3))];
  if(indices.length!==8)return null;
  const v=indices.map(i=>[i,pos.getX(i),pos.getY(i),pos.getZ(i)]);
  const lower=v.filter(p=>p[2]<1.01);
  if(lower.length!==2||!v.every(p=>p[1]<-.58))return null;
  const top=v.filter(p=>p[2]>1.31);
  if(top.length!==2)return null;
  const beads=geometry.attributes.glassPosition;
  const guide=new Vector3(0,1,0),start=new Vector3(),end=new Vector3();
  let last=0;
  return function slide(distance) {
    if(distance===last)return;
    last=distance;
    for(const [i,x,y,z] of v){
      const [,a,b,c]=lower[z<0?0:1];
      // Sample the original bead field above the fixed lower sill. Water
      // rides down with the pane instead of stretching with the triangles.
      const d=y>b?distance:0;
      if(beads)beads.setY(i,y-d+distance);
      if(!d&&y<=b)continue;
      const t=d/(y-b);
      pos.setXYZ(i,x+(a-x)*t,y-d,z+(c-z)*t);
    }
    if(beads)beads.needsUpdate=true;
    pos.needsUpdate=true;
    if(lip){
      lip.visible=distance>.012;
      start.fromBufferAttribute(pos,top[0][0]);end.fromBufferAttribute(pos,top[1][0]);
      lip.position.addVectors(start,end).multiplyScalar(.5);
      lip.scale.y=end.distanceTo(start);
      lip.quaternion.setFromUnitVectors(guide,end.sub(start).normalize());
    }
  };
}

const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function glassTravel(t) {
  // One sticky spot in the regulator, not a looping jiggle.
  return .17*ease((t-.46)/.38)-.04*ease((t-.91)/.16)+.87*ease((t-1.39)/1.48);
}

export function createWindowMemory({cockpit,sound}) {
  const glass=cockpit.cabin.getObjectByName('Weather_Glass');
  // The supplied sheet is infinitely thin. Its ground, greenish upper edge
  // catches the daylight for a moment when it clears the rubber channel.
  const lip=new Mesh(new CylinderGeometry(.003,.003,1,8),
    new MeshStandardNodeMaterial({color:0x9bc9bf,roughness:.16,metalness:.1,emissive:0x9bb9ae,emissiveIntensity:.15}));
  lip.name='Polished glass edge';lip.visible=false;
  configureLocalView(lip);
  const pane=windowPane(glass?.geometry,lip);
  if(pane)glass.add(lip);
  const finalHold=40,closeSpeed=.42;
  let age=-1,open=0,closing=false,final=false;
  return {
    play(event){
      if(!event.physical||age>=0||!pane)return false;
      final=event.final;age=event.offset||0;closing=final&&age>finalHold;
      open=closing?Math.max(0,1-(age-finalHold)*closeSpeed):glassTravel(age);
      if(closing&&!open)age=-1;
      return true;
    },
    update(frame,boarding,decline) {
      const {dt,speed,rain}=frame;
      if(age>=0){
        const previous=age;age+=dt;
        if(boarding||age>(final?finalHold:29))closing=true;
        if(!closing){
          if(previous<.46&&age>=.46)sound.foley('window');
          open=glassTravel(age);
        }else{
          open=Math.max(0,open-dt*(boarding?1.7:closeSpeed));
          if(!open)age=-1;
        }
        pane?.(open*.116);
      }
      sound.mix({window:open,sea:open*ease((age-.5)/1.15),speed:Math.abs(speed)*3.6,rain,decline});
    },
    get state(){return {age,open,final,glass:!!pane};},
    reset(){age=-1;open=0;closing=final=false;pane?.(0);},
    dispose(){pane?.(0);lip.removeFromParent();lip.geometry.dispose();lip.material.dispose();}
  };
}
