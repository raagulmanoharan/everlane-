import * as THREE from 'three';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {configureLocalView} from './render/local-view.js';

// Notes on the back leaf. Accept both survey IDs and local names. The pages
// belong to the driver, not a task list, and never track a completion state.
const entries=[
  [/meridian|observatory/i,'North Meridian','Eleven years off the mains.','Still carrying the fuse key.'],
  [/keeper|quay|wharf|harbou?r|lighthouse|lantern/i,'Lantern Wharf','Oil the gate hinge again.','Salt gets into everything.'],
  [/bath|lido/i,'Blue Hour Baths','The deep end fills first.','Leave the pump key here.'],
  [/orchard|picture|cinema/i,'Orchard Picture Field','Tie down the loose cable','on the last speaker post.'],
  [/stillwater|reservoir|gauge/i,'Stillwater','Copy the high-water mark','before the tide turns.'],
  [/relay/i,'Hollow Relay','The cabinet latch sticks.','Lift the door a little.'],
  [/departure/i,'Departure Court','Clock still reads 2.17.','Keep the old mechanism.'],
  [/crossing|underpass/i,'Return Crossing','Clear the downhill grate','before the next shower.'],
  [/garden|conservatory/i,'Morrow Winter Garden','The glass on the west side','rattles in a north wind.'],
  [/grove|forest/i,'Woodland road','Check the low branches','where the buses turned.'],
  [/crosstown|alder/i,'Crosstown Hill','Sweep the school steps.','The leaves pile up there.'],
  [/coast|shore|sound|sea/i,'Coast road','Watch the lower bends','when the tide comes in.'],
  [/high|ridge|pass|summit/i,'High road','Slow by the cutting.','Small stones after rain.'],
  [/.*/,'On the way home','Bring the spare bulb back','for the porch light.']
];

function writeSpread(canvas,entry){
  const c=canvas.getContext('2d');
  const fill=(ink,x,y,w,h)=>{c.fillStyle=ink;c.fillRect(x,y,w,h);};
  const print=(line,x,y,size,ink='#33493f')=>{
    c.font='bold '+size+'px sans-serif';c.fillStyle=ink;c.fillText(line,x,y,910-x);
  };
  function pen(line,x,y,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    c.font='italic 65px "Bradley Hand", "Segoe Print", "Liberation Serif", serif';
    c.fillStyle='#263f53';c.fillText(line,0,0,941-x);c.restore();
  }
  fill('#553d2a',0,0,1024,1024);
  for(const top of [22,518]){
    fill('#ac9570',18,top,988,488);
    fill('#c4b596',21,top,982,484);
    fill('#e4d8b9',25,top,974,479);
    fill('#99503a77',86,top+13,3,450);
    for(let y=top+94;y<top+468;y+=88)fill('#677b784f',48,y,918,2);
  }
  print('MERE COUNTY',109,98,52);print('VOL. III',704,98,43);
  print('NIGHT PATROL',110,186,44,'#8a503a');
  pen('Spare keys in the glove box.',109,274,-.017);
  pen('Roads after rain. Clear the drains.',116,363,-.011);
  pen('Leave the quay light on for six.',112,448,-.018);
  print('EW 417     /     FERRY HANDOVER',108,593,38);
  pen('Last boat away. All signed out.',110,681,-.012);
  print(entry[1].toUpperCase(),110,772,43,'#8a503a');
  pen(entry[2],110,865,-.017);pen(entry[3],115,954,-.018);
  for(let i=0;i<760;i++)fill(i%2?'#76653d1a':'#fff3cc29',23+(i*857)%965,24+(i*303)%972,2+i%7,1+i%2);
  // Faint ring left by a steel flask. Keep it away from the reading column.
  for(let n=0;n<3;n++){
    c.strokeStyle='#7a4f2226';c.lineWidth=1+n*2;
    c.beginPath();c.arc(902,742,141+n*2,1.25+n*.27,4.83+n*.1);c.stroke();
  }
  for(let i=0;i<15;i++){
    fill('#4128100e',25,468+i*2,974,47-i*2);
    fill('#4128100c',25,514,974,42-i*2);
  }
  for(let x=123;x<965;x+=155){
    fill('#4c3b24',x-6,480,26,69);
    fill('#b5a684',x,484,12,61);fill('#f5e2bd',x+3,485,4,55);
  }
}

function makeBook(cabin){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  // Same 145 mm notebook as the stowed cover, opened on its long hinge.
  const geometry=new THREE.BoxGeometry(.145,.149,.011,2,36,1);
  const {position,uv,normal}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const y=Math.abs(position.getY(i));
    if(normal.getZ(i)<.99)uv.setXY(i,.008,.1);
    position.setZ(i,position.getZ(i)+y*.04-.003*Math.exp(-y*140));
  }
  geometry.computeVertexNormals();
  // A little warm bounce keeps the ink legible at night without another light.
  const page=new THREE.Mesh(geometry,new MeshStandardNodeMaterial({
    name:'Cloth-bound duty book',map,roughness:.94,emissiveMap:map,emissive:0xffecd5,emissiveIntensity:.54
  }));
  page.name='Maintenance log, volume III';configureLocalView(page);cabin.add(page);
  return page;
}

export function createDutyLog(cabin,dashboard,coverVertices,hit){
  let page,entry,time=0;
  function stow(){
    if(page)page.visible=false;
    dashboard.geometry.setDrawRange(0,Infinity);
    hit.position.set(-.257,.885,-.773);hit.rotation.set(-.26,0,0);hit.scale.y=1;
  }
  stow();
  function advance(dt){
    if(!page?.visible||time===1)return;
    time=Math.min(1,time+dt/.48);
    const u=THREE.MathUtils.smoothstep(time,0,1);
    // Pull clear of the glove box, then lift over the near rim. The spread
    // stays in car space while the driver looks around.
    const clearBadge=THREE.MathUtils.smoothstep(u,0,.5)*(1-THREE.MathUtils.smoothstep(u,.55,.96));
    page.position.set(-.257+.647*u, .886+.314*u, -.773+.466*u+.069*Math.sin(Math.PI*u)+.095*clearBadge);
    page.rotation.set(-.26-.09*u,.053*u,-.036*u);
    page.scale.y=.5+.5*u;
    hit.position.copy(page.position);hit.quaternion.copy(page.quaternion);hit.scale.y=2*page.scale.y;
  }
  function open(placeName){
    const next=entries.find(([pattern])=>pattern.test(placeName||''));
    if(!page)page=makeBook(cabin);
    if(entry!==next){
      writeSpread(page.material.map.image,next);
      page.material.map.needsUpdate=true;entry=next;
    }
    time=0;page.visible=true;
    // First vertices of the existing dashboard batch are its stowed cover.
    dashboard.geometry.setDrawRange(coverVertices,Infinity);
    advance(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? .48 : 0);
  }
  return {stow,open,advance,get isOpen(){return !!page?.visible;}};
}
