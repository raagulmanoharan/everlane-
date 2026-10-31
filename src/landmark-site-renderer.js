import * as THREE from 'three';

/** Site geometry is batched into existing materials; no per-site textures or lights. */
export function renderLandmarkGrounds(lot,kit,warm,{box,add}){
 const l=lot.landmark,g=l.grounds,front=-lot.depth/2,half=lot.lotHalfWidth-1,min=lot.near-lot.offset,max=lot.far-lot.offset;
 for(const s of g.surfaces)box(s.x,-.14,s.z,s.w,.07,s.d,kit.asphalt);
 box(0,-.07,front-2.2,lot.width+3,.16,3.4,kit.paving||kit.townTrim);
 const entry=l.entrance,start=front-3.7,end=entry.z-.45;
 box(entry.x,-.07,(start+end)/2,3.6,.16,end-start,kit.paving||kit.townTrim);
 for(let i=0;i<3;i++)box(entry.x,.01+i*.06,entry.z-.65+i*.24,3.8,.16,.65,kit.brick);
 if(l.campus){
  const c=l.campus,z=c.gateZ;
  for(const side of [-1,1]){
   box(side*5,1.9,z,1.1,4,1.1,kit.houseStone);box(side*5,3.99,z,1.3,.18,1.3,kit.brick);
   // Open, parked gate wings. Their hinges and stops live outside the driving gap.
   for(const y of [.25,1.1,2.25])box(side*5,y,z+2.2,.10,.08,4.2,kit.metal);
   for(let dz=.2;dz<4.3;dz+=.30)box(side*5,1.25,z+dz,.045,2.35,.045,kit.metal);
   box(side*5,3.3,z-.64,.28,.45,.20,kit.trim);box(side*5,3.3,z-.76,.18,.3,.04,warm);
  }
  // Segmented curved metal arch; lower chords remain above the 5.29 m clearance.
  for(let i=0;i<16;i++){
   const a=-5+i*10/16,b=-5+(i+1)*10/16,ya=4.2+1.6*Math.sqrt(Math.max(0,1-a*a/25)),yb=4.2+1.6*Math.sqrt(Math.max(0,1-b*b/25));
   const delta=new THREE.Vector3(b-a,yb-ya,0),geom=new THREE.CylinderGeometry(.055,.055,delta.length(),6);geom.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));geom.translate((a+b)/2,(ya+yb)/2,z);add(geom,kit.metal);
  }
  const parking=g.surfaces.find(s=>s.role==='parking');
  for(let i=0;i<=6;i++)box(parking.x-parking.w/2+1+i*2.9,-.094,parking.z-4,.065,.014,5.5,kit.marking);
  box(parking.x,-.094,parking.z-6.75,18,.014,.065,kit.marking);
  // A walkway leads from the parking aisle to the front door.
  box(c.parkingSide*14,-.08,front-4,17,.10,1.5,kit.paving||kit.townTrim);
 }else{
  for(const x of [-half+1,half-1])box(x,-.02,(min+max)/2,.22,.23,max-min,kit.brick);
  box(0,-.02,max,half*2,.23,.22,kit.brick);
  if(l.kind!=='church')for(const side of [-1,1])for(let i=0;i<4;i++){
   const x=side*(7.2+i*3.2);if(Math.abs(x)>half-4)continue;
   box(x,-.094,min+11,.07,.012,5.2,kit.marking);box(x+side*1.5,-.094,min+13.6,3,.012,.07,kit.marking);
  }
 }
 for(const w of g.walls){
  box(w.x,w.h/2-.12,w.z,w.w,w.h,w.d,kit.houseStone);
  if(!l.campus)continue;
  const alongX=w.w>w.d,length=alongX?w.w:w.d,count=Math.ceil(length/1.1);
  for(const y of [.85,2.2])box(w.x,y,w.z,alongX?length:.065,.06,alongX?.065:length,kit.metal);
  for(let i=0;i<=count;i++){
   const offset=(i/count-.5)*length,x=w.x+(alongX?offset:0),z=w.z+(alongX?0:offset);
   box(x,1.45,z,.045,1.8,.045,kit.metal);
   if(i%7===0)box(x,1.1,z,.22,2.35,.22,kit.brick);
  }
 }
 for(const p of g.patches){
  const positions=[],uv=[],colors=[],alpha=[],points=[],color=new THREE.Color(p.tone==='mud'?0x756c58:0x978a72);
  for(let i=0;i<10;i++){const a=i*Math.PI/5,r=.78+.22*Math.sin(i*17+p.seed*29)**2,x=Math.cos(a)*p.w*r,z=Math.sin(a)*p.d*r;points.push([p.x+x*Math.cos(p.angle)-z*Math.sin(p.angle),p.z+x*Math.sin(p.angle)+z*Math.cos(p.angle)]);}
  for(let i=0;i<10;i++)for(const [j,v]of [[p.x,p.z],points[(i+1)%10],points[i]].entries()){positions.push(v[0],-.075,v[1]);uv.push(v[0]/2,v[1]/2);colors.push(color.r,color.g,color.b);alpha.push(j===0?(p.tone==='soil'?.55:.72):0);}
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geom.setAttribute('patchOpacity',new THREE.Float32BufferAttribute(alpha,1));geom.setIndex(Array.from({length:positions.length/3},(_,i)=>i));geom.computeVertexNormals();add(geom,kit.yardPatch);
 }
 for(const d of g.debris){
  if(d.kind==='fallen-fence'){
   for(let i=0;i<6;i++){const geom=new THREE.BoxGeometry(.12,.10,2.5);geom.translate(-1.3+i*.5,0,0);geom.rotateY(d.angle);geom.translate(d.x,-.07,d.z);add(geom,kit.wood);}
   continue;
  }
  const geom=d.kind==='rubble'?new THREE.IcosahedronGeometry(d.scale,0):new THREE.BoxGeometry(d.scale*4,.06,d.scale*.7);geom.scale(1,.45,1);geom.rotateY(d.angle);geom.translate(d.x,d.kind==='rubble'?d.scale*.3828-.12:-.1065,d.z);add(geom,d.kind==='rubble'?kit.houseStone:kit.wood);
 }
 for(const lamp of g.lamps){box(lamp.x,-.055,lamp.z,.26,.14,.26,kit.brick);box(lamp.x,lamp.height/2,lamp.z,.13,lamp.height,.13,kit.metal);box(lamp.x,lamp.height,lamp.z,1.2,.14,.55,kit.trim);box(lamp.x,lamp.height-.09,lamp.z,1,.04,.4,warm);}
}
