import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vec3,positionLocal,normalLocal,dot,max,diffuseColor} from 'three/tsl';
import {MeshBasicNodeMaterial,MeshStandardNodeMaterial} from 'three/webgpu';
import {configureAuthoredWeathering} from './authored-material-weathering.js';
import {quayTide} from './render/detail-nodes.js';
import {configureSnowMaterial} from './snow.js';
import {weatherSignPrint} from './sign-wear.js';

// One native instance buffer per finish and primitive. The cottage, harbour
// and vessel are only constructed when the Keeper campus is resident.
function kit(group){
  const lots=new Map(),pose=new THREE.Object3D(),v=new THREE.Vector3();
  function put(material,kind,tint){
    let lot=lots.get(material);
    if(!lot)lots.set(material,lot={box:[],rod:[]});
    pose.updateMatrix();
    lot[kind].push([pose.matrix.clone(),tint]);
  }
  function box(m,tint,x,y,z,w,h,d,pitch=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(pitch,0,0);put(m,'box',tint);
  }
  function rod(m,tint,a,b,r){
    v.subVectors(b,a);pose.scale.set(r,v.length(),r);
    pose.position.lerpVectors(a,b,.5);
    pose.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP,v.normalize());put(m,'rod',tint);
  }
  function line(m,tint,a,b,r){
    rod(m,tint,new THREE.Vector3(...a),new THREE.Vector3(...b),r);
  }
  function finish(){
    const color=new THREE.Color();
    for(const [m,lot] of lots)for(const kind of ['box','rod']){
      const records=lot[kind];
      if(!records.length)continue;
      const g=kind==='box'?new THREE.BoxGeometry():new THREE.CylinderGeometry(1,1,1,8);
      const mesh=new THREE.InstancedMesh(g,m,records.length);
      for(let i=0;i<records.length;i++){
        const [matrix,tint]=records[i];mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(tint));
      }
      mesh.receiveShadow=!m.isMeshBasicNodeMaterial;
      mesh.computeBoundingSphere();group.add(mesh);
    }
  }
  return {box,line,finish};
}

const iron=0x403f39,cream=0xd4cdbc,oxide=0x79523e,wood=0x695744,glass=0x263134,
  stone=0x837e71,slate=0x45484a,brass=0xc59c58,white=0xe6dfc7;
const {clamp}=THREE.MathUtils;

function schedule(landing){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=576;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#dfd7b8';ctx.fillRect(0,0,384,512);
  ctx.fillStyle='#203c44';ctx.fillRect(0,0,384,114);
  ctx.fillStyle='#eee4cd';ctx.textAlign='center';ctx.font='bold 37px sans-serif';
  ctx.fillText('LANTERN QUAY',192,51);
  ctx.font='22px sans-serif';ctx.fillText('COUNTY   FERRY',192,89);
  ctx.fillStyle='#273a42';ctx.font='bold 22px monospace';
  ctx.fillText('WINTER  SERVICE',192,174);
  ctx.font='35px monospace';ctx.fillText('ARR   06.00',192,250);ctx.fillText('DEP   17.30',192,317);
  ctx.fillRect(32,355,320,3);
  ctx.font='bold 20px sans-serif';ctx.fillText('STAFF AND STORES ONLY',192,409);
  ctx.font='21px serif';ctx.fillText('Subject to tide',192,465);
  weatherSignPrint(ctx,384,512,74,{paper:true});
  ctx.translate(0,512);ctx.fillStyle='#2f4747';ctx.fillRect(0,0,384,64);
  ctx.fillStyle='#e5dabb';ctx.font='bold 34px sans-serif';ctx.fillText('F E R R Y    O F F I C E',192,44);
  weatherSignPrint(ctx,384,64,97);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const m=new MeshStandardNodeMaterial({map,roughness:.77});
  // Both old prints share a canvas and draw. Leave a small inset at the
  // edge of each region so the enamel never bleeds into the timetable.
  const paper=new THREE.PlaneGeometry(1.05,1.4),board=new THREE.PlaneGeometry(3.65,.58);
  for(const [g,y0,y1] of [[paper,66,574],[board,2,62]]){
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,(y0+uv.getY(i)*(y1-y0))/576);
    g.rotateY(Math.PI);
  }
  paper.translate(24,1.62,-44.24);board.translate(17.31,3.43,-46.56);
  landing.add(new THREE.Mesh(mergeGeometries([paper,board]),m));
  paper.dispose();board.dispose();
}

// Feathered ambient occlusion baked against the flat dock and cottage pads.
// One draw for foundations, tyres and chassis, including on shadowless tiers.
function contactShadows(group){
  const xyz=[],rgba=[],faces=[];
  function patch(x,y,z,w,d,fade,a){
    const start=xyz.length/3;
    for(const f of [0,fade])for(const [sx,sz] of [[1,-1],[-1,-1],[-1,1],[1,1]]){
      xyz.push(x+sx*(w*.5+f),y,z+sz*(d*.5+f));rgba.push(.002,.003,.003,f?0:a);
    }
    faces.push(start,start+1,start+2,start,start+2,start+3);
    for(let i=0;i<4;i++){
      const p=start+i,q=start+(i+1)%4;
      faces.push(p,p+4,q,q,p+4,q+4);
    }
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
    g.setIndex(faces);
    const mesh=new THREE.Mesh(g,new MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false}));
    mesh.name='Lantern Quay · contact shade';group.add(mesh);
  }
  return {patch,finish};
}

function cottage({box,line,wall,trim,roof,light,shadow}){
  const b=(...args)=>box(trim,...args);
  // The road-only county permits a 3.25 m shoulder. The entire parallel
  // parking bay sits inside it, with the path and porch behind the kerb.
  box(wall,0x8c897a,30,-.035,-70.62,9.6,.126,3.20);
  b(stone,30,.07,-72.22,9.7,.14,.13);
  for(const x of [26.35,33.65])b(0xb2aa92,x,.034,-70.62,.07,.018,2.51);
  box(wall,stone,34,-.04,-76.4,1.65,.20,8.4);
  for(let i=0;i<7;i++)b(iron,34,.061,-73.2-i*1.02,1.66,.006,.022);
  // Salt-bleached post and rail, broken at the path. The road edge lies
  // well outside it so cars can park without the nose crossing the fence.
  for(const [a,z,dx,dz,n] of [[24,-75.3,2.16,0,4],[35.36,-75.3,2.25,0,5],
    [24,-75.3,0,-2.51,6],[46.61,-75.3,0,-2.51,6]]){
    for(let i=0;i<n;i++){
      const x=a+i*dx,p=z+i*dz,wear=Math.sin(34*x+p);
      b(wear<0?0x6d604d:0x827765,x,.39,p,.135,1.02+.092*wear,.135,dz?0:.055*wear);
      for(const y of [.38,.77]){
        box(trim,wear<.24?0x887961:0x76654f,x+dx*.5,y+wear*.013,p+dz*.5,
          Math.abs(dx)+.062,.11,Math.abs(dz)+.065,dz?.012*wear:0);
      }
    }
    b(wood,a+dx*n,.42,z+dz*n,.16,1.09,.16);
  }
  shadow(34,.016,-84.6,10.91,7.7,1.23,.63);
  shadow(42,.018,-83.09,3.66,5.26,.75,.62);
  box(wall,stone,34,-.04,-84.6,10.96,.97,7.8);
  box(wall,cream,34,1.84,-84.6,10.7,2.95,7.6);
  for(let k=0;k<10;k++){
    const half=3.8*(.91-k*.1);
    box(wall,cream,34,3.38+k*.18,-84.6,10.68,.196,half*2);
  }
  for(const side of [-1,1]){
    box(roof,0xaaa8a0,34,4.06,-84.6+side*2.16,11.32,.2,4.81,side*.448);
    b(iron,34,3.07,-84.6+side*4.25,11.26,.19,.21);
    const x=34+side*4.1;
    box(wall,0xb8ad98,x,4.8,-84.6,1.04,2.17,.76);
    b(stone,x,5.89,-84.6,1.16,.15,.88);
    for(const d of [-.24,.24]){
      line(trim,oxide,[x+d,5.91,-84.6],[x+d,6.41,-84.6],.145);
      line(trim,iron,[x+d,6.37,-84.6],[x+d,6.43,-84.6],.171);
    }
    const pipe=34+side*5.19;
    line(trim,iron,[pipe,.19,-80.64],[pipe,3.1,-80.64],.063);
    line(trim,iron,[pipe,3.1,-80.64],[pipe,3.1,-80.34],.063);
    const w=34+side*3.14;
    b(iron,w,1.87,-80.77,1.97,1.65,.18);
    b(glass,w,1.87,-80.64,1.81,1.52,.10);
    for(const d of [-1,1]){
      for(let i=0;i<5;i++){
        b([0x8a8678,0x9c9682,0x747570][i%3],w+d*(.82-i*.087),1.91,-80.57,.093,1.36,.05);
      }
      b(cream,w+d*.9,1.87,-80.50,.08,1.53,.08);
    }
    b(cream,w,1.9,-80.48,1.83,.05,.073);
    b(cream,w,2.64,-80.48,1.86,.08,.085);
    b(stone,w,1.09,-80.46,2.04,.135,.44);
    // A shaded reading lamp and a few books behind the pulled curtains.
    if(side===1){
      b(brass,w,1.38,-80.574,.05,.46,.05);
      box(light,0x9d6735,w,1.65,-80.57,.35,.25,.09);
    }else for(let i=0;i<4;i++)b([oxide,wood,slate,0x69584a][i],w-.19+i*.103,1.33,-80.56,.09,.37-i*.032,.085);
  }
  b(slate,34,5.16,-84.6,11.41,.15,.23);
  b(iron,34,1.56,-80.73,1.51,2.4,.24);
  b(0x5c4334,34,1.56,-80.55,1.12,2.27,.14);
  for(const x of [33.76,34.24])for(const y of [1.14,2.09])b(wood,x,y,-80.469,.37,.74,.055);
  b(brass,34,1.53,-80.431,.37,.056,.044);b(brass,34.455,1.46,-80.423,.085,.09,.10);
  b(slate,34,2.98,-80.15,2.25,.11,1.52,.075);
  b(iron,34,2.84,-80.12,.29,.105,.28);
  box(light,0xffb458,34,2.76,-80.12,.23,.14,.21);
  for(let k=0;k<3;k++)box(wall,stone,34,.071*(k+1),-79.08-k*.355,2.16,.144*(k+1),.38);
  b(wood,34,.438,-79.84,1.06,.027,.38);
  // Enamel door number and brass mail slot.
  b(0x323e3d,35.1,1.75,-80.73,.39,.3,.05);
  b(cream,35.1,1.75,-80.69,.025,.18,.015);
  b(cream,35.076,1.82,-80.69,.043,.032,.015);
  // Small timber store with a pitched corrugated roof and rain barrel.
  box(wall,stone,42,.08,-83.09,3.74,.54,5.33);
  b(wood,42,1.42,-83.09,3.54,2.47,5.1);
  for(let i=0;i<=15;i++)b(i%4?wood:0x7a6b52,40.28+i*.23,1.44,-80.51,.20,2.43,.15);
  b(iron,42,1.33,-80.38,1.47,2.11,.18);
  for(const s of [-1,1])b(0x625d4a,42+s*.337,1.32,-80.26,.65,1.94,.14);
  b(slate,42,2.74,-83.05,4,.19,5.74,.071);
  line(trim,0x485851,[44.55,.14,-80.81],[44.55,1.15,-80.81],.4);
  for(const y of [.34,.89,1.12])line(trim,iron,[44.55,y,-80.81],[44.55,y+.052,-80.81],.429);
}

function utilityTruck({box,line,trim,shadow},x,body,van){
  const b=(c,y,z,w,h,d,pitch=0,dx=0)=>box(trim,c,x+dx,y,z-44,w,h,d,pitch);
  const rubber=0x202222,rim=0x958e7e,warning=0xc07730;
  shadow(x,.052,-44,1.89,4.48,.62,.85);
  b(rubber,.50,0,1.72,.25,4.47);
  b(body,.81,-.42,1.81,.56,3.47);
  b(body,1.07,-1.69,1.75,.135,1.07,-.097);
  b(body,1.04,-.31,1.81,.24,1.61);
  // Sloping screen, lipped roof, drop glass, wing mirrors and wipers.
  b(0x334349,1.44,-.93,1.58,.65,.10,.46);
  b(glass,1.44,-.14,1.62,.57,1.07);
  b(body,1.77,-.15,1.68,.11,1.29);
  b(body,1.825,-.14,1.61,.056,1.18);
  b(iron,1.88,-.14,.83,.076,.22);
  b(warning,1.95,-.14,.69,.103,.194);
  b(iron,.835,-2.176,.93,.33,.15);
  for(let i=0;i<3;i++)b(rim,.77+i*.078,-2.26,.81,.018,.036);
  b(slate,.56,-2.26,1.87,.157,.212);
  b(rubber,.50,-2.37,1.86,.047,.056);
  b(cream,.63,-2.378,.425,.12,.015);
  b(iron,.62,-2.389,.32,.047,.012);
  if(van){
    // High-roof service body with latches and an old county stripe.
    b(body,1.15,1.38,1.85,1.29,1.94);
    b(0x657470,.96,1.38,1.885,.115,1.92);
    b(body,1.87,1.38,1.73,.18,1.86);
    b(iron,1.19,2.35,.046,1.19,.046);
  }else{
    b(body,.69,1.38,1.85,.36,1.93);
    b(wood,.89,1.38,1.66,.12,1.83);
    b(body,1.01,2.29,1.84,.41,.115);
    b(iron,1.26,.47,1.79,.069,.081);
  }
  for(const s of [-1,1]){
    const offset=s*.811;
    b(body,1.46,-.931,.092,.737,.121,.46,offset);
    b(body,1.45,.353,.092,.641,.11,0,offset);
    b(iron,1.14,-.34,.063,.054,1.32,0,s*.905);
    b(iron,1.023,.165,.066,.043,.194,0,s*.909);
    b(iron,1.32,-.886,.228,.038,.074,0,s*.946);
    b(iron,1.39,-.91,.084,.176,.127,.12,s*1.041);
    b(rubber,.85,-2.172,.39,.288,.11,0,s*.664);
    b(white,.87,-2.243,.25,.185,.069,0,s*.636);
    b(warning,.87,-2.244,.076,.17,.063,0,s*.814);
    line(trim,rubber,[x+s*.38,1.18,-45.119],[x+s*.38+.36,1.23,-45.104],.014);
    if(!van){
      b(body,1.05,1.39,.102,.421,1.86,0,s*.862);
      b(iron,1.28,1.39,.112,.065,1.88,0,s*.862);
      b(iron,1.46,.46,.105,.73,.105,0,s*.823);
    }
    b(0x853928,.837,2.361,.138,.234,.044,0,s*.796);
    for(const z of [-45.431,-42.564]){
      const cx=x+s*.876;
      // The axle shadows meet the loaded tyres at the 38 mm quay datum.
      shadow(cx,.054,z,.294,.393,.211,.89);
      line(trim,iron,[x+s*.852,.442,z],[x+s*.946,.442,z],.422);
      line(trim,rubber,[x+s*.742,.405,z],[x+s*1.009,.405,z],.381);
      line(trim,rim,[x+s*1.014,.405,z],[x+s*1.036,.405,z],.226);
      line(trim,iron,[x+s*1.037,.405,z],[x+s*1.056,.405,z],.119);
      box(trim,rubber,cx,.384,z+.398,.25,.399,.057,.028);
    }
  }
}

function terminal(t){
  const {box,line,wall,trim,roof,light}=t;
  // Clear the swept nose of a sedan at the closed end of the spur,
  // 6.75 m of playable shoulder plus the vehicle overhang from (24,-54).
  t.shadow(18,.052,-41.68,8.96,5.35,.94,.64);
  box(wall,stone,18,.19,-41.68,9,.35,5.39);
  box(wall,stone,20.99,.126,-44.56,1.68,.197,.4);
  box(wall,cream,18,1.78,-41.72,8.3,3.34,5.2);
  box(roof,0x8e8c83,18,3.56,-42.8,9.47,.25,7.24,.034);
  box(trim,iron,17.31,3.43,-46.46,3.74,.66,.15);
  for(const x of [13.69,20.14])box(trim,iron,x,1.83,-45.26,.15,3.68,.15);
  for(const x of [15.53,17.23,19.04]){
    box(trim,glass,x,2.02,-44.34,1.56,1.6,.10);
    for(const y of [1.2,2.4,2.86])box(trim,iron,x,y,-44.43,1.64,.08,.16);
    box(trim,iron,x,2.02,-44.43,.07,1.64,.16);
  }
  box(trim,stone,17.28,1.15,-44.5,5.42,.12,.48);
  box(trim,0x405052,20.99,1.54,-44.35,1.39,2.39,.20);
  box(trim,glass,20.99,2.02,-44.50,1.17,1.15,.13);
  box(trim,brass,21.47,1.25,-44.49,.083,.25,.13);
  box(trim,wood,20.99,.54,-44.49,1.35,.28,.066);
  box(trim,oxide,24,1.63,-44.1,1.24,1.58,.24);
  for(const x of [23.59,24.41])box(trim,iron,x,.51,-44.08,.075,1.1,.075);
  box(trim,iron,24,2.56,-44.15,1.45,.08,.57);
  box(light,0xffcc80,21,3.42,-45.24,.53,.08,.15);
  utilityTruck(t,7.12,0xb09a66,false);utilityTruck(t,10.86,0xabb0a7,true);

  // The deck reaches the shore just outside the closed end of the existing
  // quay rail. A narrow footway returns behind it to the passenger shelter.
  box(wall,stone,58.82,-.24,-51.41,14.30,.68,2.54);
  box(wall,stone,62,-.22,-22.8,6,.61,59.82);
  box(wall,0x635f56,62,-.58,21.88,6,1.29,30);
  for(let i=0;i<8;i++){
    const z=-15+i*7.14;
    for(const side of [-1,1]){
      const x=62+side*2.15;
      line(wall,stone,[x,-13.3,z],[x,-.17,z],.38);
      box(trim,wood,x+side*.91,-1.93,z,.24,4.21,.46);
      line(trim,iron,[x,.03,z],[x,.48,z],.19);
      line(trim,oxide,[x,.44,z],[x,.53,z],.268);
    }
  }
  for(const x of [59.29,64.72]){
    const limit=x<62?36:12;
    for(let z=-34;z<=limit;z+=5)box(trim,iron,x,.54,z,.076,1.06,.076);
    for(const y of [.52,1.04])box(trim,iron,x,y,(limit-34)*.5,.06,.06,limit+34);
  }
  // The gangway rests raised, with a worn timber tread and side rails.
  box(trim,wood,66.4,.38,21,2.8,.16,2.45);
  for(const z of [19.8,22.2]){
    for(const x of [65,67.69])box(trim,iron,x,.82,z,.062,1.04,.062);
    box(trim,iron,66.4,1.34,z,2.78,.057,.057);
  }
  for(const z of [6.42,20.70,34.98]){
    let a;
    for(let i=0;i<=24;i++){
      const u=i*Math.PI/6,r=.4+i*.012;
      const b=[64.15+Math.cos(u)*r,.14+i*.005,z+Math.sin(u)*r];
      if(a)line(trim,0x957c5c,a,b,.046);
      a=b;
    }
  }
}

export function makeLanding(world){
  const group=new THREE.Group();
  const wall=new MeshStandardNodeMaterial({roughness:.84});
  world.architecture?.apply(wall,'plaster');
  configureAuthoredWeathering(wall,'plaster',world.surfaceUniforms?.surfaceWetness);
  quayTide(wall,-2.4);
  const roof=new MeshStandardNodeMaterial({color:slate,roughness:.78});
  world.architecture?.apply(roof,'slate');
  for(const m of [wall,roof])configureSnowMaterial(m,world.surfaceUniforms?.surfaceSnow);
  const trim=new MeshStandardNodeMaterial({roughness:.64,metalness:.18});
  configureAuthoredWeathering(trim,'paint',world.surfaceUniforms?.surfaceWetness);
  // The caretaker leaves the porch lit in daylight too. Bake its short
  // Lambert falloff into these two finishes in the site frame, preserving
  // albedo, cracks and wear. No new light slots or shadow passes.
  const toBulb=vec3(34,2.72,-79.92).sub(positionLocal);
  const d2=dot(toBulb,toBulb);
  const wash=max(0,dot(normalLocal,toBulb)).mul(max(0,d2.mul(-.054).add(1))).div(d2.add(.44).pow(1.5));
  for(const m of [wall,trim])m.emissiveNode=vec3(7.6,3.24,1.02).mul(wash).mul(diffuseColor.rgb);
  const light=new MeshBasicNodeMaterial();light.color.setScalar(4.4);
  const shadows=contactShadows(group);
  const t={...kit(group),wall,trim,light,roof,shadow:shadows.patch};
  cottage(t);terminal(t);schedule(group);
  t.finish();shadows.finish();
  group.userData.practicalLights=[
    {kind:'porch',position:[34,2.63,-80.12],target:[34,.1,-78.55],power:94,range:7,angle:1.17,color:0xffb46a},
    {kind:'porch',position:[21,3.32,-45.24],target:[21,.13,-45.4],power:95,range:7,angle:1.2,color:0xffc486}
  ];
  return group;
}

// Half-breadths measured at successive transverse frames. The white rubbing
// strake sweeps up into the bow, above the dark anti-fouling paint.
function hull(m){
  const frames=[[-11,2.46,.15],[-8,3.31,0],[3,3.45,0],[7,2.88,.12],[10,1.48,.35],[12.4,.07,.63]];
  const g=new THREE.BufferGeometry(),positions=[],colors=[],indices=[];
  const bands=[[-1.2,.76,0x57463c],[-.08,.94,0x283940],[1.28,1,0xb1aaa1],[1.39,1,0x293236],[1.58,1,0xd6d3ba],[2.02,.99,0x6b6556]];
  function quad(a,b,c,d,tint){
    const offset=positions.length/3,color=new THREE.Color(tint);
    for(const p of [a,b,c,d]){positions.push(...p);colors.push(color.r,color.g,color.b);}
    indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  }
  function point(i,k,side){
    const [z,w,rise]=frames[i],[y,scale]=bands[k];
    return [side*w*scale,y+rise,z];
  }
  const last=frames.length-1,top=bands.length-1;
  for(let k=0;k<top;k++){
    for(let i=0;i<last;i++)for(const side of [-1,1]){
      const j=side>0?i:i+1;
      quad(point(j,k,side),point(j,k+1,side),point(j+side,k+1,side),point(j+side,k,side),bands[k][2]);
    }
    for(const end of [0,last]){
      const s=end?1:-1;
      quad(point(end,k,-s),point(end,k,s),point(end,k+1,s),point(end,k+1,-s),bands[k][2]);
    }
  }
  for(let i=0;i<last;i++)quad(point(i,top,-1),point(i+1,top,-1),point(i+1,top,1),point(i,top,1),bands[top][2]);
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;return mesh;
}

// Four fading foam strips at the authored water datum. Water waves perturb
// normals only, so the wake doesn't require reflection passes or wave queries.
function wake(){
  const g=new THREE.BufferGeometry(),positions=[],colors=[],indices=[];
  for(const s of [-1,1])for(const bow of [false,true]){
    for(let i=0;i<=48;i++){
      const d=i/48;
      for(let j=0;j<3;j++){
        const x=bow?1.75+d*11:1.27+d*2.43;
        const z=bow?9-d*49:-10-d*42;
        const foam=.77+.16*Math.sin(i*2.5*s)+.067*Math.cos(i*1.1);
        const width=(bow?.22:1.18)+d*1.37;
        const u=positions.length/3;
        positions.push(s*(x+width*(j-1)+Math.sin(i*.79)*.13),.041,z);
        colors.push(.68,.76,.74,j===1?.63*foam*(1-d):0);
        if(i&&j)indices.push(u-4,u-1,u,u-4,u,u-3);
      }
    }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));g.setIndex(indices);
  const m=new MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  m.forceSinglePass=true;
  return new THREE.Mesh(g,m);
}

export function makeFerry({crossing=false}={}){
  const root=new THREE.Group(),vessel=new THREE.Group(),foam=wake();
  root.name=crossing?'Greywater car ferry':'Lantern launch';root.add(vessel,foam);
  if(crossing){
    // The county service has a long vehicle deck and a shallower silhouette
    // than the short mail launch. Keep the wake inside the surveyed channel.
    vessel.scale.set(2.26,2.03,2.85);
    foam.scale.set(1.92,1,1.71);
  }
  const paint=new MeshStandardNodeMaterial({roughness:.54,metalness:.14,alphaHash:true});
  const hullPaint=new MeshStandardNodeMaterial({roughness:.51,metalness:.14,vertexColors:true,alphaHash:true});
  const lamps=new MeshBasicNodeMaterial({alphaHash:true});
  // Keep the running lights readable after the unlit hull recedes into
  // the shower. Distance falloff for the crossing is applied below.
  lamps.color.setScalar(3);
  if(crossing)lamps.fog=false;
  const {box,line,finish}=kit(vessel);
  vessel.add(hull(hullPaint));
  const b=(...args)=>box(paint,...args);
  b(white,0,3.15,-.25,5.38,2.42,13.64); // enclosed saloon
  b(cream,0,4.39,-.35,6.13,.23,15.11);
  b(white,0,5.61,3.04,5.28,2.23,4.94);
  b(cream,0,6.82,3.04,5.83,.23,5.43);
  b(iron,0,6.69,3.04,5.75,.09,5.34);
  for(const s of [-1,1]){
    if(crossing){
      // Warm wheelhouse and saloon panes belong to the navigation-light
      // batch. Leave slim mullions and two dark vents below the promenade.
      b(iron,s*2.71,3.43,-.25,.07,1.17,13.32);
      for(let i=0;i<13;i++)
        box(lamps,i%3?0xffcb87:0xffe3ac,s*2.77,3.45,i-6.25,.1,.84,.65);
      for(let i=0;i<5;i++)
        box(lamps,0xffe5b6,s*2.69,5.91,i*.92+1.23,.12,.8,.68);
      b(iron,s*2.68,2.62,-4,.14,.34,1.2);
      b(iron,s*2.68,2.62,4,.14,.34,1.2);
      b(cream,s*2.05,2.86,-9.1,.18,1.65,3.52);
      line(paint,iron,[s*2,3.64,-10.6],[s*1.8,5.7,-6.5],.055);
    }else{
      for(let i=0;i<8;i++)b(glass,s*2.72,3.49,i*1.54-5.88,.08,1.01,1.22);
      for(let i=0;i<3;i++)b(glass,s*2.68,5.99,i*1.56+1.47,.08,1.02,1.42);
    }
    for(const x of [-1.8,-.6,.6,1.8]){
      b(glass,x,6,3.04+s*2.49,1.07,.97,.08);
      b(glass,x,3.53,-.25+s*6.84,.96,.90,.09);
    }
    const x=s*2.94;
    for(let i=0;i<=7;i++)b(cream,x,5.00,-7.8+i*1.15,.06,1.02,.06);
    for(const y of [4.92,5.47])b(white,x,y,-3.77,.064,.06,8.06);
    for(const z of [-4.72,-3.47]){
      line(paint,white,[s*1.25,4.94,z],[s*2.33,4.94,z],.38);
      line(paint,iron,[s*1.76,4.94,z],[s*1.89,4.94,z],.40);
    }
    line(paint,slate,[s*2.32,3.38,-7],[0,8.52,1.81],.036);
    box(lamps,s<0?0x81e3b8:0xee4f30,s*2.78,6.98,5.37,.28,.21,.21);
  }
  if(crossing){
    b(slate,0,2.95,-10.76,4.2,1.88,.15);
    b(cream,0,3.95,-10.76,4.3,.14,.18);
    line(paint,iron,[0,4.53,-6.5],[0,9.55,-6.5],.074);
    b(cream,0,7.95,-6.5,3.36,.12,.13);
    box(lamps,0xffdfa4,0,9.59,-6.5,.22,.21,.20);
  }
  b(oxide,0,5.66,-2.48,1.67,2.65,2.04);
  b(iron,0,7.04,-2.48,1.73,.54,2.08);
  line(paint,iron,[0,6.94,1.81],[0,10.54,1.81],.107);
  b(white,0,8.51,1.81,3.83,.13,.20);
  b(cream,0,9.33,1.81,2.04,.29,.43);
  box(lamps,0xffdfa4,0,10.61,1.81,.23,.27,.22);
  box(lamps,0xffe0a9,0,4.48,-7.96,.29,.17,.17);
  finish();
  return {root,move(course,t,level,weather){
    const {x,z,yaw,visibility,speed}=course;
    root.visible=visibility>0;
    if(!root.visible)return;
    root.position.set(x,level,z);root.rotation.y=yaw;
    const gust=clamp(weather?.wind??.3,0,1);
    vessel.position.y=(.059+.037*gust)*Math.sin(t*1.9);
    vessel.rotation.x=.01*Math.sin(t*1.7);
    vessel.rotation.z=(.013+.018*gust)*Math.sin(t*1.32);
    if(crossing)lamps.color.setScalar(4.6*Math.exp(-.0044*(course.range??180)));
    paint.opacity=hullPaint.opacity=lamps.opacity=visibility;
    foam.material.opacity=visibility*speed*(.83+.13*Math.sin(t*3.9));
  }};
}
