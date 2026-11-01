import Alea from 'alea';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';


/** Bounded, shared-material masonry frontage; ground floors tell ordinary stories. */
export function createFogTownBuilding(kit,lot){
  const group=new THREE.Group();group.name=`Old town ${lot.id}`;group.position.set(lot.x,lot.y,lot.z);group.rotation.y=lot.angle;group.userData.lot=lot;
  const parts=new Map(),random=Alea(lot.id,'facade'),w=lot.width,d=lot.depth,h=lot.height,front=-d/2,storey=lot.floorHeight||2.6;
  const wall=kit.townWalls[lot.facadeTone%kit.townWalls.length];
  const add=(g,m)=>{if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);};
  function box(x,y,z,a,b,c,m){const g=new THREE.BoxGeometry(a,b,c);if(m===wall){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/3,p.getY(i)/3);}g.translate(x,y,z);add(g,m);}
  function sign(x,y,z,a,b,m){const g=new THREE.PlaneGeometry(a,b);g.rotateY(Math.PI);g.translate(x,y,z);add(g,m);}
  box(0,h/2,0,w,h,d,wall);box(0,.1,0,w+.2,.2,d+.2,kit.brick);
  // Flat roof, stepped cornice, parapet and rooftop vents break the cottage silhouette.
  box(0,h+.10,0,w+.28,.20,d+.28,kit.roof);
  box(0,h+.38,front,w+.3,.60,.28,wall);box(0,h+.72,front,w+.55,.12,.50,kit.townTrim);
  for(const x of [-w/2,w/2])box(x,h+.35,0,.25,.5,d,wall);
  box(w*.27,h+.36,.8,1.2,.65,1.1,kit.metal);
  box(-w*.33,h+.42,d*.28,.55,.85,.6,kit.brick);
  for(const y of [storey-.12,h-.12])box(0,y,front-.16,w+.4,.19,.34,kit.townTrim);
  const bays=Math.max(3,Math.floor(w/3)),bay=w/bays;
  for(let row=1;row<lot.floors;row++)for(let i=0;i<bays;i++){
    const x=-w/2+bay*(i+.5),y=storey*row+1.3,ww=Math.min(1.45,bay-.8);
    box(x,y,front-.16,ww,1.65,.12,kit.dark);
    box(x,y,front-.24,ww-.16,1.48,.035,kit.glass);
    if(row<4)for(const dx of [-ww/2,ww/2])box(x+dx,y,front-.29,.10,1.82,.15,kit.townTrim);
    box(x,y-.88,front-.33,ww+.3,.13,.5,kit.townTrim);
    if(row<4){box(x,y,front-.31,.07,1.6,.06,kit.trim);box(x,y+.14,front-.31,ww,.06,.06,kit.trim);}
    if(random()<.22){box(x,y+.25,front-.37,ww+.15,.23,.05,kit.wood);box(x,y-.35,front-.37,ww+.15,.23,.05,kit.wood);}
    // Localized staining beneath openings, not a repeating full-wall decal.
    box(x+.2,y-1.02,front-.17,ww*.65,.18+random()*.4,.025,kit.townStain);
  }
  // Tall buildings need finished flanks, especially in the gaps between lots.
  // Shared materials keep these extra storeys in the existing draw batches.
  const sideBays=Math.max(2,Math.floor(d/3));
  for(let row=1;row<lot.floors;row++){
    const y=storey*row+1.3;
    for(const side of [-1,1])for(let i=0;i<sideBays;i++){
      const z=-d/2+d*(i+.5)/sideBays;
      box(side*(w/2+.06),y,z,.10,1.7,1.3,kit.dark);
      box(side*(w/2+.12),y,z,.035,1.5,1.12,kit.glass);
      box(side*(w/2+.16),y-.9,z,.35,.12,1.5,kit.townTrim);
    }
    for(let i=0;i<bays;i++){
      const x=-w/2+bay*(i+.5);
      box(x,y,d/2+.06,1.3,1.7,.10,kit.dark);box(x,y,d/2+.12,1.12,1.5,.035,kit.glass);
    }
  }
  const civic=lot.type==='hall',commercial=lot.type==='shop'||lot.type==='cottage';
  for(let i=0;i<bays;i++){
    const x=-w/2+bay*(i+.5),bw=bay-.35;
    box(x,1.36,front-.16,bw,2.35,.13,kit.trim);
    const shutter=!civic&&(i+lot.variant)%3===0;
    box(x,1.35,front-.25,bw-.2,2.1,.055,shutter?kit.metal:kit.dark);
    if(shutter)for(let y=.35;y<2.4;y+=.16)box(x,y,front-.31,bw-.2,.028,.04,kit.townStain);
    else{box(x,1.4,front-.29,bw-.3,1.8,.022,kit.glass);box(x,1.35,front-.32,.065,2.15,.06,kit.townTrim);}
  }
  // Door, recessed-look transom and original faded business signage.
  box(0,1.15,front-.35,1.04,2.3,.11,kit.trim);box(0,1.5,front-.42,.76,1.2,.025,kit.dark);
  box(.35,1.06,front-.44,.04,.24,.03,kit.metal);
  const signMaterial=civic?kit.townCivic:kit.townSigns[lot.signVariant%kit.townSigns.length];
  sign(0,2.75,front-.39,Math.min(w-1,10),.52,signMaterial);
  if(commercial&&lot.variant!==1){
    const aw=Math.min(w-.6,12);box(0,2.48,front-.83,aw,.12,1.12,kit.trim);
    for(let x=-aw/2+.18;x<aw/2;x+=.60)box(x,2.47,front-.85,.25,.13,1.15,kit.townTrim);
    box(0,2.29,front-1.37,aw,.28,.05,kit.trim);
  }
  // Pipework, a closed service box, empty planters and a few curbside papers.
  box(w/2-.18,h/2,front-.28,.10,h,.11,kit.metal);
  box(w/2-.6,.9,front-.35,.55,.85,.25,kit.metal);
  for(const x of [-w/2+.7,w/2-.7]){box(x,.24,front-.72,.72,.48,.7,kit.brick);box(x,.49,front-.72,.58,.03,.55,kit.townStain);}
  for(let i=0;i<5;i++)box((random()-.5)*(w-1),-.08,front-.8-random()*1.5,.12+random()*.22,.018,.15+random()*.3,kit.townTrim);
  if(civic||lot.litWindows){box(0,3.1,front-.6,.5,.08,.35,kit.fixture);const halo=new THREE.Sprite(kit.warmHalo);halo.position.set(0,3.06,front-.85);halo.scale.set(2.5,2.5,1);group.add(halo);}
  group.userData.ownedGeometries=[];
  for(const [m,gs]of parts){const g=mergeGeometries(gs,false);gs.forEach(v=>v.dispose());const mesh=new THREE.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);}
  group.userData.colliderBoxes=lot.colliders;return group;
}
