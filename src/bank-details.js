import {greywaterBed,greywaterBanks} from './greywater.js';
import * as THREE from 'three';
import {MeshStandardNodeMaterial} from './render/materials.js';
import {configureBankStone} from './render/bank-stone.js';
import {silhouetteFade} from './render/detail-nodes.js';
import {createFernGeometry} from './fern-geometry.js';
import scans from './bank-scans.json' with {type:'json'};
import Alea from 'alea';
import {nearestJourney} from './authored-journeys.js';

// The collision builder and renderer consume the same immutable outcrops.
// A cluster lives entirely in its owner tile. Refuse the whole edge strip
// near pavement, even for the smaller satellite stones.
export function* buildBankDetails(world,cx,cz,rocks,rocksOnly=false){
  const bed=greywaterBed(world.county,cx,cz);
  if(bed)return yield* greywaterBanks(world,bed,rocks,rocksOnly);
  const ferns=[];
  let coast=false,attempts=12;
  if(Math.abs(world.county?.passHabitat?.(cx*64,cz*64)??0)<.32){
    const site=world.county&&world.authored?.().near?.(cz*64,70).find(p=>p.headland&&Math.abs(cx*64-p.x)<690&&Math.abs(cz*64-p.z)<685);
    if(!site)return ferns;
    const near=nearestJourney(site,cx*64,cz*64,{worldSpace:true});
    if(!near||near.distance>76)return ferns;
    attempts=7;
    coast=site.headland==='keeper';
  }
  const random=Alea('rockfall',String(world.seed),String(cx),String(cz));
  const allowed=(x,z,r)=>world.roadClearance(x,z,r*2)>r+2&&!world.waterAt(x,z)
    &&!world.authoredExcludes(x,z,r+1)&&!world.buildingInfluence(x,z);
  for(let i=0;i<attempts;i++){
    yield;
    const x=cx*64+(random()-.5)*54,z=cz*64+(random()-.5)*54;
    const slope=world.groundNormalAt(x,z).y;
    if(slope>(coast?.998:.968)||slope<.46||!allowed(x,z,2))continue;
    const size=.8+random()**2*2.4;
    for(let j=0;j<4;j++){
      yield;
      const angle=random()*Math.PI*2,d=j?size*(.78+random()*.78):0;
      const u=x+Math.cos(angle)*d,v=z+Math.sin(angle)*d;
      const radius=size*(j?.18+random()*.51:1);
      if(!allowed(u,v,radius))continue;
      rocks.push({x:u,z:v,y:world.groundHeightAt(u,v)-radius*.17,radius,rotation:random()*Math.PI*2,outcrop:true});
    }
    // A fern only takes root in a damp pocket at the toe of a rock.
    for(let j=0;!coast&&j<3&&ferns.length<14;j++){
      yield;
      const a=random()*Math.PI*2,u=x+Math.cos(a)*(size+.35),v=z+Math.sin(a)*(size+.35);
      if(world.groundNormalAt(u,v).y<.78||!allowed(u,v,.94))continue;
      ferns.push({x:u,z:v,y:world.groundHeightAt(u,v)-.034,radius:.48+random()*.52,rotation:random()*Math.PI*2});
    }
  }
  return ferns;
}

// Fixed-point vertex streams are baked once by Blender. Bake a contact
// gradient into vertex colours instead of adding shadow draws for each clump.
function decode({vertices,indices},plant=false){
  const g=new THREE.BufferGeometry(),p=[],n=[],uv=[],ao=[];
  for(let i=0;i<vertices.length;i+=8){
    const y=vertices[i+1]*.0001;
    p.push(vertices[i]*.0001,y,vertices[i+2]*.0001);
    n.push(vertices[i+3]*.0001,vertices[i+4]*.0001,vertices[i+5]*.0001);
    uv.push(vertices[i+6]*.0001,vertices[i+7]*.0001);
    const light=.41+.59*THREE.MathUtils.smoothstep(y,plant?0:-.14,plant?.63:.42);
    ao.push(light,light,light);
  }
  for(const [key,data] of Object.entries({position:p,normal:n,uv,color:ao})){
    g.setAttribute(key,new THREE.Float32BufferAttribute(data,key==='uv'?2:3));
  }
  g.setIndex(indices);
  return g;
}

export function createBankDetails(world){
  const rocks=[decode(scans.rock04),decode(scans.rock01)],frond=decode(scans.fern,true);
  const stone=new MeshStandardNodeMaterial({map:world.mossMap,normalMap:world.mossNormals,
    roughness:.87,color:0xcfcdc1,vertexColors:true});
  if(world.rockTexture&&world.rockWeatheringTexture&&world.surfaceUniforms)configureBankStone(stone,world);
  const leaf=new MeshStandardNodeMaterial({map:world.fernMap,color:0xc8cea7,
    vertexColors:true,alphaTest:.41,side:THREE.DoubleSide,roughness:.79});
  // Share the understory atlas and its lifetime. The coastal form uses
  // five curved ribbons per crown, in one draw for the whole colony.
  const bracken=createFernGeometry(74,false);
  let colony;
  // Thin the cutout tips with distance, before the batch can be retired.
  silhouetteFade(leaf,68,112);
  const transform=new THREE.Object3D(),tint=new THREE.Color();
  function batch(group,list,geometry,material,ox,oz,coastal=false){
    if(!list.length)return;
    const mesh=new THREE.InstancedMesh(geometry,material,list.length);
    const plant=material===leaf||material===colony;
    mesh.name=plant?'Bank ferns':'Mossy outcrops';
    for(let i=0;i<list.length;i++){
      const {x,y,z,radius,rotation}=list[i];
      transform.position.set(x-ox,y,z-oz);
      if(coastal){
        // Adjacent blocks share the bedding angle. Individual stones split
        // across it at different widths, and some lie on a fractured side.
        // Rigid rotations and positive scales preserve the single batch,
        // scan normals, centre of contact and the 1.42r clearance envelope.
        const bed=.13*Math.sin(.031*x+.018*z);
        const face=Math.sin(x*2.03+z*1.37),split=Math.cos(z*.72-x*.94);
        const slab=geometry===rocks[1];
        const tipped=split<-.45;
        const pitch=bed+.075*face+(tipped?Math.PI/2:0);
        const height=slab?1.64+.23*face:1.07+.21*face;
        transform.rotation.set(pitch,rotation+.31*split,.09*split,'YXZ');
        transform.scale.set(radius*(.90+.12*split),
          radius*(tipped?.94:height),radius*(tipped?1+.12*face:.90-.11*split));
      }else{
        transform.rotation.set(plant?0:.24*Math.sin(rotation*5),rotation,0,'YXZ');
        transform.scale.set(radius,radius*(plant?1:1.1+.33*Math.cos(rotation*2)),radius);
      }
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      const shade=.82+.17*Math.sin(rotation*3);
      if(material===colony){
        const spent=.5+.5*Math.cos(x*1.76-z*.95);
        mesh.setColorAt(i,tint.setRGB(shade*(1.12+spent*.49),shade*(1.17-spent*.35),shade*.90));
      }else mesh.setColorAt(i,tint.setRGB(shade,shade,shade*.95));
    }
    mesh.computeBoundingSphere();
    mesh.receiveShadow=true;
    group.userData[plant?'bankFerns':'outcrops']=mesh;
    group.add(mesh);
  }
  return {populate(group,outcrops,ferns,cx,cz,useColony=false){
    batch(group,outcrops,rocks[(cx^cz)&1],stone,cx*64,cz*64,!!greywaterBed(world.county,cx,cz));
    if(useColony&&ferns.length&&world.undergrowth?.fernMap){
      if(!colony){
        colony=new MeshStandardNodeMaterial({map:world.undergrowth.fernMap,color:0xffffff,
          vertexColors:true,alphaTest:.35,side:THREE.DoubleSide,roughness:.82});
        silhouetteFade(colony,68,112);
      }
      batch(group,ferns,bracken,colony,cx*64,cz*64);
    }else batch(group,ferns,frond,leaf,cx*64,cz*64);
  },dispose(){for(const item of [...rocks,frond,stone,leaf,bracken,colony])item?.dispose();}};
}
