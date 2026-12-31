import {PracticalPointLight} from './render/practical-lights.js';
import {createMountTransform} from './engine-mounts.js';
import {MeshStandardNodeMaterial} from './render/materials.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {createCabinDisplayPainter} from './cabin-displays.js';
import {createCaretakerCabin} from './caretaker-cabin.js';
import * as THREE from 'three';
import {createWorldRadio} from './world-radio.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createWeatherGlass } from './glass.js';
import { createCabinMirrors } from './mirrors.js';
import {fitVehicleMirrors} from './vehicle-fit.js';
import {createDriver,loadDriverAsset} from './driver.js';
import {createHeadlamps} from './headlamps.js';
import {createCoachworkProbe} from './render/coachwork.js';
import {createVehicleFinish} from './vehicle-materials.js';
import {configureLocalView} from './render/local-view.js';

// The jacket stays planted in the seat. Fit a 47 mm belt once from the
// right B-pillar over the shoulder to the inboard buckle. Weave edges and
// webbing share a single strip, including in the mirrors.
function shoulderBelt(cabin){
  const path=new THREE.CatmullRomCurve3([
    [.689,1.222,.414],[.634,1.189,.129],[.56,1.157,-.092],[.545,1.129,-.158],
    [.531,1.075,-.206],[.49,1.018,-.226],[.441,.948,-.232],[.39,.873,-.223],
    [.329,.78,-.211],[.28,.71,-.19],[.221,.64,-.14],[.177,.575,-.09],[.169,.50,-.051]
  ].map(p=>new THREE.Vector3(...p)));
  const width=new THREE.Vector3(),across=new THREE.Vector3(.82,-.56,0);
  const positions=[],colors=[],indices=[];
  for(let i=0;i<=36;i++){
    const t=i/36,center=path.getPoint(t),along=path.getTangent(t);
    width.set(0,-1,0).lerp(across,THREE.MathUtils.smoothstep(t,0,.24));
    width.addScaledVector(along,-width.dot(along)).normalize();
    for(const [u,color] of [[-1,.012],[-.87,.035],[-.8,.014],[.8,.014],[.87,.035],[1,.012]]){
      const index=positions.length/3;
      positions.push(...center.clone().addScaledVector(width,.0235*u).toArray());
      colors.push(color,color*.93,color*.86);
      if(i>0&&u>-1)indices.push(index-7,index-6,index-1,index-1,index-6,index);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const belt=new THREE.Mesh(geometry,new MeshStandardNodeMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.89}));
  belt.name='Right shoulder belt';belt.layers.set(1);belt.receiveShadow=true;cabin.add(belt);
}

// One small linear lens map for both clusters. Two reflector cups, a gasket
// and the ridges in the diffuser stay stable at distance through mipmapping.
function tailLenses(cabin){
  const width=128,height=48,data=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=(i+.5)/width,y=(j+.5)/height;
    const rim=Math.min(x,1-x,y*.38,(1-y)*.38,Math.abs(x-.5)*2);
    const bulb=Math.exp(-(((x%0.5)-.25)**2*85+(y-.5)**2*12));
    const flute=.72+.28*THREE.MathUtils.smoothstep(Math.abs(j%12-6),0,3);
    const prism=(.88+.06*Math.sin(j*1.4)+.06*Math.cos(i*1.27))*flute;
    const red=(.066+bulb*.934)*prism*THREE.MathUtils.smoothstep(rim,.025,.063);
    data.set([red*255,red*(4+bulb*15),red*(1+bulb*4),255],(j*width+i)*4);
  }
  const map=new THREE.DataTexture(data,width,height);
  map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  const running=new MeshStandardNodeMaterial({name:'Twin red reflectors',color:0x6c130c,emissive:0xff9384,emissiveMap:map,emissiveIntensity:0,roughness:.24});
  const reverse=new MeshStandardNodeMaterial({color:0xaca98f,emissive:0xffefc5,emissiveIntensity:0,roughness:.31});
  const pair=(name,material,x,w,h)=>{
    // The cluster leans out towards the top and tapers back at the wing.
    // Keep the emitters ~3 mm above the donor lens, including at its edges.
    const halves=[-x,x].map(cx=>{
      const face=new THREE.PlaneGeometry(w,h).translate(cx,.736,0);
      const p=face.attributes.position;
      for(let i=0;i<p.count;i++)p.setZ(i,2.4038+.06*(p.getY(i)-.736)-.018*(Math.abs(p.getX(i))-.64));
      face.computeVertexNormals();
      return face;
    });
    const lens=new THREE.Mesh(mergeGeometries(halves),material);
    lens.name=name;cabin.add(lens);
    halves.forEach(g=>g.dispose());
  };
  pair('Rear running lenses',running,.64,.314,.113);
  pair('Reverse lenses',reverse,.4,.084,.068);
  // Fit the plate to the recess above the bumper, preserving the source trim.
  const plate=document.createElement('canvas');
  plate.width=384;plate.height=132;
  const ctx=plate.getContext('2d');
  ctx.fillStyle='#514d41';ctx.fillRect(0,0,384,132);
  ctx.fillStyle='#c6b99a';ctx.fillRect(6,6,372,120);
  ctx.fillStyle='#26302b';ctx.textAlign='center';
  ctx.font='bold 20px sans-serif';ctx.fillText('M E R E   C O U N T Y',192,31);
  ctx.font='bold 80px monospace';ctx.fillText('EW 417',192,105);
  for(const x of [23,361])for(const y of [22,110]){
    ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
  }
  const registration=new THREE.CanvasTexture(plate);
  registration.colorSpace=THREE.SRGBColorSpace;registration.anisotropy=4;
  const badge=new THREE.Mesh(new THREE.PlaneGeometry(.428,.147),
    new MeshStandardNodeMaterial({map:registration,roughness:.46,metalness:.18}));
  badge.name='Registration plate';
  badge.position.set(0,.715,2.411);badge.rotation.x=-.068;
  cabin.add(badge);
  return {running,reverse};
}

// The user's dirty-car.zip, converted from FBX with its supplied worn textures.
export async function createCockpit(camera, renderer, scene, {mobile=false,passenger=false,plain=false,storyLens=false}={}) {
  const [gltf,metadata,driverAsset]=await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(mobile ? '/assets/phone/sedan.glb' : '/assets/uploaded-car.glb'),
    fetch('/assets/uploaded-car-surfaces.json').then(r=>{if(!r.ok)throw Error('Uploaded vehicle metadata unavailable');return r.json();}),
    loadDriverAsset(mobile),
  ]);
  const {fits:mirrorFits,anchor:mirrorAnchor}=fitVehicleMirrors(metadata);
  const cabin=new THREE.Group();cabin.name='Uploaded weathered sedan';scene.add(cabin);
  const coachwork=createCoachworkProbe(renderer);
  const glazing=createWeatherGlass({renderer,camera,coachwork});let viewMode='cockpit',sourceBodyMap;const wheelYawInverse=new THREE.Quaternion();
  const actualWheel=new THREE.Group();actualWheel.name='Authored sedan steering wheel';actualWheel.position.fromArray(metadata.steering.pivot);cabin.add(actualWheel);
  const steeringAxis=new THREE.Vector3().fromArray(metadata.steering.axis).normalize(),wheel=new THREE.Object3D();
  const lever=new THREE.Group();lever.name='Authored transmission selector';lever.position.fromArray(metadata.selector.pivot);cabin.add(lever);
  const wheelRigs=metadata.wheels.map((def,index)=>{const steer=new THREE.Group(),spin=new THREE.Group();steer.name=def.node+'_steer';spin.name=def.node+'_spin';steer.position.fromArray(def.center);steer.add(spin);cabin.add(steer);return{...def,index,steer,spin,contact:false,suspensionLength:metadata.vehicleConfig.suspensionRest};});
  const mountBody=createMountTransform(THREE),wheelRoots=wheelRigs.map(r=>r.steer);
  const wipers=metadata.wipers.map(def=>{const group=new THREE.Group();group.name=def.node;group.position.fromArray(def.pivot);cabin.add(group);return{...def,group,pivot:new THREE.Vector3().fromArray(def.pivot),axis:new THREE.Vector3().fromArray(def.axis)};});
  gltf.scene.updateMatrixWorld(true);
  function floatAttribute(attribute){const result=new Float32Array(attribute.count*attribute.itemSize);for(let i=0;i<attribute.count;i++)for(let c=0;c<attribute.itemSize;c++)result[i*attribute.itemSize+c]=attribute.getComponent(i,c);return new THREE.BufferAttribute(result,attribute.itemSize);}
  const wiperFinish=new MeshStandardNodeMaterial({name:'Wiper graphite and rubber',vertexColors:true,roughness:.61,metalness:.25,side:THREE.DoubleSide});
  const bodyMeshes=[],finishes=new Map();
  gltf.scene.traverse(node=>{
    if(!node.isMesh)return;
    const geometry=node.geometry.clone();for(const key of ['position','normal'])if(geometry.attributes[key])geometry.setAttribute(key,floatAttribute(geometry.attributes[key]));geometry.applyMatrix4(node.matrixWorld);
    if(node.name==='Vehicle_Body'){
      sourceBodyMap=node.material.map;
      // Re-aim the original mirror housings as well as their reflective faces.
      const p=geometry.attributes.position,n=geometry.attributes.normal,vertex=new THREE.Vector3();
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const fit=mirrorFits.find(f=>f.name==='rearMirror'?Math.abs(x)<.125&&y>1.23&&y<1.335&&z>-.457&&z<-.401:
          Math.sign(x)===(f.name==='leftMirror'?-1:1)&&Math.abs(x)>.869&&Math.abs(x)<1.076&&y>.925&&y<1.047&&z>-.604&&z<-.525);
        if(fit){vertex.set(x,y,z).sub(fit.oldCenter).applyQuaternion(fit.rotation).add(fit.center);p.setXYZ(i,vertex.x,vertex.y,vertex.z);if(n){vertex.fromBufferAttribute(n,i).applyQuaternion(fit.rotation);n.setXYZ(i,vertex.x,vertex.y,vertex.z);}}
      }
      p.needsUpdate=true;
    }
    if(node.name==='Weather_Glass')glazing.setSourceTexture(node.material.map);
    let material=node.name==='Weather_Glass'?glazing.material:node.material;
    if(material.name==='Uploaded_body'){
      if(!finishes.has(material))finishes.set(material,createVehicleFinish(material,coachwork));
      material=finishes.get(material).material;
    }else if(material!==glazing.material){material.envMapIntensity=.55;material.roughness=Math.max(.82,material.roughness);}
    material.side=THREE.DoubleSide;
    const mesh=new THREE.Mesh(geometry,material);mesh.name=node.name;const tire=wheelRigs.find(r=>r.node===node.name),wiper=wipers.find(w=>w.node===node.name);
    if(wiper)mesh.material=wiperFinish;
    const target=node.name==='Authored_Steering'?actualWheel:node.name===metadata.selector.node?lever:tire?tire.spin:wiper?wiper.group:null;
    if(target){const pivot=tire?tire.steer.position:target.position;geometry.translate(-pivot.x,-pivot.y,-pivot.z);target.add(mesh);}else cabin.add(mesh);
    geometry.computeBoundingSphere();mesh.receiveShadow=false;mesh.castShadow=false;if(material!==glazing.material)bodyMeshes.push(mesh);
    if(material===glazing.material)glazing.bindMesh(mesh,cabin);
  });
  glazing.attachWipers(wipers,metadata.windshield);
  const headlamps=createHeadlamps(cabin,cabin.getObjectByName('Vehicle_Body').geometry,sourceBodyMap,storyLens);
  let passengerDoor=null;
  if(passenger){
    const [{createRearPassengerDoor},definition]=await Promise.all([import('./rear-passenger-door.js'),fetch('/assets/uploaded-car-rear-door.json').then(r=>{if(!r.ok)throw Error('Rear door fit unavailable');return r.json();})]);
    passengerDoor=createRearPassengerDoor(cabin,cabin.getObjectByName('Vehicle_Body'),definition);bodyMeshes.push(passengerDoor.mesh);
  }
  const driver=await createDriver({cabin,camera,steering:metadata.steering,asset:driverAsset});
  if(plain){
    // Preserve the texture and differentiate the leather hands from the
    // dark knit sleeves, particularly in the unlit dashboard insert.
    const materials=new Set();
    driver.root.traverse(node=>{if(node.material?.name==='Worn leather gloves')materials.add(node.material);});
    for(const m of materials){m.color.multiplyScalar(1.85);m.roughness=.48;}
  }
  const {running:rearLampMaterial,reverse:reverseLampMaterial}=tailLenses(cabin);
  let brakeLamps=false;
  const fill=new PracticalPointLight(0xfff0da,.48,1.52,1);fill.position.set(.15,1.36,-.33);cabin.add(fill);
  const charcoal=new MeshStandardNodeMaterial({color:0x242925,roughness:.8});
  let displayGear='D1',engineRpm=850,shiftPulse=0;

  const surfaces=metadata.surfaces;
  const gauge=surfaces.speedometer,odoCenter=new THREE.Vector3().fromArray(gauge.center).addScaledVector(new THREE.Vector3().fromArray(gauge.v),-.026).addScaledVector(new THREE.Vector3().fromArray(gauge.normal),.004);
  surfaces.odometer={...gauge,center:odoCenter.toArray(),width:.052,height:.010,outline:[[-.026,-.005],[.026,-.005],[.026,.005],[-.026,.005]]};
  const interactive=[];
  function surface(def,geometry,material,offset=.002){const group=new THREE.Group();group.position.fromArray(def.center);const n=new THREE.Vector3().fromArray(def.normal);group.position.addScaledVector(n,offset);group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().fromArray(def.u),new THREE.Vector3().fromArray(def.v),n));cabin.add(group);const mesh=new THREE.Mesh(geometry,material);group.add(mesh);return {group,mesh};}
  function surfaceGeometry(def){const shape=new THREE.Shape(def.outline.map(p=>new THREE.Vector2(...p)));const geometry=new THREE.ShapeGeometry(shape);const pos=geometry.attributes.position;for(let i=0;i<pos.count;i++)geometry.attributes.uv.setXY(i,pos.getX(i)/def.width+.5,pos.getY(i)/def.height+.5);return geometry;}
  function display(def,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;const result=surface(def,surfaceGeometry(def),new MeshBasicNodeMaterial({map:texture,toneMapped:false}));return{...result,canvas:c,ctx:c.getContext('2d'),texture};}
  const speedScreen=display(surfaces.odometer,512,96),radioScreen=display(surfaces.radio,768,144);
  // Reproject the uploaded gauge artwork; remove only its baked red needle so
  // the new physical needle is the single moving indicator on the original dial.
  const atlas=document.createElement('canvas');atlas.width=sourceBodyMap.image.width;atlas.height=sourceBodyMap.image.height;const atlasContext=atlas.getContext('2d',{willReadFrequently:true});atlasContext.drawImage(sourceBodyMap.image,0,0);const atlasData=atlasContext.getImageData(0,0,atlas.width,atlas.height).data;
  const gaugeFaces=[];
  function analogGauge(def){
    const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),pixels=ctx.createImageData(256,256),radius=def.radius;
    function sample(x,y){const u=def.uvCenter[0]+def.uvU[0]*x+def.uvV[0]*y,v=def.uvCenter[1]+def.uvU[1]*x+def.uvV[1]*y;const px=Math.max(0,Math.min(atlas.width-1,Math.round(u*atlas.width))),py=Math.max(0,Math.min(atlas.height-1,Math.round(v*atlas.height))),i=(py*atlas.width+px)*4;return[atlasData[i],atlasData[i+1],atlasData[i+2]];}
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){const dx=(x/255-.5)*radius*2,dy=(.5-y/255)*radius*2,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);let rgb=sample(dx,dy);if(r<radius*.82&&rgb[0]>rgb[1]*1.28+3&&rgb[0]>rgb[2]*1.18+3){const left=sample(Math.cos(a-.22)*r,Math.sin(a-.22)*r),right=sample(Math.cos(a+.22)*r,Math.sin(a+.22)*r);rgb=left.map((v,i)=>(v+right[i])*.5);}const i=(y*256+x)*4;pixels.data.set([...rgb,255],i);}ctx.putImageData(pixels,0,0);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const face=surface(def,new THREE.CircleGeometry(radius,64),new MeshStandardNodeMaterial({map:tex,roughness:.78,metalness:.03,emissiveMap:tex,emissive:plain?0xffbe79:0xffffff,emissiveIntensity:.14}),.0012);
    gaugeFaces.push(face.mesh.material);
    const needle=new THREE.Group();needle.position.z=.0015;face.group.add(needle);const shape=new THREE.Shape();shape.moveTo(-radius*.022,-radius*.12);shape.lineTo(-radius*.010,radius*.73);shape.lineTo(radius*.010,radius*.73);shape.lineTo(radius*.022,-radius*.12);shape.closePath();needle.add(new THREE.Mesh(new THREE.ShapeGeometry(shape),new MeshBasicNodeMaterial({color:0xa36b51})));const hub=new THREE.Mesh(new THREE.CircleGeometry(radius*.085,16),charcoal);hub.position.z=.001;needle.add(hub);return needle;
  }
  const speedNeedle=analogGauge(surfaces.speedometer),needle=analogGauge(surfaces.tachometer),fuelNeedle=analogGauge(surfaces.fuel);fuelNeedle.rotation.z=-.7;
  const mirrors=createCabinMirrors({surfaces,cabin,camera,renderer,scene,mobile,surface});
  const anchor=new THREE.Mesh(new THREE.BoxGeometry(.055,.015,.055),charcoal);anchor.position.copy(mirrorAnchor);anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3().fromArray(metadata.windshield.normalOut));cabin.add(anchor);
  const stemStart=mirrorAnchor.clone(),stemEnd=new THREE.Vector3().fromArray(surfaces.rearMirror.center).add(new THREE.Vector3(0,.02,-.015));
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.008,.009,stemStart.distanceTo(stemEnd),8),charcoal);stem.position.copy(stemStart).add(stemEnd).multiplyScalar(.5);stem.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),stemEnd.sub(stemStart).normalize());cabin.add(stem);
  const radio=createWorldRadio({nightDesk:!storyLens});
  let odometer=0,lastSpeed=0,frames=0,saveTime=0;
  try{odometer=Math.max(0,Number(localStorage.getItem('everwild.distance'))||0);}catch{}
  function power(){return radio.power();}
  function tune(direction=1){return radio.tune(direction);}
  radioScreen.mesh.userData.action=hit=>hit.uv.x<.16?tune(-1):hit.uv.x>.84?tune(1):power();interactive.push(radioScreen.mesh);
  const paintDisplay=createCabinDisplayPainter(speedScreen,radioScreen);
  function paintDisplays(state){paintDisplay(displayGear,odometer,radio.enabled?(state??radio.state):null);}
  radio.subscribe(paintDisplays);
  const caretaker=createCaretakerCabin(cabin,surfaces.rearMirror,interactive,undefined,plain);
  shoulderBelt(cabin);
  configureLocalView(cabin);
  function click(ndc){if(viewMode!=='cockpit')return false;cabin.updateMatrixWorld(true);const ray=new THREE.Raycaster();ray.setFromCamera(ndc,camera);const hit=ray.intersectObjects(interactive,false)[0];if(!hit)return false;hit.object.userData.action(hit);return true;}
  let grip=0;
  return {coachwork,cabinFill:fill,reachKey(amount){grip=amount;},cabin,caretaker,glazing,passengerDoor,mirrors,wheel,click,radio,radioPower:power,radioTune:tune,headlamps,driverEye:driver.eye,rideHeight:metadata.rideHeight,bodyToModelY:metadata.bodyToModelY,vehicleConfig:metadata.vehicleConfig,setMirrorRefreshRate:hz=>mirrors.setRefreshRate(hz),
    setViewMode(mode){
      viewMode=mode==='third-person'?'third-person':'cockpit';
      if(viewMode!=='cockpit'&&caretaker.logOpen)caretaker.stowLog();
      // Keep the shader light count stable: toggling visibility recompiles
      // every lit material on the first switch to the exterior view.
      driver.setViewMode(viewMode);
      glazing.setExterior(viewMode==='third-person');
      mirrors.setMode(viewMode);for(const mesh of bodyMeshes){mesh.castShadow=viewMode==='third-person';mesh.receiveShadow=viewMode==='third-person';}
    },
    targets(){cabin.updateMatrixWorld(true);return Object.fromEntries([['radio',radioScreen.mesh],['power',radioScreen.mesh],['microphone',caretaker.microphone],['logbook',caretaker.logbook]].map(([name,m])=>{const p=m.getWorldPosition(new THREE.Vector3()).project(camera);return[name,[p.x,p.y]];}));},
    get state(){const radioState=radio.state;return{caretaker:caretaker.state,glass:glazing.state,coachwork:coachwork.state,driver:driver.state,asset:'User-provided weathered sedan / dirty-car.zip',style:'original worn interior',viewMode,brakeLamps,tailIntensity:rearLampMaterial.emissiveIntensity,reverseLamps:reverseLampMaterial.emissiveIntensity>1,gear:displayGear,rpm:engineRpm,selectorAngle:lever.rotation.x,selectorMeshCount:lever.children.length,wheels:wheelRigs.map(r=>({name:r.node,index:r.index,steering:r.steer.rotation.y,rotation:r.spin.rotation.x,suspensionLength:r.suspensionLength,contact:r.contact,centerLocal:r.steer.position.toArray(),centerWorld:r.steer.getWorldPosition(new THREE.Vector3()).toArray(),radius:r.radius,meshCount:r.spin.children.length,forwardLocal:new THREE.Vector3(0,0,-1).applyQuaternion(r.steer.quaternion).toArray()})),mirrors:3,mirrorDetails:mirrors.state,speedometerAngle:speedNeedle.rotation.z,rpmAngle:needle.rotation.z,odometer,speed:lastSpeed,station:radioState.station.name,radioOn:radioState.enabled,radio:radioState,wheelAngle:wheel.rotation.z,meshWheelAngle:2*Math.atan2(actualWheel.quaternion.x*steeringAxis.x+actualWheel.quaternion.y*steeringAxis.y+actualWheel.quaternion.z*steeringAxis.z,actualWheel.quaternion.w)};},
    update(speed,dt,car,position,weather={},vehicleState={},braking=false,renderMain=null){
      const drivetrain=vehicleState.drivetrain||{};
      const previousGear=displayGear;displayGear=drivetrain.displayGear||'D1';engineRpm=drivetrain.damage?.wrecked?0:drivetrain.rpm??850;
      shiftPulse=drivetrain.shifting?Math.sin((drivetrain.shiftProgress||0)*Math.PI):0;
      const selectorTarget=displayGear==='R'?-.23:(displayGear==='N'||displayGear==='P')?0:.16;
      lever.rotation.x=THREE.MathUtils.damp(lever.rotation.x,selectorTarget+shiftPulse*.035,12,Math.min(dt,.1));
      // Preserve the ribbed glass and dark gasket. Only the reflector cups
      // cross the HDR bloom threshold. Braking is independent of the low beams.
      brakeLamps=!!braking;
      reverseLampMaterial.emissiveIntensity=displayGear==='R'?6:0;
      // The phone resolves the two small running bulbs into a single
      // highlight. Keep the red housing distinct until the pedal is down.
      const daylight=THREE.MathUtils.smoothstep(weather.daylight??1,.14,.82);
      const running=(1.32+3.1*headlamps.level)*(mobile?1-.72*daylight:1);
      rearLampMaterial.emissiveIntensity=brakeLamps?15:headlamps.parking?3.2:
        vehicleState.storyDusk ? 1.03+.76*headlamps.level : running;
      if(displayGear!==previousGear)paintDisplays();
      // Cool diffuse bounce through the roofline. Keep the same physical
      // light in both views, fading with available daylight.
      const returning=vehicleState.returnLight||0;
      // Reuse the warm cabin fill as the courtesy lamp while the
      // passenger door swings. Never add or switch lights mid-shot.
      const courtesy=vehicleState.doorLight?THREE.MathUtils.smoothstep(vehicleState.doorLight,0,.35)*.49:0;
      fill.intensity=(viewMode==='cockpit'?.63:.34)*(.16+.84*(weather.daylight??1))+2.1*returning+courtesy;
      // Move the existing courtesy bounce towards the barrel only for
      // the return. Keep the unpowered instruments dark until ignition.
      fill.position.set(.15-.17*returning,1.36-.12*returning,-.33-.12*returning);
      glazing.update(speed,dt,weather);
      for(const finish of finishes.values())finish.update(weather);
      cabin.position.copy(position);cabin.quaternion.copy(car.quaternion);actualWheel.quaternion.setFromAxisAngle(steeringAxis,wheel.rotation.z);
      for(const rig of wheelRigs){const w=vehicleState.wheels?.[rig.index];if(!w)continue;const axle=w.axle||{x:w.connection.x,y:w.connection.y-w.suspensionLength,z:w.connection.z};rig.steer.position.set(axle.x,axle.y-metadata.bodyToModelY,axle.z);rig.steer.rotation.set(0,w.steering,0);if(w.orientation){wheelYawInverse.copy(rig.steer.quaternion).invert();rig.spin.quaternion.fromArray(w.orientation).premultiply(wheelYawInverse);}else rig.spin.rotation.set(w.rotation,0,0);rig.suspensionLength=w.suspensionLength;rig.contact=w.contact;}
      mountBody(cabin,wheelRoots,vehicleState.motion);
      const power=caretaker.update(dt,vehicleState,camera,speed);
      for(const face of gaugeFaces)face.emissiveIntensity=((plain?.26:.14)+.37*returning)*power+.107*returning;
      if(plain)radioScreen.mesh.material.color.setScalar(.02+.98*power);
      speedScreen.mesh.material.color.setScalar(.18+.82*power);
      cabin.updateMatrixWorld(true);
      driver.update(wheel.rotation.z,dt,drivetrain.handling,caretaker.ignitionBarrel,grip,vehicleState.glance);
      headlamps.updateWorld();
      lastSpeed=Math.abs(speed);odometer+=lastSpeed*dt/3600;saveTime+=dt;needle.rotation.z=Math.PI*.75-Math.min(engineRpm/6000,1)*Math.PI*1.5;speedNeedle.rotation.z=Math.PI*.75-Math.min(lastSpeed/220,1)*Math.PI*1.5;
      if(saveTime>5){try{localStorage.setItem('everwild.distance',String(odometer));}catch{}saveTime=0;}
      if(++frames%5===0)paintDisplays();
      return mirrors.update(viewMode,renderMain);
    }
  };
}
