import {countyCrossSectionRise} from './county-road-profile.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PORTAL_EAST as east,PORTAL_WEST as west,STOP,lampPool,workingLamp} from './west-reach.js';

// Keep vertices close to the tile origin. Each finish is submitted once.
// All surface maps belong to the current world's existing texture cache.
function construction(origin){
  const group=new T.Group(),batches=new Map();
  group.position.set(origin.x,origin.y,origin.z);
  function add(g,mat){
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  function at(p,h=0){return new T.Vector3(p.x-origin.x,p.y-origin.y+h,p.z-origin.z);}
  function block(p,h,w,height,depth,mat,pitch=0){
    const g=new T.BoxGeometry(w,height,depth);
    g.rotateX(pitch);g.rotateY(p.yaw);g.translate(...at(p,h).toArray());add(g,mat);
  }
  function finish(){
    for(const [mat,gs] of batches){
      const g=gs.length>1?mergeGeometries(gs):gs[0];
      const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;group.add(mesh);
      for(const source of gs)if(source!==g)source.dispose();
    }
    return group;
  }
  return {group,at,add,block,finish};
}
function mesh(rows,columns,sample){
  const pos=[],uv=[],indices=[],colors=[];
  for(let row=0;row<=rows;row++)for(let j=0;j<=columns;j++){
    const [p,u,v,c]=sample(row,j);
    pos.push(p.x,p.y,p.z);uv.push(u,v);
    if(c)colors.push(...c);
    const i=row*(columns+1)+j;
    if(row&&j)indices.push(i-columns-2,i-1,i, i-columns-2,i,i-columns-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,colors.length/uv.length*2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const surface=(map,color,roughness=.87)=>new T.MeshStandardMaterial({color,map,roughness,side:T.DoubleSide});
const rand=n=>T.MathUtils.euclideanModulo(Math.sin(41.37*n+19)*39731,1);
function board(){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160;
  const g=canvas.getContext('2d');g.fillStyle='#d5d1b8';g.fillRect(0,0,768,160);
  g.strokeStyle=g.fillStyle='#20291f';g.lineWidth=6;g.strokeRect(12,12,744,136);
  g.textAlign='center';g.font='bold 86px Georgia,serif';g.fillText('DUNWICH',379,109);
  g.beginPath();g.moveTo(654,92);g.lineTo(681,52);g.lineTo(708,92);g.stroke();
  g.fillRect(678,55,6,58);
  for(let i=0;i<2600;i++){
    g.fillStyle='rgba(57,47,28,'+(.12+.48*rand(i*7))+')';
    g.fillRect(768*rand(i),160*rand(i+77)**1.45,3*rand(i+4),2.7*rand(i+3));
  }
  for(const x of [36,728]){
    g.fillStyle='#5d4932';g.fillRect(x,70,9,9);
    const wash=g.createLinearGradient(x,76,x,143);wash.addColorStop(0,'#6e391fa0');wash.addColorStop(1,'#66391e00');g.fillStyle=wash;g.fillRect(x,74,10,72);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.userData.owned=true;
  return surface(map,0xfaf9ee);
}
export function layby(world,route){
  const {station,stop}=route,{at,block,add,finish}=construction(stop);
  const gravel=surface(world.gravelTexture,0x837c71),iron=surface(world.stoneTexture,0x625d4a);
  // The verge follows the exact triangle sampler used by collision. Taper
  // on both ends, so there's no square-edged pad painted across a lane.
  gravel.transparent=true;gravel.depthWrite=false;gravel.vertexColors=true;gravel.forceSinglePass=true;
  add(mesh(62,8,(i,j)=>{
    const k=i/62,h=4.74*Math.min(1,k*5,(1-k)*5)+.18*rand(i);
    const p=station(STOP,4.49+h*j/8,(k-.5)*31);
    p.y=world.groundHeightAt(p.x,p.z);
    const shade=.76+rand(i*17+j)*.23;
    return [at(p,.015),h*j/28,k*9,[shade,shade,shade,Math.min(.89,j*.33,k*6,(1-k)*6)]];
  }),gravel);
  const site={...route.sign};
  site.y=world.groundHeightAt(site.x,site.z);
  block({...site,x:site.x+.108*site.tx,z:site.z+.108*site.tz},1.04,.113,2.16,.12,iron);
  block(site,1.885,2.06,.446,.064,iron);
  const face=new T.PlaneGeometry(2.035,.423);
  face.rotateY(site.yaw);face.translate(...at(site,1.885).add(new T.Vector3(-site.tx,0,-site.tz).multiplyScalar(.035)).toArray());
  add(face,board());
  const shingle=surface(world.gravelTexture,0x847966);
  const granite=surface(world.rockTexture||world.stoneTexture,0xa49e92);
  for(const [i,p] of route.stones.entries()){
    const g=new T.IcosahedronGeometry(.81,3);
    const v=g.attributes.position;
    for(let j=0;j<v.count;j++){
      const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
      const r=1+.09*Math.sin(9*x+4*z+i)*Math.cos(7*y+z);
      v.setXYZ(j,x*r,Math.min(.48,y*.75)*r+x*.21+z*(.12-.26*i),z*r);
    }
    g.scale(.76,1,1.05);g.rotateY(p.yaw);
    g.translate(...at({...p,y:world.groundHeightAt(p.x,p.z)},.12).toArray());
    g.computeVertexNormals();add(g,granite);
    for(let j=0;j<12;j++){
      const q=station(STOP,8.52+.61*rand(j+3*i),(i?1:-1)*(1.4+1.9*rand(i+j)));
      const chip=new T.IcosahedronGeometry(.08+.22*rand(j*24+7),1);
      chip.scale(1.1,.72,1.3);chip.rotateY(j*4.5);chip.translate(...at({...q,y:world.groundHeightAt(q.x,q.z)}).toArray());
      add(chip,granite);
    }
  }
  for(let i=0;i<69;i++){
    const p=station(STOP,9.14+rand(i)*.23,rand(i+31)*22-11);
    p.y=world.groundHeightAt(p.x,p.z);
    const g=new T.IcosahedronGeometry(.043+.126*rand(2*i));
    g.scale(.83,.56,1.4);g.rotateY(i*1.65);g.translate(...at(p).toArray());
    add(g,shingle);
  }
  return finish();
}

export function westBore(world,route){
  const {station}=route,n=east-west;
  const {at,add,block,finish}=construction(station(west+13));
  const masonry=surface(world.stoneTexture,0x827d73),black=surface(world.stoneTexture,0x2b2a28),
    rock=surface(world.rockTexture,0x8b8575),turf=surface(world.mossMap,0x656051);
  const lamp=new T.MeshBasicMaterial({color:new T.Color(2.35,1.43,.67)});
  const lining=new T.MeshBasicMaterial({map:world.stoneTexture,vertexColors:true,side:T.DoubleSide});
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  // A barrel vault intersects two battered walls. Cable runs and ribs stay
  // beyond the metal barrier faces. Arch follows each measured cross section.
  const arch=(j,extra=0)=>{
    const t=Math.PI*(j-1)/24;
    return j===0||j===26?[Math.sign(13-j)*(5.94+extra),-.42]:[(5.94+extra)*Math.cos(t),2.66+(4.16+extra)*Math.sin(t)];
  };
  const portals=i=>Math.min(1,i/2,(n-i)/2);
  add(mesh(n*4,26,(k,j)=>{
    const i=k/4,[side,y]=arch(j);
    const a=at(station(west+Math.floor(i),side),y);
    if(i%1)a.lerp(at(station(west+Math.ceil(i),side),y),i%1);
    const end=1-portals(i),sodium=lampPool(i)*Math.exp(-(((j-5)/5.3)**2));
    const light=(.041+.49*end)*(.73+.27*rand(j+Math.floor(k/4)));
    return [a,j*.224,i*1.97,[light+sodium*1.14,light*1.02+sodium*.63,light*1.11+sodium*.254]];
  }),lining);
  // Local road shade with softer patches below the service strips. Keep
  // the original pavement, road markings, tyre response and water material.
  add(mesh(n*4,12,(k,j)=>{
    const i=k/4,side=(j-6)*.991;
    const h=.024+countyCrossSectionRise(9,'asphalt',Math.min(1,Math.abs(side)/4.5));
    const a=at(station(west+Math.floor(i),side),h);
    if(i%1)a.lerp(at(station(west+Math.ceil(i),side),h),i%1);
    const pool=lampPool(i)*Math.exp(-(((side-3.6)/4.85)**2));
    return [a,j,i,[.002+pool*.103,.003+pool*.057,.005+pool*.022,(.88-.13*pool)*portals(i)]];
  }),shadow);
  for(let i=west;i<=east;i++){
    const end=i===west||i===east;
    if(end||i%2===0){
      const thick=end?.83:.11;
      add(mesh(1,26,(k,j)=>{
        const [l,h]=arch(j,k?thick:-.042);
        return [at(station(i,l),h),j*.39,k*.33];
      }),end?masonry:black);
    }
    if(i===east)continue;
    const a=station(i),b=station(i+1);
    const run=Math.hypot(b.x-a.x,b.z-a.z);
    const pitch=-Math.atan2(b.y-a.y,run);
    for(const y of [2.28,2.46]){
      const u=station(i,5.79),v=station(i+1,5.79);
      const m={x:(u.x+v.x)/2,y:(u.y+v.y)/2,z:(u.z+v.z)/2,yaw:Math.atan2(v.x-u.x,v.z-u.z)};
      block(m,y,.09,.072,Math.hypot(v.x-u.x,v.z-u.z,v.y-u.y)+.12,black,pitch);
    }
    if((i-west)%3===1){
      const p=station(i,5.49,-4);
      block(p,3.63,.22,.21,2.35,black,pitch);
      block(station(i,5.35,-4),3.61,.086,.091,2.06,workingLamp(i-west)?lamp:black,pitch);
    }
  }
  for(const [i,dir] of [[east,-1],[west,1]]){
    // A rough granite spandrel around each actual opening, backed by a
    // shallow soil cap which reaches the cut banks on both sides.
    add(mesh(5,26,(k,j)=>{
      const [l,h]=arch(j,.805+k*.11);
      const t=k/5;
      const side=T.MathUtils.lerp(l,(13-j)*1.63,t);
      const top=9.9+1.6*sinProfile(i,j)-.024*(j-13)**2;
      return [at(station(i,side,dir*(.06-k*.23)),T.MathUtils.lerp(h,top,t)),j*.38,k*.24];
    }),rock);
    // Individual voussoirs stand proud of the ring. The gaps follow
    // radial joints, so the keystone is centred over the roadway.
    for(let j=0;j<25;j++){
      const a=j/25,b=(j+1)/25;
      const depth=.10+rand(i*99+j)*.08;
      add(mesh(1,1,(k,s)=>{
        const [l,h]=arch(1+24*(s?b-.001:a+.001),k?.78:-.036);
        return [at(station(i,l,dir*depth),h),s*.27+rand(j),k*.31];
      }),masonry);
    }
    for(const side of [-1,1]){
      // Broken outcrop and scree feather the masonry into the banks.
      for(let j=0;j<53;j++){
        const seed=i*871+side*73+j*11;
        const d=8.17+rand(seed)*16;
        const p=station(i,side*d,dir*(1+rand(seed+1)*(d*.68)));
        const size=(.14+1.63*rand(seed+2)**2)*Math.min(1,(d-7.4)*.69);
        p.y=world.groundHeightAt(p.x,p.z)+size*(.11+.66*rand(seed+3));
        const g=new T.IcosahedronGeometry(size,1);
        g.scale(.88,.49+rand(seed+4),1.46);g.rotateZ(side*rand(seed+5));g.rotateY(seed*.37);
        g.translate(...at(p).toArray());add(g,j%4?rock:turf);
      }
      block(station(i,side*7.3),2.45,1.16,5.85,2,masonry);
      block(station(i,side*7.3),5.37,1.34,.23,2.21,black);
      add(mesh(9,4,(k,j)=>{
        const q=station(i,side*(6.69+k*1.57),dir*k*.89);
        const low=world.groundHeightAt(q.x,q.z)-.41;
        const y=T.MathUtils.lerp(low,q.y+6.1-.53*k,j/4);
        q.y=y;return [at(q),k*.55,j*.54];
      }),masonry);
    }
  }
  function sinProfile(i,j){return Math.sin(.76*i+j*.185)*.56+rand(i*28+j)*.27;}
  add(mesh(n,42,(k,j)=>{
    const side=j-21,i=west+k,u=side/21,q=station(i,side*1.7);
    const y=world.groundHeightAt(q.x,q.z)-.73;
    const ridge=q.y+12.8+3*sinProfile(i,j)+1.55*Math.sin(.42*k+.22*j);
    q.y=T.MathUtils.lerp(ridge,y,T.MathUtils.smoothstep(Math.abs(u),.24,.98));
    // Shape the irregular shoulders down to the portal haunches.
    if(k===0||k===n){
      const m=13-side*1.7/1.63;
      q.y=Math.min(q.y,station(i).y+9.9+1.6*sinProfile(i,Math.round(m))-.024*(m-13)**2);
      q.x+=.93*q.tx*(k?1:-1);q.z+=.93*q.tz*(k?1:-1);
    }
    return [at(q),j*.37,k*1.24];
  }),turf);
  return finish();
}
export function releaseReach(group){
  if(!group)return;
  group.removeFromParent();
  for(const mesh of group.children){
    if(mesh.material.map?.userData.owned)mesh.material.map.dispose();
    mesh.geometry.dispose();mesh.material.dispose();
  }
}
