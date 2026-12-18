import * as THREE from 'three';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {coastX} from './county-coast.js';
import {createDutyLog} from './caretaker-log.js';

const {clamp,smoothstep}=THREE.MathUtils;
const pass=[8,8,448,608],dial=[528,8,464,168],log=[528,206,464,294],map=[8,648,806,340];
const strap=[844,531,92,457];

// One immutable print sheet. Leave a white square for solid-colour vertices.
function printSheet(){
  const paper=document.createElement('canvas');paper.width=paper.height=1024;
  const c=paper.getContext('2d');
  const rect=(ink,...area)=>{c.fillStyle=ink;c.fillRect(...area);};
  function line(ink,width,...points){
    c.strokeStyle=ink;c.lineWidth=width;c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  function label(s,x,y,px,ink='#283930',w=408){
    c.fillStyle=ink;c.font='bold '+px+'px sans-serif';c.textAlign='center';c.fillText(s,x,y,w);
  }
  rect('white',0,0,1024,1024);
  rect('#cabb9a',...pass);rect('#e1d6b9',17,17,430,590);
  const green='#284740',cream='#eee4c9';
  rect(green,30,34,404,62);label('MERE COUNTY',232,82,47,cream);
  label('Facilities & Maintenance',232,143,34);
  // The same eclipse and shoreline are stamped on the duty book.
  function seal(x,y,r){
    c.save();c.translate(x,y);c.scale(r/82,r/82);
    c.beginPath();c.arc(0,0,82,0,2*Math.PI);c.fillStyle=green;c.fill();
    c.strokeStyle=cream;c.lineWidth=3;c.beginPath();c.arc(0,0,73,0,2*Math.PI);c.stroke();
    c.beginPath();c.arc(9,-24,25,0,2*Math.PI);c.fillStyle=cream;c.fill();
    c.beginPath();c.arc(21,-33,23,0,2*Math.PI);c.fillStyle=green;c.fill();
    line(cream,6,-59,13,-25,3,-3,12,30,2,59,10);
    for(let i=0;i<3;i++)line(cream,4,-50+i*11,23+i*11,50-i*11,23+i*11);
    c.restore();
  }
  seal(232,250,84);
  label('NIGHT',232,409,66);label('CARETAKER',232,485,72);
  line('#a2523d',6,37,517,427,517);
  label('Nº  0417      /      FIELD  STAFF',232,566,27,'#6d5d4a');
  rect('#724432',...strap);
  for(let i=0;i<92;i+=5)rect(i%2?'#4e3025':'#845540',844+i,531,2,457);
  for(let i=0;i<45;i++)for(const x of [852,925])rect('#bb906b',x,531+i*10,2,6);
  // Mechanical scale, tuning needle and worn enamel legends.
  rect('#413c31',...dial);rect('#b19d68',536,18,448,75);
  for(let i=0;i<49;i++)rect('#473427',548+8.8*i,25,3,i%4?17:40);
  rect('#a63f22',749,21,5,68);label('VHF    ·    COUNTY   4',760,148,38,'#c3b693');
  rect('#685341',...log);rect('#d2c5a1',554,232,412,244);seal(756,299,47);
  label('MAINTENANCE  LOG',756,394,34);
  label('EW  417      /      VOL.  III',756,443,24,'#705746');

  // Folded coastal survey, from the same shoreline used by the playable map.
  rect('#d2c8a8',...map);c.save();c.beginPath();c.rect(...map);c.clip();
  c.translate(map[0],map[1]);c.beginPath();c.moveTo(0,0);
  for(let i=0;i<=340;i++)c.lineTo(181+(coastX(-63000+i*60)+28100)*.034,i);
  c.lineTo(0,340);c.fillStyle='#779496';c.fill();
  for(let i=0;i<24;i++){
    const y=i*40;
    line('#958e744f',1,y,0,y,340);line('#958e744f',1,0,y,806,y);
    c.beginPath();c.strokeStyle='#898c6d';c.ellipse(565,207,12+i*11,6+i*7,-.45,0,Math.PI*2);c.stroke();
  }
  for(const path of [[352,0,345,60,280,102,319,157,306,223,392,341],[280,102,409,137,515,91,643,124,752,40,805,44],[306,223,474,273,588,249,769,282]]){
    line('#f0deba',9,...path);line('#b36148',4,...path);
  }
  rect('#e2d5b6',507,20,273,48);label('MERE COUNTY',644,56,33);
  label('Lantern Wharf',246,85,18);label('Northshore',487,302,18);
  for(const x of [200,406,615]){rect('#66513855',x,0,6,340);rect('#ffefc7',x+6,0,3,340);}
  c.restore();
  // Small abrasion marks in the laminate, stable across loads.
  for(let i=1;i<=450;i++)rect(i%2?'#704e342a':'#fffae02b',13+i*197%438,10+i*347%600,2+i%13,1+i%3);
  const texture=new THREE.CanvasTexture(paper);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// Every millimetre-scale part except the three independent pivots shares a
// single static draw. No shadow casters, lights or external texture requests.
function parts(cabin,material){
  const pieces=[],half=Math.PI/2;
  function piece(g,ink,x,y,z,rx=0,ry=0,rz=0,print){
    g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z);
    const uv=g.attributes.uv,color=new THREE.Color(ink),colors=new Float32Array(uv.count*3);
    for(let i=0;i<uv.count;i++){
      color.toArray(colors,i*3);
      if(print)uv.setXY(i,(print[0]+uv.getX(i)*print[2])/1024,1-(print[1]+(1-uv.getY(i))*print[3])/1024);
      else uv.setXY(i,.494,.7);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    pieces.push(g.index?g.toNonIndexed():g);
  }
  const box=(color,x,y,z,w,h,d,r=0,...rot)=>piece(r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d),color,x,y,z,...rot);
  const disc=(color,x,y,z,r,d)=>piece(new THREE.CylinderGeometry(r,r,d,24),color,x,y,z,half);
  const skin=(sheet,x,y,z,w,h,rx=0)=>piece(new THREE.PlaneGeometry(w,h),0xffffff,x,y,z,rx,0,0,sheet);
  function finish(name){
    const mesh=new THREE.Mesh(mergeGeometries(pieces),material);
    pieces.length=0;mesh.name=name;cabin.add(mesh);return mesh;
  }
  return {piece,box,disc,skin,finish,vertexCount:()=>pieces.reduce((n,g)=>n+g.attributes.position.count,0)};
}

const rubber=0x292825,metal=0xaba28a,trim=0x584f43,steel=0xbab9a9;
function fitDashboard({piece,box,disc,skin,finish,vertexCount},plain){
  if(plain){
    ignitionRim(disc);
    return {dashboard:finish('Ignition escutcheon'),coverVertices:0};
  }
  // Top-loading glove-box shelf. Keep the passenger seat for the instant camera.
  box(0x563f2d,-.257,.88,-.787,.145,.073,.023,.004,-.26);
  skin(log,-.257,.884,-.774,.137,.066,-.26);
  const coverVertices=vertexCount();
  for(let i=0;i<3;i++)box(i===0?0x917a56:0xc2b589,-.436,.88,-.785+i*.005,.196,.073,.004,0,-.32,0,.016-i*.022);
  skin(map,-.436,.881,-.771,.194,.072,-.32);

  // County VHF sits under the original working entertainment receiver.
  box(rubber,0,.749,-.684,.201,.064,.112,.004);
  box(trim,0,.749,-.627,.196,.059,.004,.002);
  box(0x202422,0,.749,-.624,.188,.053,.005,.002);
  skin(dial,-.026,.754,-.621,.072,.03);
  for(const x of [-.078,.076]){
    disc(metal,x,.749,-.619,.014,.005);disc(rubber,x,.749,-.611,.012,.016);
    disc(0x403d37,x,.749,-.603,.01,.001);
    box(metal,x+.003,.756,-.602,.0014,.007,.001,0,0,0,-.36);
  }
  for(let i=0;i<8;i++)box(0x686862,.021+i*.0045,.75,-.62,.002,.027,.002);
  for(const x of [-.039,-.021,-.003])box(x===-.039?0xa95a33:trim,x,.731,-.619,.013,.006,.005);
  for(const x of [-.093,.093])box(0x393734,x,.784,-.666,.011,.022,.052);
  // Clip and thumb switch on the microphone. The loop clears the gear lever.
  box(trim,-.147,.844,-.667,.044,.051,.041,.004);
  box(rubber,-.147,.846,-.63,.065,.081,.043,.012,0,.22);
  for(let i=0;i<6;i++)box(0x5a594f,-.145,.837+i*.005,-.607,.042,.0018,.002,0,0,.22);
  box(0x7b3c30,-.177,.844,-.621,.009,.032,.013,.002);
  disc(steel,-.084,.726,-.62,.006,.01);
  const lead=[[-.147,.81,-.63],[-.147,.788,-.627]];
  for(let i=0;i<=96;i++){
    const t=i/96,a=Math.PI*24*t;
    lead.push([-.147+.021*t+.0075*Math.sin(a),.779-.132*t,-.623+.0075*Math.cos(a)]);
  }
  lead.push([-.121,.625,-.626],[-.098,.621,-.627],[-.084,.705,-.607],[-.084,.726,-.613]);
  const curve=new THREE.CatmullRomCurve3(lead.map(p=>new THREE.Vector3(...p)));
  piece(new THREE.TubeGeometry(curve,138,.00225,5,false),rubber,0,0,0);

  ignitionRim(disc);
  return {dashboard:finish('County VHF, handset, coastal survey and maintenance log'),coverVertices};
}
function ignitionRim(disc){
  // Brushed rim and escutcheon just inboard of the steering column.
  disc(rubber,.157,.831,-.678,.023,.018);disc(metal,.157,.831,-.667,.019,.006);
  disc(trim,.157,.831,-.663,.016,.004);
}

function fitPersonalEffects({piece,box,disc,skin,finish},mirror){
  // Origin on the underside of the fitted centre mirror. A textile loop,
  // split ring and spring clasp carry the laminated pass.
  for(const s of [-1,1])piece(new THREE.BoxGeometry(.008,.071,.0018),0xffffff,s*.004,-.027,0,0,0,-s*.095,strap);
  piece(new THREE.TorusGeometry(.005,.0011,5,12),metal,0,-.064,0);
  box(trim,0,-.076,0,.011,.018,.003,.001);
  box(0x998f76,0,-.122,0,.068,.09,.0038,.0018);
  skin(pass,0,-.122,.00215,.064,.086);
  box(metal,0,-.079,.003,.012,.01,.002,.0009);
  disc(trim,0,-.08,.004,.002,.001);
  const badge=finish('Mere County · NIGHT CARETAKER');
  badge.position.fromArray(mirror.center)
    .addScaledVector(new THREE.Vector3().fromArray(mirror.u),.054)
    .addScaledVector(new THREE.Vector3().fromArray(mirror.v),-.029)
    .addScaledVector(new THREE.Vector3().fromArray(mirror.normal),-.013);
  badge.scale.setScalar(.9);

  disc(steel,0,0,0,.012,.004);
  box(0xb5b096,0,0,.009,.005,.009,.02);
  box(rubber,0,0,.024,.025,.012,.023,.003);
  for(const z of [.02,.023,.026])box(trim,0,.006,z,.017,.001,.0013);
  const barrel=finish('Ignition key');
  barrel.position.set(.157,.831,-.66);

  piece(new THREE.TorusGeometry(.012,.0013,5,18),steel,0,-.011,0,0,.9);
  for(const s of [-1,1]){
    const x=s*.005,z=s*.004,color=s>0?steel:0xb39662;
    piece(new THREE.TorusGeometry(.007,.0026,5,14),color,x,-.028,z);
    const angle=s>0?.16:-.28,length=s>0?.031:.026;
    box(color,x+angle*length/2,-.034-length/2,z,.006,length,.002,0,0,0,angle);
    box(trim,x+angle*length/2-.001,-.034-length/2,z+.001,.0009,length,.0006,0,0,0,angle);
    for(let i=0;i<3;i++)box(color,x+.003+angle*(length-.004*i),-.033-length+i*.004,z,.006-i*.001,.002,.002,0,0,0,angle);
  }
  const keys=finish('Split ring and service keys');
  return {badge,barrel,keys};
}

// A lightly damped small-angle pendulum. Integrating in short steps keeps
// steering reversals and low frame rates from flinging the keys into the dash.
function pendulum(mesh,hz,restYaw){
  let fore=0,side=0,vf=0,vs=0;
  const omega=2*Math.PI*hz;
  return (dt,x,z,shake)=>{
    dt=clamp(dt,0,.1);
    const steps=Math.max(1,Math.ceil(dt*90)),step=dt/steps;
    for(let i=0;i<steps;i++){
      vf+=((x-fore)*omega*omega-vf*omega*1.18)*step;
      vs+=((z-side)*omega*omega-vs*omega*1.18)*step;
      fore+=vf*step;side+=vs*step;
    }
    mesh.rotation.set(fore+shake,restYaw+side*.24,side-shake*.7,'ZXY');
  };
}

// Both inserts are framed in vehicle space, independent of player heading,
// road grade and the world origin. Only the director calls this during a cut.
function frameInsert(cabin,camera,shot,u){
  if(shot!==9&&shot!==10)return;
  const t=smoothstep(u,0,1),id=shot===9;
  const from=id?new THREE.Vector3(.222,1.16,-.102-.02*t):new THREE.Vector3(-.016+.019*t,1.046,-.262);
  const aim=id?new THREE.Vector3(.057,1.163-.009*t,-.436):new THREE.Vector3(.037+.012*t,.809,-.672);
  camera.position.copy(from).applyQuaternion(cabin.quaternion).add(cabin.position);
  camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(from,aim,THREE.Object3D.DEFAULT_UP)).premultiply(cabin.quaternion);
  camera.fov=id?33:39;
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}

export function createCaretakerCabin(cabin,mirror,interactive,sheet,plain=false){
  if(!sheet&&!plain)sheet=printSheet();
  const material=new MeshStandardNodeMaterial({name:plain?'Ignition':'County service equipment',map:sheet??null,vertexColors:true,roughness:.59,metalness:.11});
  const batch=parts(cabin,material),{dashboard,coverVertices}=fitDashboard(batch,plain);
  const {badge,barrel,keys}=fitPersonalEffects(batch,mirror);
  if(plain){
    badge.removeFromParent();badge.geometry.dispose();
    // The two spare keys lose their detail last. Keep the working key.
    keys.material=material.clone();keys.material.transparent=true;
  }
  const passSwing=pendulum(badge,1.45,.49),ringSwing=pendulum(keys,2.75,-.13);
  const inverse=new THREE.Quaternion(),gravity=new THREE.Vector3();
  let previousLength;
  const microphone=new THREE.Mesh(new THREE.BoxGeometry(.065,.081,.045),material);
  microphone.name='Push to talk';microphone.visible=false;
  microphone.position.set(-.147,.846,-.63);microphone.rotation.y=.22;
  if(!plain){cabin.add(microphone);interactive.push(microphone);}
  microphone.userData.action=()=>api.onCall?.();
  const logbook=new THREE.Mesh(new THREE.BoxGeometry(.145,.074,.021),material);
  logbook.name='Read maintenance log';logbook.visible=false;
  if(!plain){cabin.add(logbook);interactive.push(logbook);}
  logbook.userData.action=()=>api.onBook?.();
  const book=plain?{isOpen:false,stow(){},open(){}}:createDutyLog(cabin,dashboard,coverVertices,logbook);
  const api={
    microphone,onCall:null,logbook,onBook:null,
    ignitionBarrel:barrel,
    setDecline(value){if(plain)keys.material.opacity=1-.95*smoothstep(value,.83,1);},
    readLog:book.open,stowLog:book.stow,get logOpen(){return book.isOpen;},
    frame(camera,shot,u){if(book.isOpen)book.stow();frameInsert(cabin,camera,shot,u);},
    get state(){return {logOpen:book.isOpen,passTilt:badge.rotation.x,passSway:badge.rotation.z,keyTilt:keys.rotation.x,keyTurn:barrel.rotation.z};},
    update(dt,vehicle,camera,speed=0){
      if(book.isOpen){
        if(Math.abs(speed)>1)book.stow();else book.advance(dt);
      }
      const {engineTime=2,wheels,motion,drivetrain}=vehicle;
      const loads=drivetrain?.handling;
      const gravityVector=gravity.set(0,-1,0).applyQuaternion(inverse.copy(cabin.quaternion).invert());
      const length=wheels?.[0]?.suspensionLength;
      const bump=length!=null&&previousLength!=null&&dt>0?clamp((length-previousLength)/dt,-1,1):0;
      previousLength=length;
      const x=clamp(-gravityVector.z-(loads?.forwardG||0)*.22+.045*bump,-.19,.19);
      const z=clamp(gravityVector.x-(loads?.rightG||0)*.21,-.18,.18);
      const shake=motion?motion.roll+motion.y*1.8:0;
      const turn=smoothstep(engineTime,0,.16),release=smoothstep(engineTime,.93,1.08);
      barrel.rotation.z=.43-1.26*turn+.7*release;
      keys.position.set(.007,0,.032).applyQuaternion(barrel.quaternion).add(barrel.position);
      if(!plain)passSwing(dt,x,z,shake);ringSwing(dt,x*1.4,z*1.4,shake*2.3);
      // The ID remains visible through the glass. Details below the window
      // line are occluded by the body in the normal chase view.
      dashboard.visible=barrel.visible=keys.visible=camera.position.distanceToSquared(cabin.position)<16;
      return turn;
    }
  };
  return api;
}
