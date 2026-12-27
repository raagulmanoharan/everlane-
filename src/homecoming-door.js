import {BufferAttribute,Group,Mesh,MeshBasicMaterial,DoubleSide,Vector3,Matrix4,Frustum,Box3,Sphere} from 'three';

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
    if(name==='Weather_Glass'){
      // The loose pane can be first in the transparent pass. Share the
      // weather glass binding as well as the material so both draw orders
      // get the current scene with a single pre-glass copy.
      mesh.renderOrder=owner.renderOrder;
      mesh.onBeforeRender=owner.onBeforeRender;
    }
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

// Bounds of the settled performance in sedan coordinates. Separate the
// sleeves, knees and shoes so that the empty space above the dashboard
// doesn't count as a visible passenger when looking down the road.
const occupied=[
  [-.59,1.02,-.13,-.24,1.115,.24],[-.72,.79,-.14,-.085,1.055,.26],
  [-.72,.51,-.22,-.08,.83,.20],[-.62,.67,-.46,-.13,.815,-.17],
  [-.64,.51,-.55,-.18,.71,-.26],[-.64,.34,-.73,-.20,.52,-.33]
].map(([x,y,z,u,v,w])=>new Box3(new Vector3(x,y,z),new Vector3(u,v,w)));
// A square head bound puts an empty corner in the rear mirror at the
// default driving eye. Fit the crown and back of the head separately.
occupied.push(new Sphere(new Vector3(-.445,1.205,.043),.128),
  new Sphere(new Vector3(-.445,1.206,.103),.091));
const point=new Vector3(),view=new Frustum(),projection=new Matrix4();
export function seatInFrame(cabin,camera,mirrors,extra=[]){
  return volumesInFrame(cabin,camera,mirrors,occupied,extra);
}
export function volumesInFrame(cabin,camera,mirrors,volumes,extra=[]){
  cabin.updateWorldMatrix(true,false);
  camera.updateMatrixWorld();
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(cabin.matrixWorld);
  view.setFromProjectionMatrix(projection,camera.coordinateSystem);
  for(const shapes of [volumes,extra])for(const shape of shapes){
    if(shape.isSphere?view.intersectsSphere(shape):view.intersectsBox(shape))return true;
    if(mirrors?.seesVolume){
      if(mirrors.seesVolume(shape))return true;
    }else if(mirrors?.sees){
      if(shape.isSphere)point.copy(shape.center);else shape.getCenter(point);
      if(mirrors.sees(point.applyMatrix4(cabin.matrixWorld)))return true;
    }
  }
  return false;
}

// In the small cone behind this sedan the roof and nearside headrest
// occlude the seated man. Side orbits and short camera booms do not qualify.
export function behindHeadrest(cabin,camera){
  cabin.worldToLocal(point.copy(camera.position));
  return point.z>5.4&&Math.abs(point.x)<.105*point.z&&point.y>1.94&&point.y<2.42;
}
