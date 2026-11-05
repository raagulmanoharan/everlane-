import * as T from 'three/webgpu';
import {positionLocal,positionWorld,vec3,sin,cos,time} from 'three/tsl';
import {createMeadowGrassGeometry} from '../../src/meadow-grass.js';
import Alea from 'alea';
export async function groundCover(scene,sector,origin,height){
 const geometry=createMeadowGrassGeometry({seed:73,bladeCount:12,rootSpread:.7}),material=new T.MeshStandardNodeMaterial({side:T.DoubleSide,color:0x424c2c,roughness:.85});
 // Four atlas colonies, each retaining six separated curved ribbons.
 const a=geometry.attributes.uv;for(let i=0;i<a.count;i++)a.setX(i,a.getX(i)/4);
 material.positionNode=positionLocal.add(vec3(sin(time.mul(.6).add(positionWorld.x.mul(.16))).mul(positionLocal.y.pow(2)).mul(.06),0,cos(time.mul(.43).add(positionWorld.z.mul(.13))).mul(positionLocal.y.pow(2)).mul(.025)));
 const polygons=[...sector.roads.map(r=>r.polygon),...sector.walks,...sector.civic.pavement.map(p=>p.polygon)];
 const cells=new Map(),cellSize=12;for(const poly of polygons){const minX=Math.min(...poly.map(p=>p[0])),maxX=Math.max(...poly.map(p=>p[0])),minZ=Math.min(...poly.map(p=>p[2])),maxZ=Math.max(...poly.map(p=>p[2]));for(let x=Math.floor(minX/cellSize);x<=Math.floor(maxX/cellSize);x++)for(let z=Math.floor(minZ/cellSize);z<=Math.floor(maxZ/cellSize);z++){const key=x+','+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(poly);}}
 const inside=(poly,x,z)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])hit=!hit;}return hit;};
 const random=Alea('webgpu-mere-soil'),poses=[];for(let i=0;i<16000;i++){const x=origin.x+(random()-.5)*110,z=origin.z+(random()-.5)*110;if((cells.get(Math.floor(x/cellSize)+','+Math.floor(z/cellSize))||[]).some(p=>inside(p,x,z)))continue;let occupied=false;for(const l of sector.lots){const dx=x-l.x,dz=z-l.z,c=Math.cos(l.angle),s=Math.sin(l.angle);if(Math.abs(c*dx-s*dz)<l.width/2+.6&&Math.abs(s*dx+c*dz)<l.depth/2+.6){occupied=true;break;}}if(occupied)continue;poses.push({x,z,y:height(x,z),scale:.45+random()*.7,rotation:random()*Math.PI*2});}
 const mesh=new T.InstancedMesh(geometry,material,poses.length),object=new T.Object3D();poses.forEach((p,i)=>{object.position.set(p.x-origin.x,p.y-origin.y,p.z-origin.z);object.scale.set(p.scale*1.5,p.scale,p.scale*1.5);object.rotation.y=p.rotation;object.updateMatrix();mesh.setMatrixAt(i,object.matrix);mesh.setColorAt(i,new T.Color().setScalar(.7+random()*.3));});mesh.receiveShadow=true;scene.add(mesh);return{tufts:poses.length,drawCalls:1,triangles:poses.length*96};
}
