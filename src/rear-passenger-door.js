import {Group,Mesh,Vector3} from 'three';

// The optional encounter moves original mesh islands, preserving the complete
// sedan surface, UVs and material. No duplicate car or replacement door asset.
export function createRearPassengerDoor(cabin,mesh,definition){
 const source=mesh.geometry,index=source.index;
 if(!index||definition.triangles.some(i=>i*3+2>=index.count))throw Error('Rear door topology mismatch');
 const selected=new Set(definition.triangles),fixed=[],moving=[];
 for(let i=0;i<index.count;i+=3){const target=selected.has(i/3)?moving:fixed;target.push(index.getX(i),index.getX(i+1),index.getX(i+2));}
 const geometry=source.clone();geometry.setIndex(moving);source.setIndex(fixed);
 const hinge=new Group();hinge.name='Original left rear door hinge';hinge.position.fromArray(definition.hinge);cabin.add(hinge);
 geometry.translate(-hinge.position.x,-hinge.position.y,-hinge.position.z);geometry.computeBoundingSphere();
 const door=new Mesh(geometry,mesh.material);door.name='Original left rear passenger door';door.castShadow=mesh.castShadow;door.receiveShadow=mesh.receiveShadow;hinge.add(door);
 return {definition,mesh:door,hinge,set(value){hinge.rotation.y=definition.openAngle*Math.max(0,Math.min(1,value));},
  point(name,out=new Vector3()){return cabin.localToWorld(out.fromArray(definition[name]));},
  get openness(){return hinge.rotation.y/definition.openAngle;}};
}
