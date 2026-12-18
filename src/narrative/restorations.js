// Later-concepts, lower panels. Same slate, stone and rain-dark windows
// as the county. Coordinates are metres, facing local +Z.
import {BoxGeometry,BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,Group,Mesh,
  MeshStandardMaterial,PlaneGeometry,SRGBColorSpace} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {journeyFixtures} from '../journey-fixtures.js';
import {sitePoint} from '../authored-sites.js';

function paint(g,colour){
  const c=new Color(colour),values=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<values.length;i+=3)c.toArray(values,i);
  g.setAttribute('color',new Float32BufferAttribute(values,3));
  return g;
}

function batch(parts){
  const geometry=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  return geometry;
}

function fascia(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=64;
  const pen=canvas.getContext('2d');
  pen.fillStyle='#395549';pen.fillRect(0,0,512,64);
  pen.strokeStyle='#b7ae8b';pen.strokeRect(4,4,504,56);
  pen.textAlign='center';pen.fillStyle='#dfd4ad';pen.font='38px Georgia,serif';
  pen.fillText('B A K E R Y',256,45);
  for(let j=0;j<500;j++){
    const x=(j*73.25)%512,y=(j**2*.51)%64;
    pen.fillStyle=j%2?'#c5b99927':'#172a291c';
    pen.fillRect(x,y,1+j%22,.84);
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

export function restoration(world,location,shop=false){
  const kit=world.buildingKit||{},root=new Group(),parts=new Map();
  const colour=new MeshStandardMaterial({vertexColors:true,roughness:.85});
  root.name=shop?'Orchard · the old bakery':'Stillwater · the red house';
  const {x,z,yaw}=location;
  const width=shop?11.4:10.2,eave=shop?4.55:4.28,depth=shop?7.4:7.0;
  const rise=shop?1.94:2.6,front=depth/2;
  // The cottage straddles a bank. Set the sill by the path and carry
  // the masonry down through the low side of the surveyed footprint.
  const base=world.groundHeightAt(x+front*Math.sin(yaw),z+front*Math.cos(yaw));
  const footing=shop?1.64:3.94;
  root.position.set(x,base,z);root.rotation.y=yaw;
  const add=(g,key)=>{
    const mat=typeof key==='string'?kit[key]:null;
    if(!mat)paint(g,typeof key==='number'?key:0x6b7673);
    if(!parts.has(mat||colour))parts.set(mat||colour,[]);
    parts.get(mat||colour).push(g);
  };
  const block=new BoxGeometry();
  const box=(u,v,w,a,b,c,key,tilt=0)=>{
    const g=new BufferGeometry().copy(block).scale(a,b,c);
    if(tilt)g.rotateX(tilt);
    add(g.translate(u,v,w),key);
  };
  const timber=shop?0x3f5a4a:0x86382d,pale=0xbebba7;
  box(0,.39-footing/2,0,width+.24,footing,depth+.26,'brick');
  box(0,eave/2+.14,0,width,eave-.26,depth,shop?'limewash':timber);
  // Courses of painted timber, tone-shifted and with a projecting drip.
  if(!shop)for(let i=0;i<19;i++){
    box(0,.48+i*.205,front+.025,width,.2,.096,[0x8c382e,0x893529,0x963b2e,0x92392b][i%4],.115);
  }
  const pitch=Math.atan(rise/front);
  for(const sign of [-1,1]){
    const gable=new BufferGeometry(),u=sign*width/2;
    gable.setAttribute('position',new Float32BufferAttribute(
      [u,eave,-front,u,eave+rise,0,u,eave,front],3));
    gable.setAttribute('uv',new Float32BufferAttribute([0,0,.5,1,1,0],2));
    gable.setIndex(sign>0?[0,1,2]:[0,2,1]);gable.computeVertexNormals();
    add(gable,shop?'limewash':timber);
    box(0,eave+rise/2,sign*front/2,width+.86,.18,Math.hypot(front,rise)+.63,'roof',sign*pitch);
    box(0,eave-.24,sign*(front+.23),width+.8,.13,.15,0x373e3d);
    box(sign*(width/2-.27),eave/2,front+.19,.12,eave-.33,.12,0x49514d);
    box(sign*(width/2-.075),eave/2,front+.089,.19,eave-.36,.07,pale);
  }
  box(0,eave+rise+.085,0,width+.86,.18,.28,0x3c4546);
  const chimney=width*.31;
  box(chimney,eave+rise+.03,-.77,.82,2.47,.74,'brick');
  box(chimney,eave+rise+1.26,-.77,.96,.2,.86,0x717269);
  for(const u of [-.2,.2])box(chimney+u,eave+rise+1.51,-.77,.23,.34,.23,0x835f49);
  function window(u,v,w,h,bars){
    box(u,v,front+.13,w+.34,h+.29,.18,shop?timber:pale);
    box(u,v,front+.23,w,h,.08,'townGlass');
    for(let j=1;j<bars;j++)box(u+w*(j/bars-.5),v,front+.285,.054,h,.07,shop?timber:pale);
    for(const j of [-.18,.19])box(u,v+j*h,front+.28,w,.055,.08,shop?timber:pale);
    box(u,v-h*.5-.16,front+.23,w+.48,.16,.42,0xa09985);
    box(u,v+h*.5+.18,front+.19,w+.43,.17,.31,shop?timber:pale);
  }
  for(const sign of [-1,1]){
    if(shop){
      window(3.09*sign,1.94,3.3,2.18,4);
      box(3.09*sign,.66,front+.17,3.69,.54,.24,timber);
      for(const e of [1.15,5.1])box(e*sign,1.84,front+.22,.24,2.98,.3,timber);
      for(let j=0;j<3;j++)box(sign*3.09+.96*(j-1),.63,front+.302,.85,.32,.03,0x486251);
    }else window(sign*2.83,1.89,1.69,1.69,3);
  }
  box(0,1.63,front+.1,1.82,2.68,.22,shop?timber:pale);
  box(0,1.55,front+.23,1.46,2.51,.1,0x303d37);
  for(const h of [.88,1.97])box(0,h,front+.29,1.2,.91,.05,h>1?'townGlass':0x475a50);
  box(.54,1.35,front+.36,.09,.23,.12,0xb5a77a);
  box(0,.14,front+.57,2.22,.32,1.2,'brick');
  box(0,.31,front+.4,2.05,.17,.9,0x9d9d90);
  box(0,2.99,front+.47,2,.18,.95,'roof',.18);
  let sign;
  if(shop){
    box(0,3.68,front+.19,10.61,.91,.35,timber);
    box(0,4.12,front+.22,10.78,.12,.58,0x344d44);
    sign=new MeshStandardMaterial({map:fascia(),roughness:.93});
    parts.set(sign,[new PlaneGeometry(6.25,.78).translate(0,3.68,front+.38)]);
  }
  block.dispose();
  for(const [material,gs] of parts){
    const mesh=new Mesh(batch(gs),material);
    mesh.receiveShadow=true;
    root.add(mesh);
  }
  return {mesh:root,dispose(){
    root.removeFromParent();
    for(const child of root.children)child.geometry.dispose();
    colour.dispose();sign?.map?.dispose();sign?.dispose();
  }};
}

// This one row of houses is built by journeyFixtures. Tint the real panes
// and door leaves in their existing recesses. Fading these linen panels
// reveals the same dark glass and uniform timber on every address.
export function* courtWindows(world,plan){
  const positions=[],colours=[],indices=[],colour=new Color();
  const tones=[0xa49473,0x766862,0x5a6b63,0x80857f,0x6b5753,0xa9a89b];
  let i=0,previous,level;
  for(const b of journeyFixtures(plan).boxes){
    const door=b.material==='wood'&&b.w===1.7;
    if(!door&&b.material!=='glass')continue;
    if(i%8===0)yield;
    if(b.x!==previous?.x||b.z!==previous?.z){
      previous=b;
      const q=sitePoint(plan,b.x,b.z);
      level=world.groundHeightAt(q.x,q.z)-plan.y;
    }
    const shade=tones[(i++*5+Math.floor(b.y))%tones.length],c=Math.cos(b.angle),s=Math.sin(b.angle);
    function panel(x,h,w,d,col,lift=0){
      const base=positions.length/3,offset=b.d/2+.018+lift;
      colour.setHex(col);
      for(const a of [-.5,.5])for(const v of [-.5,.5]){
        const u=x+w*a;
        positions.push(b.x+u*c-offset*s,level+b.y+h+v*d,b.z-u*s-offset*c);
        colours.push(colour.r,colour.g,colour.b);
      }
      indices.push(base,base+1,base+2,base+2,base+1,base+3);
    }
    if(door){
      panel(0,0,1.56,2.76,shade);
      for(const h of [-.68,.48])panel(0,h,1.38,1.04,0x424e48,.012);
    }else{
      const w=.22+.13*(i%3);
      for(const sign of [-1,1])panel(sign*(.68-w/2),-.07,w,1.46,shade);
      panel(0,.74,1.4,.14,shade);
    }
  }
  if(!positions.length)return null;
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colours,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.94});
  const mesh=new Mesh(geometry,material);
  mesh.name='Mere · front rooms';
  mesh.position.set(plan.x,plan.y,plan.z);mesh.rotation.y=plan.angle;
  return {mesh,dispose(){mesh.removeFromParent();mesh.geometry.dispose();material.dispose();}};
}
