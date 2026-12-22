import {BoxGeometry,BufferAttribute,CanvasTexture,Color,Group,Mesh,PlaneGeometry,SRGBColorSpace,Sphere,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {countyBuildingElevation} from '../county-building-massing.js';
import {MeshStandardNodeMaterial} from '../render/materials.js';
import {configureMaterialRelief} from '../material-relief.js';
import {weatherSignPrint,wornSignFace} from '../sign-wear.js';
import {COURT_SCREEN,MERIDIAN,SHELTER,TOWN_ROAD} from './v6-route.js';
import {roadStation} from './turnouts.js';
import {restoration} from './restorations.js';

// The county landmarks' survey boards are many kilometres off this circuit.
// Use the local campaign boards' two-post construction, metal and worn stock.
// Set behind the outside rail with the lettering aimed at the approach lane.
export const storyPrints=[
  {id:'tourism',road:'coast-feeder-88',index:25,left:-11.8,width:8.4},
  {id:'fenwick',road:'greywater-coast/part-86-1',index:26,left:10.8,width:7.1},
];

const W=768,H=352,paper='#f1e9cc',ink='#222925';
function lettering(c,text,style,x,y,max,fill=paper){
  c.font=style;
  c.fillStyle=fill;
  c.fillText(text,x,y,max);
}
function tourism(c,photo){
  c.fillStyle='#40545b';
  c.fillRect(0,0,W,H);
  // A print of the game's Keeper Pier. Frame the tower and empty coast
  // above the boot of the sedan in the original in-engine road photograph.
  if(photo)c.drawImage(photo,150,0,565,254,0,0,W,H);
  const wash=c.createLinearGradient(0,0,0,H);
  wash.addColorStop(0,'#192e3cbd');
  wash.addColorStop(.47,'#223d4b4a');
  wash.addColorStop(.72,'#c7ae7730');
  wash.addColorStop(1,'#142630df');
  c.fillStyle=wash;c.fillRect(0,0,W,H);
  c.textAlign='center';
  c.shadowColor='#1d2f34';
  c.shadowOffsetY=3;c.shadowBlur=3;
  lettering(c,'VISIT','bold 48px Georgia,serif',384,67,410);
  lettering(c,'MERE COUNTY','bold 94px Georgia,serif',384,158,712);
  lettering(c,"A place you'll always remember.",'italic 47px Georgia,serif',384,309,696);
}
function fenwick(c){
  const silver='#a8a796',red='#a74732';
  c.fillStyle='#d8cfae';c.fillRect(0,0,W,H);
  c.fillStyle=red;c.fillRect(0,0,W,117);
  c.textAlign='left';
  c.beginPath();c.moveTo(51,32);c.lineTo(126,59);c.lineTo(51,89);c.fillStyle=paper;c.fill();
  lettering(c,'FENWICK 35','bold 100px Arial,sans-serif',155,96,568);
  lettering(c,'Keep the','italic 59px Georgia,serif',402,220,328,ink);
  lettering(c,'moment.','italic 64px Georgia,serif',433,281,284,ink);
  c.save();c.translate(201,236);c.rotate(-.09);
  // Two-colour catalogue engraving. Black leatherette, silver pentaprism,
  // strap lugs, rewind spindle and the concentric knurling of the lens.
  c.fillStyle=ink;c.fillRect(-137,-66,274,135);
  c.fillRect(-117,-79,44,18);c.fillRect(74,-75,40,13);
  c.fillRect(-146,-43,292,12);
  c.fillStyle=silver;c.fillRect(-131,-61,262,27);c.fillRect(-131,56,262,8);
  c.beginPath();c.moveTo(-50,-54);c.lineTo(-28,-94);c.lineTo(28,-94);
  c.lineTo(52,-54);c.fill();c.lineWidth=4;c.strokeStyle=ink;c.stroke();
  c.fillStyle=ink;c.fillRect(-112,-55,25,15);c.fillRect(76,-55,15,15);
  for(const [rad,tone] of [[75,silver],[71,ink],[62,silver],[60,ink],[49,silver],
    [45,ink],[39,'#354e4e'],[26,ink]]){
    c.beginPath();c.arc(0,8,rad,0,2*Math.PI);c.fillStyle=tone;c.fill();
  }
  c.beginPath();c.arc(-13,-9,8,0,2*Math.PI);c.fillStyle=silver;c.fill();
  c.restore();
}

function marquee(c){
  c.fillStyle='#d4c9aa';c.fillRect(0,0,W,128);
  c.fillStyle='#796e5c77';
  for(let y=8;y<128;y+=28)c.fillRect(0,y,W,1);
  c.textAlign='center';c.shadowColor='#493b31a1';c.shadowOffsetY=2;c.shadowBlur=2;
  lettering(c,'THE LONG AFTERNOON','bold 52px Arial,sans-serif',384,61,712,ink);
  lettering(c,'Last showing 8:30','bold 34px Arial,sans-serif',384,105,612,ink);
}

// No caption on the little contact print. Only the wet road and the car.
function noticeboard(c){
  c.fillStyle='#695343';c.fillRect(0,0,512,280);
  for(let i=0;i<950;i++){
    c.fillStyle=i%3?'#372b2344':'#a48c6c77';
    c.fillRect(i*913%512,i*157%280,i%4+1,1);
  }
  for(const [x,y,w,h] of [[11,19,102,122],[9,145,118,113],[384,5,112,108],[373,130,88,136]]){
    c.fillStyle='#b7ad94';c.fillRect(x,y,w,h);c.fillStyle='#63594e99';
    for(let j=13;j<h-10;j+=5)c.fillRect(x+10,y+j,w-20-j%17,j===13?3:1);
  }
}
function photograph(c,image){
  noticeboard(c);
  c.translate(100,50);c.rotate(-.026);
  c.fillStyle=paper;c.fillRect(0,0,306,188);
  if(image)c.drawImage(image,8,9,290,164);
  c.fillStyle='#a89d812b';c.fillRect(8,9,290,164);
  for(const x of [7,299])for(const y of [7,181]){
    c.fillStyle='#604433';c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();
  }
}

function recruitment(c){
  noticeboard(c);
  c.translate(254,138);c.rotate(.024);
  c.fillStyle='#e3dac2';c.fillRect(-170,-115,340,230);
  c.fillStyle='#5c706b';c.fillRect(-156,-101,312,4);
  c.fillRect(-156,98,312,1);
  c.textAlign='center';
  lettering(c,'NORTH MERIDIAN','bold 29px Georgia,serif',0,-57,307,ink);
  lettering(c,'Participants wanted','bold 30px Georgia,serif',0,6,314,ink);
  lettering(c,'A study of autobiographical memory','20px Georgia,serif',0,57,314,ink);
  for(const side of [-1,1]){
    c.fillStyle='#493d31';c.beginPath();c.arc(side*163,-109,3,0,7);c.fill();
  }
}
function meridian(c){
  // Dark enamel on weathered ivory reads in the shade of the eaves.
  c.fillStyle='#efe9d3';c.fillRect(0,0,640,192);
  c.textAlign='center';
  lettering(c,'NORTH MERIDIAN','bold 82px Arial,sans-serif',320,78,592,'#14201e');
  lettering(c,'Research Facility','38px Arial,sans-serif',320,121,590,ink);
  c.fillStyle='#233c39';c.fillRect(11,134,618,48);
  lettering(c,'Authorised access only','29px Arial,sans-serif',320,168,560);
}

function printMaterial(draw,width,height,src){
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  const c=sheet.getContext('2d'),texture=new CanvasTexture(sheet);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  const material=new MeshStandardNodeMaterial({map:texture,roughness:.91});
  configureMaterialRelief(material,'print');
  function paint(photo){
    c.save();
    draw(c,photo);
    c.restore();
    c.lineWidth=3;c.strokeStyle='#e9debd9a';c.strokeRect(7,7,width-14,height-14);
    weatherSignPrint(c,width,height,src?183:35);
    texture.needsUpdate=true;
  }
  paint();
  const coast=src&&new Image();
  if(coast){
    coast.decoding='async';
    coast.onload=()=>paint(coast);
    coast.src=src;
  }
  return {material,dispose(){
    if(coast)coast.onload=null;
    material.dispose();texture.dispose();sheet.width=sheet.height=0;
  }};
}

export function printAddress(county,ad){
  const at=roadStation(county,ad.road,ad.index,-1,ad.left);
  const eye=roadStation(county,ad.road,ad.index+6,-1,1.8);
  return {...at,yaw:Math.atan2(eye.x-at.x,eye.z-at.z)};
}

// Reuse the Crosstown civic doors, architraves and rail finishes in the
// existing support draw. Each approach runs along the inside of the verge
// wall, with no suggestion of a drive through the stonework.
const iron=0x373633,brass=0xc4a474,oxide=0x793328,cream=0xbfb398,glass=0x233034;
// BoxGeometry groups in local coordinates. Drop concealed faces from
// inset plates, abutting treads and the deep lintels against the wall.
const right=0,left=1,top=2,bottom=3,front=4,back=5;
const flush=[front],ledge=[right,left,top,bottom,front],upright=[right,left,front];
function tint(g,tone){
  const c=new Color(tone),rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
  g.setAttribute('color',new BufferAttribute(rgb,3));
  return g;
}
function darkenBase(g,mid,shade){
  const {position,color}=g.attributes;
  for(let i=0;i<position.count;i++)if(position.getY(i)<mid)
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
}
function cinemaFront(box){
  // Local +Z faces the street. The loft's centre brick pier stands
  // across the old door at z=-.51. Bring the pair forward of the pier
  // and set them back between the two glazed ticket windows.
  box(0,1.48,-.51,7.94,2.65,.42,iron);
  for(const side of [-1,1]){
    box(.63*side,1.43,-.21,1.24,2.4,.20,oxide);
    box(.63*side,1.72,-.10,1.04,1.53,.04,cream,flush);
    box(.63*side,1.72,-.07,.95,1.43,.04,glass,flush);
    box(.21*side,1.49,.035,.075,.68,.11,brass);
    for(const y of [1.19,1.79])box(.21*side,y,-.025,.075,.07,.15,brass,[right,left,top,bottom]);
    const x=2.62*side;
    box(x,1.43,-.16,2.58,2.45,.49,oxide);
    box(x,1.89,.10,1.68,1.34,.08,cream,flush);
    box(x,1.89,.15,1.51,1.19,.055,glass,flush);
    box(x,1.89,.19,.07,1.19,.065,brass,upright);
    box(x,1.22,.21,1.91,.11,.4,cream);
    box(1.41*side,1.49,.025,.22,2.58,.38,cream);
    box(3.75*side,1.42,.89,.24,2.62,.25,oxide,[right,left,front,back]);
    box(3.75*side,1.42,1.02,.085,2.61,.04,cream,flush);
    box(3.75*side,2.60,.89,.44,.22,.43,cream);
  }
  // A level soffit spans the full frontage under the splayed letterboard.
  box(0,2.76,.31,9.37,.24,2.22,iron);
  box(0,2.78,1.44,9.43,.17,.12,oxide);
  box(0,2.67,1.45,9.48,.055,.15,cream);
  box(0,.20,.24,3.24,.11,.98,cream);
  for(let i=-3;i<=3;i++)box(i*3,-.21,.22,3,.68,1.83,i%2?0x847f72:0x8c887d,
    i===-3?[top,front,left]:i===3?[top,front,right]:[top,front]);
}

// The Picture Field's 82:42 screen scaled to the mill court. The braced
// steel legs sit on separate footings, clear of both existing buildings.
function courtScreen(box,metal,p,world){
  const {x,y,z,width:w,height:h}=COURT_SCREEN;
  const level=y-3.68;
  box(x-.14,level,z,.2,h+.42,w+.42,0,0x252423,[left,right]);
  for(const side of [-1,1]){
    const u=x-.21,v=z+side*(w/2-.32),s=Math.sin(p.yaw),c=Math.cos(p.yaw);
    const foot=world.groundHeightAt(p.x+c*u+s*v,p.z-s*u+c*v)-p.y-3.68;
    const head=level+h/2+.36;
    box(u,(foot+head)/2,v,.2,head-foot,.21,0,iron,[left,right,front,back]);
    box(u-.76,foot-.09,v,2.22,.64,.54,0,0x847f72,[left,right,top,front,back]);
    const rise=level-foot;
    box(u-.76,foot+rise/2,v,.13,Math.hypot(rise,1.52),.14,-Math.atan2(1.52,rise),0x625a4c,[left,right,front,back]);
    // Repeat the ticket canopy's red returns and pale piping on the
    // projection opening. The two wings frame the full unlit cloth.
    const wing=z+side*(w/2+.5);
    darkenBase(box(x-.07,level-.58,wing,.76,h+1.76,.75,0,oxide),level-.58,.52);
    box(x+.34,level-.58,wing,.08,h+1.76,.12,0,cream,[right]);
  }
  box(x-.12,level-h/2-.85,z,.25,1.6,w+.3,0,0x433a34,[left,right,bottom]);
  box(x+.1,level+h/2+.34,z,1.26,.26,w+2.14,0,oxide);
  box(x+.74,level+h/2+.24,z,.06,.065,w+2.14,0,cream,[right]);
  // The ground falls away from the screen. Set the existing civic bench
  // sections on three stepped concrete risers with an aisle up the middle.
  for(let i=0;i<3;i++){
    const u=x+4.8+1.21*i,seat=-3.27+i*.21;
    // Rain-dark footing, capped steps and iron ties across the high
    // retaining face. Only the final tier exposes its back to the road.
    const steps=box(u,seat-1.72,z,1.21,2.52,7.52,0,i===1?0x535448:0x606156,
      i===2?[left,right,front,back]:[left,front,back]);
    darkenBase(steps,seat-1.72,.075);
    const tread=i===2?1.29:1.21;
    box(u+(tread-1.21)/2,seat-.46,z,tread,.11,7.63,0,0x777669,
      i===2?[left,right,top,front,back]:[left,top,front,back]);
    for(const side of [-1,1]){
      const v=z+1.98*side;
      if(i===2)box(u+.61,seat-1.74,v,.04,2.49,.11,0,iron,[right]);
      box(u,seat-.22,v,.39,.45,2.74,0,0x45433b,[left,right,front,back]);
      box(u,seat,v,.52,.085,3.02,0,0x986858,[left,top,front,back]);
      const slats=box(u+.28,seat+.23,v,.09,.54,3.02,-.09,i===1?oxide:0x994737,[left,right,top,front,back]);
      darkenBase(slats,seat+.23,.18);
      box(u+.33,seat+.19,v,.04,.62,.075,-.09,iron,[right]);
    }
  }
  // Bake rain streaks and the dark lip under the top channel into 36
  // vertices of the existing support draw. The cloth never emits light.
  const face=tint(new PlaneGeometry(w,h,8,3),0xd2cfbf);
  const {position,color}=face.attributes;
  for(let i=0;i<position.count;i++){
    const row=Math.floor(i/9),u=i%9;
    const fade=[.54,.98,.9,.61][row]*(u===0||u===8?.64:1)*(1-.024*((u*7+row)%6));
    position.setY(i,h*[.5,.40,-.37,-.5][row]);
    color.setXYZ(i,color.getX(i)*fade,color.getY(i)*fade,color.getZ(i)*fade);
  }
  metal.push(face.rotateY(Math.PI/2).translate(x,level,z));
}

function cottageFront(root,kit){
  // Keep the sill, reveals and path in the restored trim batch. Bake
  // the eave shade into the top courses of clapboard on this house only.
  const timber=root.children.find(mesh=>mesh.geometry.hasAttribute('color'));
  const parts=[timber.geometry];
  const {position,color}=timber.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const y=position.getY(i);
    if(position.getZ(i)<3.46||y>4.3)continue;
    // Rain splash darkens the courses above the low brick footing.
    const light=y<.9?Math.min(1,.32+.77*y):Math.max(.22,Math.min(1,1-(y-3.14)*.87));
    color.setXYZ(i,color.getX(i)*light,color.getY(i)*light,color.getZ(i)*light);
  }
  function box(x,y,z,w,h,d,tone){
    parts.push(tint(new BoxGeometry(w,h,d).translate(x,y,z),tone));
  }
  box(0,3.95,3.65,10.29,.13,.29,0x353431);
  box(0,.397,3.63,10.21,.081,.12,0x49463c);
  for(const side of [-1,1]){
    const x=2.83*side;
    for(const edge of [-1,1])box(x+.92*edge,1.89,3.79,.15,1.84,.29,0xbebba7);
    box(x,2.80,3.82,2.01,.13,.27,0xa7a18c);
    box(x,2.94,3.80,2.17,.14,.43,0xbebba7);
    box(x,.99,3.82,2.06,.085,.39,0x857f6b);
    box(.83*side,1.61,3.82,.16,2.56,.33,0xbebba7);
  }
  box(0,2.87,3.83,1.82,.13,.34,0x999783);
  // The door is on the downhill side. Turn the steps along the bank.
  box(0,.25,4.47,2.18,.13,.40,0x868575);
  box(0,.02,4.86,1.97,.40,.44,0x979486);
  for(let i=0;i<8;i++)box(.22-i*1.1,-.13,5.69,1.08,.39,1.25,i%2?0x837f72:0x928e81);
  // Stop the rail short of the front steps and the gate in the wall.
  for(let i=0;i<5;i++)box(-.91-1.75*i,.54,6.24,.11,1.12,.11,0x49514d);
  for(const y of [.54,1.05])box(-4.41,y,6.24,7.16,.095,.10,0x74786b);
  // Recess the common backing and reglaze each sash within the existing
  // muntins. Keep the lower panes on the existing environment glass.
  const glazing=root.children.find(m=>m.material===kit?.townGlass);
  if(glazing)reglaze(glazing,parts);
  timber.geometry=mergeGeometries(parts);
  for(const g of parts)g.dispose();
}

function reglaze(glazing,trim){
  const panes=[glazing.geometry],vertices=glazing.geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    if(Math.abs(vertices.getX(i))>1.8&&vertices.getZ(i)>3.74)vertices.setZ(i,3.72);
  }
  const levels=[1.045,1.586,2.211,2.735];
  for(const side of [-1,1])for(let i=0;i<3;i++)for(let j=-1;j<=1;j++){
    const pitch=.018*side+.014*(i-1)+.008*j;
    const pane=new PlaneGeometry(1.69/3,levels[i+1]-levels[i])
      .rotateX(pitch).rotateY(.015*j).translate(side*2.83+j*1.69/3,(levels[i]+levels[i+1])/2,3.77);
    if(i!==2){panes.push(pane);continue;}
    // The upper lights face the open sky above the opposing mill roofs.
    // Bake the horizon falloff into the trim draw so even reduced mobile
    // reflections keep the upper sash distinct from the dark room below.
    const color=tint(pane,side<0?0x74868b:0x637881).attributes.color;
    for(let k=0;k<4;k++){
      const fade=(k<2?.92:.14)*(1+.16*j*side);
      color.setXYZ(k,color.getX(k)*fade,color.getY(k)*fade,color.getZ(k)*fade);
    }
    trim.push(pane);
  }
  glazing.geometry=mergeGeometries(panes);
  for(const g of panes)g.dispose();
}

function campaign(world,ad,p){
  const root=new Group(),w=ad.width,metal=[];
  const film=ad.id==='cinema',notice=ad.id==='photograph',
    shelter=ad.id==='recruitment',lab=ad.id==='meridian';
  const h=film?w/6:lab?w*.3:notice||shelter?w*280/512:w*H/W;
  root.name='Mere County / '+ad.id;
  root.rotation.y=p.yaw;
  const ground=world.groundHeightAt(p.x,p.z);
  const center=film?p.y+3.68:ground+(notice?1.69:shelter?1.48:lab?3.65:4.1);
  root.position.set(p.x,center,p.z);
  function box(x,y,z,w,h,d,tilt=0,tone=0x45544f,faces){
    const g=new BoxGeometry(w,h,d);
    if(faces){
      const indices=[];
      for(const f of faces)indices.push(...g.index.array.subarray(f*6,f*6+6));
      g.setIndex(indices);
    }
    g.rotateZ(tilt);g.translate(x,y,z);
    if(film||lab)tint(g,tone);
    if(film&&tone===glass){
      // Sky above, street below, with the ticket counter in shadow.
      const {position,color}=g.attributes;
      for(let i=0;i<position.count;i++){
        const upper=position.getY(i)>y;
        const k=(upper?2.45:.49)*(x<0?.87:1);
        color.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k);
      }
    }
    metal.push(g);
    return g;
  }
  // The marquee projects from the existing masonry. Only the freestanding
  // boards need props, each seated independently into the sloping verge.
  const depth=film?2.55:shelter?.06:lab?.73:.22;
  box(0,0,-depth/2,w+.12,h+.12,depth,0,film?oxide:0x45544f);
  box(0,h/2+.08,.01,w+.21,.09,notice?.42:.22,0,film?cream:0x45544f);
  if(!notice&&!film&&!shelter&&!lab)box(.34*w,-h/2-.06,0,w*.29,.09,.14,-.035);
  if(!film&&!lab&&!shelter)for(const side of [-1,1]){
    const x=w*.34*side;
    const foot=world.groundHeightAt(p.x+x*Math.cos(p.yaw),p.z-x*Math.sin(p.yaw))-root.position.y;
    box(x,(h*.35+foot-.4)/2,-.3,.16,h*.35-foot+.4,.16);
    box(x,foot,-.3,.4,.62,.4);
    box(x,0,-.46,.11,h*.88,.12);
  }
  const owned=[];
  const splay=.224,projection=.61,endWidth=5.98,endHeight=2.04;
  if(film){
    // Only the letterboard turns towards the approaching lane. The
    // doors, rain cover and pavement follow the original brickwork.
    box(0,-h/2-.08,0,w+.14,.11,.18,0,oxide);
    for(const g of metal)g.rotateY(splay).translate(0,0,projection);
    cinemaFront((x,y,z,w,h,d,tone,faces=ledge)=>box(x,y-3.68,z,w,h,d,0,tone,faces));
    courtScreen(box,metal,p,world);
  }else if(lab){
    // Adapt the existing flat-roof civic building. Replace its default shop
    // plate only on this instance. The bank takes the back of the building.
    const kit=Object.create(world.buildingKit);
    kit.townSigns=[null];
    // The adapted building uses local board coordinates. Keep its vines
    // disabled rather than sampling unrelated soil near world origin.
    kit.reclaimedLeaves=null;
    const building=kit.create({id:'north-meridian:1',width:15.5,height:4.5,depth:6.4,
      fogTown:true,architectureFamily:'masonry',floorHeight:4.5,
      countyRoad:MERIDIAN.road,station:p.s,facadeTone:2,decay:.49,
      x:0,y:-3.65,z:-3.5,angle:Math.PI});
    root.add(building);
    owned.push(...building.userData.ownedGeometries);
    box(0,-3.91,-3.5,15.63,.58,6.54,0,0x45544f,[right,left,front,back]);
    // The long approach sees the end first. Wrap the existing print
    // around both ends just under the coping, above the bank and rails.
    for(const side of [-1,1]){
      box(7.88*side,-.35,-3.5,.44,endHeight+.12,endWidth+.12,0,0x24332f,[front,back,bottom,side<0?left:right]);
      box(8.11*side,.76,-3.5,.34,.12,endWidth+.28,0,0x9d9e90);
    }
    // Set the civic lintel forward of the paired piers. A deep strip of
    // shadow separates the closed door from the narrow ribbon of glass.
    box(0,-.93,.01,3.62,.24,1.42,0,0x9b9b8f,ledge);
    box(0,-1.04,.72,3.64,.09,.08,0,cream,flush);
    for(const side of [-1,1]){
      box(1.16*side,-2.41,.25,.26,2.73,.92,0,0x918f82,upright);
      box(.68*side,-2.32,-.14,.12,2.39,.33,0,cream,upright);
    }
    // Dead steel service leaves in the shadow under the concrete lintel.
    box(0,-1.13,.16,2.08,.16,.92,0,0x202b29,[front,bottom]);
    for(const side of [-1,1]){
      box(.32*side,-2.34,.07,.61,2.32,.085,0,side<0?0x435653:0x55615b,upright);
      box(.32*side,-1.79,.12,.36,.68,.04,0,0x192421,flush);
      box(.11*side,-2.4,.16,.055,.44,.11,0,cream,upright);
      // Broad concrete eyebrows shade the paired laboratory windows.
      box(4.1*side,-1.14,-.08,3.39,.18,.85,0,0x868878,ledge);
    }
    // On the falling side the footway turns around the end of the lab.
    box(4,-3.83,.21,10.42,.61,1.10,0,0x8c887d,[left,right,top,front]);
    box(8.51,-3.84,-3.53,1.4,.61,6.35,0,0x8c887d,[top,right,back]);
    for(let i=0;i<5;i++)box(1.27+i*1.94,-3.05,.69,.07,1.09,.07,0,0x45544f,[right,left,front,back]);
    box(5.15,-2.54,.69,7.94,.08,.08,0,cream);
  }else if(shelter){
    // Same dimensions, roofline and shared glass as the village bus stop.
    for(const u of [-1.62,1.62])for(const v of [-.1,1.26])box(u,-.31,v,.07,2.54,.07);
    box(0,.87,.58,3.6,.14,1.6);
    box(0,-1.05,.41,2.72,.08,.42);
    for(const u of [-1.17,1.17])box(u,-1.37,.41,.1,.61,.14);
    box(0,-1.55,.58,3.62,.22,1.72);
    const g=new BoxGeometry(3.1,1.8,.025);
    g.translate(0,-.2,-.1);owned.push(g);
    root.add(new Mesh(g,world.roadsideGlass));
  }else for(const y of [-h*.33,h*.33])box(0,y,-.41,w-.26,.1,.23);
  const frame=mergeGeometries(metal);
  for(const g of metal)g.dispose();
  const support=new Mesh(frame,film||lab?world.utilityMaterial:world.roadsideMetal);
  const board=film?printMaterial(marquee,W,128):
    notice?printMaterial(photograph,512,280,'/assets/story/greywater.webp'):
    shelter?printMaterial(recruitment,512,280):
    lab?printMaterial(meridian,640,192):
    ad.id==='tourism'?printMaterial(tourism,W,H,'/assets/headlands/light.webp'):
    printMaterial(fenwick,W,H);
  let face=wornSignFace(w,h,ad.index).translate(0,0,.018);
  if(film)face.rotateY(splay).translate(0,0,projection);
  if(lab){
    const ends=[-1,1].map(side=>wornSignFace(endWidth,endHeight,ad.index+side)
      .rotateY(side*Math.PI/2).translate(side*8.118,-.35,-3.5));
    const wrap=mergeGeometries([face,...ends]);
    face.dispose();for(const g of ends)g.dispose();face=wrap;
  }
  const print=new Mesh(face,board.material);
  print.receiveShadow=support.receiveShadow=true;
  root.add(support,print);
  return {root,dispose(){
    for(const g of owned)g.dispose();
    root.removeFromParent();frame.dispose();print.geometry.dispose();board.dispose();
  }};
}

// Greyhaven has nine kilometres of nearly identical lofts. A run of
// rendered fronts breaks up the old brick yards on either side of the
// photographer. Use the county's own three finishes, including for the
// far silhouettes. Each 64 m owner tile still batches as one wall.
function waterfront(kit){
  const [brick,wharf,plaster]=kit.townWalls;
  const rows=[
    // End of the row along Greywater, original finish, later repairs.
    [-40500,brick,plaster],[-39100,wharf,brick],[-38100,plaster,wharf],
    [-37300,wharf,brick],[-36500,brick,plaster],[-35500,plaster,brick],
    [-34500,wharf,plaster],[-33500,brick,wharf],[-33000,plaster,wharf],
  ];
  return lot=>{
    if(lot.countyDistrict!=='greyhaven'||lot.architectureFamily!=='loft')return;
    const x=Math.floor((lot.x+32)/64),z=Math.floor((lot.z+32)/64);
    if(lot.countyRoad===TOWN_ROAD){
      // Interrupt the uniform row of mills with patches of render in the
      // older blocks only. Leave the original bricks between repairs.
      const neighbours=lot.station>3650&&lot.station<3810;
      if(neighbours||lot.station>3350&&Math.abs(3*x+z)%7<2)return x%2?plaster:wharf;
      return;
    }
    if(!lot.countyRoad?.startsWith('greywater-coast/'))return;
    if(z*64< -41500)return;
    const repaired=Math.abs(3*x+z)%7<2;
    for(const [end,original,repair] of rows)if(z*64<end)return repaired?repair:original;
  };
}

// Refit just the old mills around the gap with the county's existing
// shop bays, paired sashes and warehouse lights. Keep the loft footprints,
// stories, roofs and materials. Wider spacing budgets for the deeper bays.
function millElevation(lot){
  if(lot.countyRoad!==TOWN_ROAD||lot.architectureFamily!=='loft'||
      lot.station<3480||lot.station>3840)return;
  // Keep the courtyard's immediate backdrop quiet. Deep storefront bays
  // at this oblique angle read as bright vertical slits beside the cottage.
  if(lot.station>3750&&lot.station<3800)return;
  const windows=countyBuildingElevation({...lot,architectureFamily:'masonry'});
  return {...windows,bayWidth:windows.bayWidth*1.24};
}

// Survey cadence only. No world scan, atlas rewrite, persistent canvas or
// new lights. Retire the print and its GPU texture once the region unloads.
export function createClues(world,scene,town,camera,cockpit){
  const kit=world.buildingKit;
  const finish=kit&&waterfront(kit);
  if(kit){kit.storyWall=finish;kit.storyElevation=millElevation;}
  const ads=storyPrints.map(ad=>({ad,p:printAddress(world.county,ad)}));
  ads.push({ad:{id:'photograph',index:61,width:2.4},p:town.photograph},
    {ad:{id:'cinema',index:599,width:9.1},p:town.cinema},
    {ad:{id:'recruitment',index:SHELTER.index,width:2},p:town.recruitment},
    {ad:{id:'meridian',index:MERIDIAN.index,width:5.36},p:town.meridian});
  let house,story,emptySeen=false;
  const look=new Vector3();
  const plot=new Sphere(new Vector3(),12);
  return {
    setStory(state){story=state;},
    update({x,z},mode,transitioning){
      for(const slot of ads){
        const {ad,p}=slot,d=(x-p.x)**2+(z-p.z)**2;
        if(!slot.live&&d<480**2){
          slot.live=campaign(world,ad,p);
          scene.add(slot.live.root);
        }else if(slot.live&&d>570**2){
          slot.live.dispose();slot.live=null;
        }
      }
      // The director commits after the first pass and beyond 320 m. A
      // driver looking back might still see the gap. Keep it empty until
      // it has passed behind the eye or the whole region has unloaded.
      // A save loaded with the cottage already present needs no such cut.
      const d=(x-town.house.x)**2+(z-town.house.z)**2;
      if(!story?.variants.house||d>570**2){
        emptySeen=d<480**2||emptySeen&&d<=570**2;
        house?.dispose();house=null;
      }else if(!house&&d<480**2){
        if(emptySeen&&camera?.getWorldDirection){
          camera.getWorldDirection(look);
          const eye=camera.position;
          if((town.house.x-eye.x)*look.x+(town.house.z-eye.z)*look.z+
              (town.house.y+3-eye.y)*look.y> -12)return;
          // Mirror apertures are stored in the cabin's local coordinates.
          // Use the entire plot including the steps, even at the far edge.
          if(transitioning)return;
          if(mode==='cockpit'&&cockpit?.mirrors?.seesVolume){
            plot.center.set(town.house.x,town.house.y+3,town.house.z);
            cockpit.cabin.worldToLocal(plot.center);
            if(cockpit.mirrors.seesVolume(plot))return;
          }
        }
        emptySeen=false;
        house=restoration(world,town.house);
        cottageFront(house.mesh,kit);
        scene.add(house.mesh);
      }
    },
    dispose(){
      if(kit&&kit.storyWall===finish)delete kit.storyWall;
      if(kit?.storyElevation===millElevation)delete kit.storyElevation;
      for(const slot of ads)slot.live?.dispose();
      house?.dispose();
    }
  };
}
