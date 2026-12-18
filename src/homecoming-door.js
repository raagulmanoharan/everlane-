import {BufferAttribute,Group,Mesh,MeshBasicMaterial,DoubleSide,Vector3} from 'three';

// Original GLB island boundaries. This is the front left door, including
// inner trim, crank, handle, mirror housing and its four glazing triangles.
// Keep the original indices for damage, and put them back on latching.
const sections=[['Vehicle_Body',11026,12209,13392],['Weather_Glass',70,74,78]];
export function frontDoor(cabin,leftMirror){
  const hinge=new Group(),moving=[];
  hinge.name='West Reach · nearside hinge';
  hinge.position.set(-.867,.72,-.806);
  cabin.add(hinge);
  for(const [name,first,end,count] of sections){
    const owner=cabin.getObjectByName(name),g=owner.geometry,index=g.index;
    if(index.count!==count*3)throw Error('Unexpected sedan topology: '+name);
    const rest=new index.array.constructor(3*(count-end+first));
    rest.set(index.array.subarray(0,first*3));rest.set(index.array.subarray(end*3),first*3);
    const panel=g.clone();panel.setIndex(new BufferAttribute(index.array.slice(first*3,end*3),1));
    const mesh=new Mesh(panel,owner.material);mesh.position.copy(hinge.position).negate();mesh.name=name+' · nearside';
    mesh.castShadow=owner.castShadow;mesh.receiveShadow=owner.receiveShadow;
    hinge.add(mesh);moving.push({g,index,fixed:new BufferAttribute(rest,1),mesh});
  }
  hinge.visible=false;
  let ajar=false;
  function set(angle){
    if(!!angle!==ajar){
      ajar=!!angle;
      for(const {g,index,fixed} of moving)g.setIndex(ajar?fixed:index);
      hinge.rotation.y=0;
      if(leftMirror)(ajar?hinge:cabin).attach(leftMirror);
      hinge.visible=ajar;
    }
    hinge.rotation.y=-angle;
  }
  return {set,dispose(){set(0);hinge.removeFromParent();for(const {mesh} of moving)mesh.geometry.dispose();}};
}

// The cabin loses its skylight in the bore. Only exterior views look through
// this additional layer behind the rain glass. No new camera or reflection pass.
export function shadowGlass(cabin){
  const glass=cabin.getObjectByName('Weather_Glass');
  const dark=new Mesh(glass.geometry,new MeshBasicMaterial({
    color:0x07090b,transparent:true,opacity:0,depthWrite:false,side:DoubleSide,forceSinglePass:true
  }));
  dark.name='Tunnel · unlit interior';dark.scale.set(.998,.997,.998);
  dark.position.y=.003;dark.renderOrder=-1;dark.visible=false;cabin.add(dark);
  return {update(cover,outside){
    dark.visible=outside&&cover>.01;
    dark.material.opacity=Math.min(1,cover*1.13);
    return dark.visible&&dark.material.opacity===1;
  },dispose(){dark.removeFromParent();dark.material.dispose();}};
}

// Visible from the driver's eye or a live mirror. Test the occupied parts
// of the seat instead of using the requested view mode as a proxy for gaze.
const samples=[[-.39,1.24,-.045],[-.25,1.09,0],[-.35,.82,-.31],[-.57,.81,-.29]];
const point=new Vector3();
export function seatInFrame(cabin,camera,mirrors){
  cabin.updateWorldMatrix(true,false);
  camera.updateMatrixWorld();
  for(const v of samples){
    point.fromArray(v).applyMatrix4(cabin.matrixWorld);
    if(mirrors?.sees(point))return true;
    point.project(camera);
    if(point.z>=0&&point.z<=1&&Math.abs(point.x)<1.075&&Math.abs(point.y)<1.075)return true;
  }
  return false;
}
