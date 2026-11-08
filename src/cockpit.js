import {MeshStandardNodeMaterial} from './render/materials.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {radioReadout} from './radio-readout.js';
import * as THREE from 'three';
import {createWorldRadio} from './world-radio.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createWeatherGlass } from './glass.js';
import { createCabinMirrors } from './mirrors.js';
import {fitVehicleMirrors} from './vehicle-fit.js';
import {createDriver} from './driver.js';
import {createHeadlamps} from './headlamps.js';
import {createVehicleFinish} from './vehicle-materials.js';

// The user's dirty-car.zip, converted from FBX with its supplied worn textures.
export async function createCockpit(camera, renderer, scene, {mobile=false}={}) {
  const [gltf,metadata]=await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/uploaded-car.glb'),
    fetch('/assets/uploaded-car-surfaces.json').then(r=>{if(!r.ok)throw Error('Uploaded vehicle metadata unavailable');return r.json();})
  ]);
  const {fits:mirrorFits,anchor:mirrorAnchor}=fitVehicleMirrors(metadata);
  const cabin=new THREE.Group();cabin.name='Uploaded weathered sedan';scene.add(cabin);
  const glazing=createWeatherGlass({renderer,camera});let viewMode='cockpit',sourceBodyMap;
  const actualWheel=new THREE.Group();actualWheel.name='Authored sedan steering wheel';actualWheel.position.fromArray(metadata.steering.pivot);cabin.add(actualWheel);
  const steeringAxis=new THREE.Vector3().fromArray(metadata.steering.axis).normalize(),wheel=new THREE.Object3D();
  const lever=new THREE.Group();lever.name='Authored transmission selector';lever.position.fromArray(metadata.selector.pivot);cabin.add(lever);
  const wheelRigs=metadata.wheels.map((def,index)=>{const steer=new THREE.Group(),spin=new THREE.Group();steer.name=def.node+'_steer';spin.name=def.node+'_spin';steer.position.fromArray(def.center);steer.add(spin);cabin.add(steer);return{...def,index,steer,spin,contact:false,suspensionLength:metadata.vehicleConfig.suspensionRest};});
  const wipers=metadata.wipers.map(def=>{const group=new THREE.Group();group.name=def.node;group.position.fromArray(def.pivot);cabin.add(group);return{...def,group,pivot:new THREE.Vector3().fromArray(def.pivot),axis:new THREE.Vector3().fromArray(def.axis)};});
  gltf.scene.updateMatrixWorld(true);
  function floatAttribute(attribute){const result=new Float32Array(attribute.count*attribute.itemSize);for(let i=0;i<attribute.count;i++)for(let c=0;c<attribute.itemSize;c++)result[i*attribute.itemSize+c]=attribute.getComponent(i,c);return new THREE.BufferAttribute(result,attribute.itemSize);}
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
      if(!finishes.has(material))finishes.set(material,createVehicleFinish(material));
      material=finishes.get(material).material;
    }else if(material!==glazing.material){material.envMapIntensity=.55;material.roughness=Math.max(.82,material.roughness);}
    material.side=THREE.DoubleSide;
    const mesh=new THREE.Mesh(geometry,material);mesh.name=node.name;const tire=wheelRigs.find(r=>r.node===node.name),wiper=wipers.find(w=>w.node===node.name);
    const target=node.name==='Authored_Steering'?actualWheel:node.name===metadata.selector.node?lever:tire?tire.spin:wiper?wiper.group:null;
    if(target){const pivot=tire?tire.steer.position:target.position;geometry.translate(-pivot.x,-pivot.y,-pivot.z);target.add(mesh);}else cabin.add(mesh);
    geometry.computeBoundingSphere();mesh.receiveShadow=false;mesh.castShadow=false;if(material!==glazing.material)bodyMeshes.push(mesh);
    if(material===glazing.material)glazing.bindMesh(mesh,cabin);
  });
  glazing.attachWipers(wipers,metadata.windshield);
  const headlamps=createHeadlamps(cabin,cabin.getObjectByName('Vehicle_Body').geometry,sourceBodyMap);
  const driver=await createDriver({cabin,camera,steering:metadata.steering});
  // Small emissive lenses sit on the original rear lamp cluster; they add no shadow maps.
  const rearLampMaterial=new MeshStandardNodeMaterial({color:0x7b1711,emissive:0xd81808,emissiveIntensity:.16,roughness:.48});
  for(const x of [-.64,.64]){const lens=new THREE.Mesh(new THREE.PlaneGeometry(.34,.07),rearLampMaterial);lens.position.set(x,.73,2.47);cabin.add(lens);}
  const fill=new THREE.PointLight(0xd8d1bc,.42,2.4,1);fill.position.set(.1,1.35,.04);cabin.add(fill);
  const charcoal=new MeshStandardNodeMaterial({color:0x242925,roughness:.8});
  const reverseLampMaterial=new MeshStandardNodeMaterial({color:0xaca98f,emissive:0xffefc5,emissiveIntensity:0,roughness:.4});
  for(const x of [-.40,.40]){const lens=new THREE.Mesh(new THREE.PlaneGeometry(.085,.065),reverseLampMaterial);lens.position.set(x,.73,2.474);cabin.add(lens);}
  let displayGear='D1',engineRpm=850,shiftPulse=0;

  const surfaces=metadata.surfaces;
  const gauge=surfaces.speedometer,odoCenter=new THREE.Vector3().fromArray(gauge.center).addScaledVector(new THREE.Vector3().fromArray(gauge.v),-.026).addScaledVector(new THREE.Vector3().fromArray(gauge.normal),.004);
  surfaces.odometer={...gauge,center:odoCenter.toArray(),width:.052,height:.010,outline:[[-.026,-.005],[.026,-.005],[.026,.005],[-.026,.005]]};
  const interactive=[];
  const front=new THREE.Vector3(0,0,1);
  function surface(def,geometry,material,offset=.002){const group=new THREE.Group();group.position.fromArray(def.center);const n=new THREE.Vector3().fromArray(def.normal);group.position.addScaledVector(n,offset);group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().fromArray(def.u),new THREE.Vector3().fromArray(def.v),n));cabin.add(group);const mesh=new THREE.Mesh(geometry,material);group.add(mesh);return {group,mesh};}
  function surfaceGeometry(def){const shape=new THREE.Shape(def.outline.map(p=>new THREE.Vector2(...p)));const geometry=new THREE.ShapeGeometry(shape);const pos=geometry.attributes.position;for(let i=0;i<pos.count;i++)geometry.attributes.uv.setXY(i,pos.getX(i)/def.width+.5,pos.getY(i)/def.height+.5);return geometry;}
  function display(def,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;const result=surface(def,surfaceGeometry(def),new MeshBasicNodeMaterial({map:texture,toneMapped:false}));return{...result,canvas:c,ctx:c.getContext('2d'),texture};}
  const speedScreen=display(surfaces.odometer,512,96),radioScreen=display(surfaces.radio,768,144);
  // Reproject the uploaded gauge artwork; remove only its baked red needle so
  // the new physical needle is the single moving indicator on the original dial.
  const atlas=document.createElement('canvas');atlas.width=sourceBodyMap.image.width;atlas.height=sourceBodyMap.image.height;const atlasContext=atlas.getContext('2d',{willReadFrequently:true});atlasContext.drawImage(sourceBodyMap.image,0,0);const atlasData=atlasContext.getImageData(0,0,atlas.width,atlas.height).data;
  function analogGauge(def){
    const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),pixels=ctx.createImageData(256,256),radius=def.radius;
    function sample(x,y){const u=def.uvCenter[0]+def.uvU[0]*x+def.uvV[0]*y,v=def.uvCenter[1]+def.uvU[1]*x+def.uvV[1]*y;const px=Math.max(0,Math.min(atlas.width-1,Math.round(u*atlas.width))),py=Math.max(0,Math.min(atlas.height-1,Math.round(v*atlas.height))),i=(py*atlas.width+px)*4;return[atlasData[i],atlasData[i+1],atlasData[i+2]];}
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){const dx=(x/255-.5)*radius*2,dy=(.5-y/255)*radius*2,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);let rgb=sample(dx,dy);if(r<radius*.82&&rgb[0]>rgb[1]*1.28+3&&rgb[0]>rgb[2]*1.18+3){const left=sample(Math.cos(a-.22)*r,Math.sin(a-.22)*r),right=sample(Math.cos(a+.22)*r,Math.sin(a+.22)*r);rgb=left.map((v,i)=>(v+right[i])*.5);}const i=(y*256+x)*4;pixels.data.set([...rgb,255],i);}ctx.putImageData(pixels,0,0);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const face=surface(def,new THREE.CircleGeometry(radius,64),new MeshStandardNodeMaterial({map:tex,roughness:.78,metalness:.03,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.14}),.0012);
    const needle=new THREE.Group();needle.position.z=.0015;face.group.add(needle);const shape=new THREE.Shape();shape.moveTo(-radius*.022,-radius*.12);shape.lineTo(-radius*.010,radius*.73);shape.lineTo(radius*.010,radius*.73);shape.lineTo(radius*.022,-radius*.12);shape.closePath();needle.add(new THREE.Mesh(new THREE.ShapeGeometry(shape),new MeshBasicNodeMaterial({color:0xa36b51})));const hub=new THREE.Mesh(new THREE.CircleGeometry(radius*.085,16),charcoal);hub.position.z=.001;needle.add(hub);return needle;
  }
  const speedNeedle=analogGauge(surfaces.speedometer),needle=analogGauge(surfaces.tachometer),fuelNeedle=analogGauge(surfaces.fuel);fuelNeedle.rotation.z=-.7;
  const mirrors=createCabinMirrors({surfaces,cabin,camera,renderer,scene,mobile,surface});
  const anchor=new THREE.Mesh(new THREE.BoxGeometry(.055,.015,.055),charcoal);anchor.position.copy(mirrorAnchor);anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3().fromArray(metadata.windshield.normalOut));cabin.add(anchor);
  const stemStart=mirrorAnchor.clone(),stemEnd=new THREE.Vector3().fromArray(surfaces.rearMirror.center).add(new THREE.Vector3(0,.02,-.015));
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.008,.009,stemStart.distanceTo(stemEnd),8),charcoal);stem.position.copy(stemStart).add(stemEnd).multiplyScalar(.5);stem.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),stemEnd.sub(stemStart).normalize());cabin.add(stem);
  const radio=createWorldRadio();
  let odometer=0,lastSpeed=0,frames=0,saveTime=0;
  try{odometer=Math.max(0,Number(localStorage.getItem('everwild.distance'))||0);}catch{}
  function power(){return radio.power();}
  function tune(direction=1){return radio.tune(direction);}
  radioScreen.mesh.userData.action=hit=>hit.uv.x<.16?tune(-1):hit.uv.x>.84?tune(1):power();interactive.push(radioScreen.mesh);
  function paintDisplays(){
    const c=speedScreen.ctx;c.fillStyle='#292b24';c.fillRect(0,0,512,96);c.fillStyle='#b1ac93';c.textAlign='center';c.textBaseline='middle';c.font='46px monospace';c.fillText(displayGear,55,50);c.fillText(odometer.toFixed(1).padStart(7,'0'),310,50);speedScreen.texture.needsUpdate=true;
    const r=radioScreen.ctx,state=radio.state;r.fillStyle='#252921';r.fillRect(0,0,768,144);r.fillStyle=state.enabled?'#c8bd96':'#898e79';r.textBaseline='middle';
    r.textAlign='left';r.font='52px monospace';r.fillText('‹',26,68);r.textAlign='right';r.fillText('›',742,68);
    r.textAlign='center';r.font='34px monospace';r.fillText(state.enabled?state.station.name.toUpperCase():'WORLD RADIO',384,48,520);
    r.font='23px monospace';const readout=radioReadout(state.station);r.fillText(state.enabled?(readout.frequency+' · '+readout.genre).toUpperCase():'OFF',384,93,520);
    r.fillStyle='#6d725b';r.fillRect(126,125,516,2);if(state.enabled){r.fillStyle='#c8bd96';r.fillRect(126+state.scan.progress*512,120,4,10);}radioScreen.texture.needsUpdate=true;
  }
  radio.subscribe(paintDisplays);
  function click(ndc){if(viewMode!=='cockpit')return false;cabin.updateMatrixWorld(true);const ray=new THREE.Raycaster();ray.setFromCamera(ndc,camera);const hit=ray.intersectObjects(interactive,false)[0];if(!hit)return false;hit.object.userData.action(hit);return true;}
  return {cabin,wheel,click,radio,radioPower:power,radioTune:tune,headlamps,driverEye:driver.eye,rideHeight:metadata.rideHeight,bodyToModelY:metadata.bodyToModelY,vehicleConfig:metadata.vehicleConfig,
    setViewMode(mode){
      viewMode=mode==='third-person'?'third-person':'cockpit';
      // Keep the shader light count stable: toggling visibility recompiles
      // every lit material on the first switch to the exterior view.
      fill.intensity=viewMode==='cockpit'?.42:0;
      driver.setViewMode(viewMode);
      mirrors.setMode(viewMode);for(const mesh of bodyMeshes){mesh.castShadow=viewMode==='third-person';mesh.receiveShadow=viewMode==='third-person';}
    },
    targets(){cabin.updateMatrixWorld(true);return Object.fromEntries([['radio',radioScreen.mesh],['power',radioScreen.mesh]].map(([name,m])=>{const p=m.getWorldPosition(new THREE.Vector3()).project(camera);return[name,[p.x,p.y]];}));},
    get state(){return{glass:glazing.state,driver:driver.state,asset:'User-provided weathered sedan / dirty-car.zip',style:'original worn interior',viewMode,brakeLamps:rearLampMaterial.emissiveIntensity>1,reverseLamps:reverseLampMaterial.emissiveIntensity>1,gear:displayGear,rpm:engineRpm,selectorAngle:lever.rotation.x,selectorMeshCount:lever.children.length,wheels:wheelRigs.map(r=>({name:r.node,index:r.index,steering:r.steer.rotation.y,rotation:r.spin.rotation.x,suspensionLength:r.suspensionLength,contact:r.contact,centerLocal:r.steer.position.toArray(),centerWorld:r.steer.getWorldPosition(new THREE.Vector3()).toArray(),radius:r.radius,meshCount:r.spin.children.length,forwardLocal:new THREE.Vector3(0,0,-1).applyQuaternion(r.steer.quaternion).toArray()})),mirrors:3,mirrorDetails:mirrors.state,speedometerAngle:speedNeedle.rotation.z,rpmAngle:needle.rotation.z,odometer,speed:lastSpeed,station:radio.state.station.name,radioOn:radio.state.enabled,radio:radio.state,wheelAngle:wheel.rotation.z,meshWheelAngle:2*Math.atan2(actualWheel.quaternion.x*steeringAxis.x+actualWheel.quaternion.y*steeringAxis.y+actualWheel.quaternion.z*steeringAxis.z,actualWheel.quaternion.w)};},
    update(speed,dt,car,position,weather={},vehicleState={},braking=false,renderMain=null){
      const drivetrain=vehicleState.drivetrain||{};
      const previousGear=displayGear;displayGear=drivetrain.displayGear||'D1';engineRpm=drivetrain.rpm??850;
      shiftPulse=drivetrain.shifting?Math.sin((drivetrain.shiftProgress||0)*Math.PI):0;
      const selectorTarget=displayGear==='R'?-.23:displayGear==='N'?0:.16;
      lever.rotation.x=THREE.MathUtils.damp(lever.rotation.x,selectorTarget+shiftPulse*.035,12,Math.min(dt,.1));
      reverseLampMaterial.emissiveIntensity=displayGear==='R'?1.7:0;
      rearLampMaterial.emissiveIntensity=braking?1.4:.16;
      if(displayGear!==previousGear)paintDisplays();
      glazing.update(speed,dt,weather);
      for(const finish of finishes.values())finish.update(weather);
      cabin.position.copy(position);cabin.quaternion.copy(car.quaternion);actualWheel.quaternion.setFromAxisAngle(steeringAxis,wheel.rotation.z);
      for(const rig of wheelRigs){const w=vehicleState.wheels?.[rig.index];if(!w)continue;rig.steer.position.set(w.connection.x,w.connection.y-w.suspensionLength-metadata.bodyToModelY,w.connection.z);rig.steer.rotation.y=w.steering;rig.spin.rotation.x=w.rotation;rig.suspensionLength=w.suspensionLength;rig.contact=w.contact;}
      cabin.updateMatrixWorld(true);
      driver.update(wheel.rotation.z);
      headlamps.updateWorld();
      lastSpeed=Math.abs(speed);odometer+=lastSpeed*dt/3600;saveTime+=dt;needle.rotation.z=Math.PI*.75-Math.min(engineRpm/6000,1)*Math.PI*1.5;speedNeedle.rotation.z=Math.PI*.75-Math.min(lastSpeed/220,1)*Math.PI*1.5;
      if(saveTime>5){try{localStorage.setItem('everwild.distance',String(odometer));}catch{}saveTime=0;}
      if(++frames%5===0)paintDisplays();
      return mirrors.update(viewMode,renderMain);
    }
  };
}
