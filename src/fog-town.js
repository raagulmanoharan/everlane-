import Alea from 'alea';
import {frontage,frontageWall} from './county-frontages.js';
import {finishBuild} from './cooperative.js';
import * as THREE from 'three';
import {countyBuildingMassing,countyRoofTriangles,countyElevationColumns} from './county-building-massing.js';
import {addBuildingReclamation} from './reclaimed-settlements.js';
const unitBox=new THREE.BoxGeometry(1,1,1);

/** Shared architecture, occupied masses and metre-scaled facade detail. */
export function createFogTownBuilding(kit,lot){return finishBuild(buildFogTownBuilding(kit,lot));}

// Keep facade generation inside the scenery deadline, including tall city lots.
export function* buildFogTownBuilding(kit,lot){
  const group=new THREE.Group();group.name=`County ${lot.id}`;group.position.set(lot.x,lot.y,lot.z);group.rotation.y=lot.angle;group.userData.lot=lot;
  const plan=countyBuildingMassing(lot),parts=new Map(),random=Alea(lot.id,'facade-v2');
  const elevation=kit.storyElevation?.(lot)??plan.elevation;
  const period=frontage(lot),wall=frontageWall(kit,lot,period),glass=kit.townGlass||kit.glass;
  group.userData.architectureFamily=plan.family;
  group.userData.architectureTreatment=elevation?.name||plan.family;
  const append=(g,m,metric=true,transform=null)=>{
    if(!m)return;
    if(!parts.has(m))parts.set(m,{positions:[],normals:[],uvs:[],indices:[]});
    const out=parts.get(m),start=out.positions.length/3,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,scale=m.userData.metresPerTile||2.6;
    for(let i=0;i<p.count;i++){
      const x=transform?p.getX(i)*transform.w+transform.x:p.getX(i),y=transform?p.getY(i)*transform.h+transform.y:p.getY(i),z=transform?p.getZ(i)*transform.d+transform.z:p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      out.positions.push(x,y,z);out.normals.push(nx,ny,nz);
      if(metric&&m.map)out.uvs.push((Math.abs(ny)>.7?x:Math.abs(nx)>.7?z:x)/scale,(Math.abs(ny)>.7?z:y)/scale);else out.uvs.push(uv?.getX(i)||0,uv?.getY(i)||0);
    }
    for(const i of g.index?.array||Array.from({length:p.count},(_,i)=>i))out.indices.push(start+i);
  };
  const box=(x,y,z,w,h,d,m)=>{if(w<.001||h<.001||d<.001)return;append(unitBox,m,true,{x,y,z,w,h,d});};
  const shades=Alea(lot.id,'blinds');
  const plane=(x,y,z,w,h,m,angle=Math.PI)=>{
    if(!m)return;if(!parts.has(m))parts.set(m,{positions:[],normals:[],uvs:[],indices:[]});
    const out=parts.get(m),start=out.positions.length/3,c=Math.cos(angle),s=Math.sin(angle);
    // Vary upper windows without new material batches or using the
    // generator that determines shop closures, signage and reclamation.
    const blind=m===kit.townGlass&&y>2.7&&shades()<.42?2*(2+Math.floor(shades()*7)):0;
    for(const [u,v] of [[-1,1],[1,1],[-1,-1],[1,-1]]){out.positions.push(x+c*u*w/2,y+v*h/2,z-s*u*w/2);out.normals.push(s,0,c);out.uvs.push(blind+(u+1)/2,(v+1)/2);}
    out.indices.push(start,start+2,start+1,start+2,start+3,start+1);
  };
  // One measured head and transom per window assembly. Keep heavy
  // physical frames on the lower floors. Upper bars subtend just a few
  // pixels and can share the glazing plane, including warehouse divisions.
  const sash=(o,y,face,height,treatment)=>{
    const bar=(x,base,w,h,finish)=>{
      if(o.row>=2)plane(x,base,face-.008,w,h,finish);
      else box(x,base,face+.025,w,h,.065,finish);
    };
    if(treatment!=='civic')bar(o.x,y,.06,height-.08,kit.trim);
    if(plan.family!=='loft'||o.row<2)bar(o.x,y+.12,o.w-.1,.06,kit.trim);
    if(treatment==='warehouse')for(const side of [-1,1])bar(o.x+side*o.w/3,y,.045,height-.08,kit.metal);
  };
  // Foundation below graded ground; no floating concrete pad.
  box(0,-.06,0,lot.width+.12,.36,lot.depth+.12,kit.brick);
  for(const m of plan.masses){
    yield;
    const base=m.y-m.h/2,top=m.y+m.h/2,front=m.z-m.d/2,storey=plan.storey,treatment=elevation?.name,
      columns=countyElevationColumns(m.w,elevation||{bayWidth:plan.family==='loft'?3.9:3.05}),bays=columns.count,bay=columns.pitch,inset=elevation?.wallInset||0;
    // The shallow frontage recess lives inside the existing mass/collider.
    // The core sits behind every glass/reveal layer, including bay cheeks.
    box(m.x,m.y,m.z+.40,m.w-.5,m.h-.18,m.d-1.04,kit.dark);
    box(m.x,base+.04,m.z,m.w,.08,m.d,kit.brick);
    box(m.x,top-.08,m.z,m.w,.16,m.d,kit.roof);
    box(m.x,m.y,m.z+m.d/2,m.w,m.h,.24,wall);
    for(const side of [-1,1])box(m.x+side*m.w/2,m.y,m.z,.24,m.h,m.d,wall);
    const openings=[],door=base<.05;
    for(let row=0;row*storey+.8<m.h;row++){
      const ground=door&&row===0,y=base+row*storey+(ground?1.37:1.40);
      if(y+.89>top-.18)continue;
      for(const column of columns.columns){
        const x=m.x+column.offset,width=Math.min(elevation?.windowWidth||(ground?2.15:plan.family==='loft'?2.25:1.45),bay-.70),height=ground?2.12:elevation?.windowHeight||1.63;
        if(ground&&Math.abs(x-m.x)<width/2+.65)continue;
        openings.push({x,b:y-height/2,t:y+height/2,w:width,row,ground,boarded:ground&&random()<period.closed});
      }
    }
    if(door)openings.push({x:m.x,b:.06,t:2.30,w:1.10,door:true});
    // Shell strips omit openings instead of drawing windows on a solid box.
    const levels=[base,top,...openings.flatMap(o=>[o.b,o.t])].filter(v=>v>=base&&v<=top).sort((a,b)=>a-b);
    for(let i=1;i<levels.length;i++){
      if(i%16===1)yield;
      const bottom=levels[i-1],upper=levels[i];if(upper-bottom<.001)continue;
      const active=openings.filter(o=>o.b<(bottom+upper)/2&&o.t>(bottom+upper)/2).sort((a,b)=>a.x-b.x);let cursor=m.x-m.w/2;
      for(const o of active){const left=o.x-o.w/2,right=o.x+o.w/2;if(left>cursor)box((cursor+left)/2,(bottom+upper)/2,front+inset,left-cursor,upper-bottom,.25,wall);cursor=Math.max(cursor,right);}
      const right=m.x+m.w/2;if(cursor<right)box((cursor+right)/2,(bottom+upper)/2,front+inset,right-cursor,upper-bottom,.25,wall);
    }
    for(const [index,o] of openings.entries()){
      if(index%16===0)yield;
      const height=o.t-o.b,y=(o.b+o.t)/2,face=front+(o.door?0:treatment==='bay-front'?.04:inset);
      plane(o.x,y,face+.27,o.w,height,o.door?kit.wood:kit.dark);
      if(!o.door&&!o.boarded)plane(o.x,y,face+.06,o.w-.12,height-.12,glass);
      if(o.row>=3){
        // At upper storeys the real shell recess and large piers/bay cheeks
        // provide depth; thin trim strips do not need six hidden box faces.
        for(const side of [-1,1])plane(o.x+side*o.w/2,y,face-.145,.085,height+.10,kit.townTrim);
        plane(o.x,o.t+.03,face-.145,o.w+.17,.095,kit.townTrim);
        plane(o.x,o.b-.035,face-.145,o.w+.23,.11,kit.townTrim);
      }else{
        for(const side of [-1,1])box(o.x+side*o.w/2,y,face-.025,.085,height+.10,.23,kit.townTrim);
        box(o.x,o.t+.03,face-.025,o.w+.17,.095,.23,kit.townTrim);
        box(o.x,o.b-.035,face-.12,o.w+.23,.11,.39,kit.townTrim);
      }
      if(o.door){box(o.x,-.025,front-.35,1.45,.35,.80,kit.brick);box(o.x+.35,1.12,front+.20,.045,.22,.045,kit.metal);box(o.x,2.38,front-.32,1.60,.10,.85,kit.roof);}
      else if(o.boarded&&period.shutters&&o.w>1.4){
        // Recessed metal security grille. Keep glass out of closed shopfronts.
        plane(o.x,y,face+.04,o.w-.09,height-.06,kit.metal);
        for(let j=1;j<9;j++)plane(o.x,o.b+height*j/9,face+.025,o.w-.10,.021,kit.dark);
        box(o.x,o.b+.06,face-.02,o.w-.06,.09,.09,kit.metal);
      }
      else if(o.boarded){for(const y of [o.b+.30,o.b+.75,o.b+1.20])box(o.x,y,face-.08,o.w+.04,.22,.055,kit.wood);}
      else sash(o,y,face,height,treatment);
      if(!o.door&&treatment==='bay-front'){
        for(const side of [-1,1])box(o.x+side*(o.w/2+.13),y,front+.24,.18,height+.28,.46,wall);
        box(o.x,o.b-.34,front+.24,o.w+.44,.51,.46,wall);box(o.x,o.t+.11,front+.18,o.w+.56,.16,.48,kit.townTrim);
      }
      if(!o.door&&kit.townDamp&&(o.row<4||index%3===0))plane(o.x,o.b-.54,(treatment==='bay-front'?front+inset:face)-.14,o.w*.9,.96,kit.townDamp);
    }
    const sideColumns=countyElevationColumns(m.d,elevation,true),sideWidth=elevation?Math.min(elevation.windowWidth,sideColumns.pitch-.7):1.12,
      sideHeight=elevation?.windowHeight||1.45,sideOffset=treatment==='bay-front'?.265:.14;
    for(let row=0;row*storey+2.1<m.h;row++){
      const y=base+row*storey+1.35;
      for(const side of [-1,1])for(const column of sideColumns.columns){
        const z=m.z+column.offset;
        // Side walls are 24 cm thick, centred on the nominal building edge.
        // Place the dark reveal beyond their outer face; the former .025/.068
        // offsets hid both window layers inside the opaque masonry.
        plane(m.x+side*(m.w/2+sideOffset-.014),y,z,sideWidth+.20,sideHeight+.22,kit.dark,side*Math.PI/2);
        plane(m.x+side*(m.w/2+sideOffset),y,z,sideWidth,sideHeight,glass,side*Math.PI/2);
        if(row<3){
          for(const edge of [-1,1])box(m.x+side*(m.w/2+.23),y,z+edge*(sideWidth/2+.10),.13,sideHeight+.31,.075,kit.townTrim);
          box(m.x+side*(m.w/2+.23),y+sideHeight/2+.15,z,.13,.08,sideWidth+.36,kit.townTrim);
          box(m.x+side*(m.w/2+.19),y-sideHeight/2-.15,z,.26,.11,sideWidth+.40,kit.townTrim);
        }
        if(treatment==='warehouse')box(m.x+side*(m.w/2+.16),y,z,.04,sideHeight,.055,kit.metal);
        if(treatment==='bay-front')box(m.x+side*(m.w/2+.21),y-sideHeight/2-.34,z,.18,.48,sideWidth+.40,wall);
      }
      for(const column of columns.columns){const x=m.x+column.offset,width=elevation?.windowWidth||1.10,height=elevation?.windowHeight||1.43;plane(x,y,m.z+m.d/2+.126,width+.20,height+.22,kit.dark,0);plane(x,y,m.z+m.d/2+.14,width,height,glass,0);if(row<3)box(x,y-height/2-.15,m.z+m.d/2+.19,width+.40,.11,.26,kit.townTrim);}
    }
    const pitched=plan.roofs.some(r=>Math.abs(r.y-top)<.01&&Math.abs(r.x-m.x)<.01);
    if(!pitched){
      box(m.x,top+.06,m.z,m.w+.20,.16,m.d+.20,kit.roof);box(m.x,top+.23,front,m.w+.16,.43,.23,wall);box(m.x,top+.45,front,m.w+.28,.095,.40,kit.townTrim);
      for(const side of [-1,1])box(m.x+side*m.w/2,top+.19,m.z,.20,.38,m.d,wall);
      box(m.x+m.w*.22,top+.42,m.z+m.d*.20,Math.min(2,m.w*.18),.72,1.4,kit.metal);
    }
    if(plan.family==='loft'&&!elevation)for(let b=0;b<=bays;b++)box(m.x-m.w/2+b*bay,m.y,front-.13,.25,m.h,.27,kit.brick);
    if(treatment==='warehouse'){
      for(let b=0;b<=bays;b++){const x=m.x-m.w/2+b*bay,lower=door&&Math.abs(x-m.x)<1.45?Math.min(top,3.05):base;box(x,(lower+top)/2,front+.17,.50,top-lower,.40,kit.brick);}
      for(let y=base+storey;y<top-.1;y+=storey)box(m.x,y,front+.20,m.w,.25,.32,kit.townTrim);
    }else if(treatment==='civic'){
      for(let b=0;b<=bays;b++){const x=m.x-m.w/2+b*bay,lower=door&&Math.abs(x-m.x)<1.45?Math.min(top,3.05):base;box(x,(lower+top)/2,front+.17,.42,top-lower,.34,kit.townTrim);}
      if(door){for(const side of [-1,1])box(m.x+side*1.16,1.42,front+.10,.34,2.84,.30,kit.townTrim);box(m.x,2.90,front+.10,2.65,.22,.30,kit.townTrim);}
    }else if(plan.family==='masonry'||plan.family==='stepped')for(let y=base+storey;y<top-.1;y+=storey*3)box(m.x,y,front+inset-.10,m.w+.10,.13,.28,kit.townTrim);
    // The same elevation rhythm wraps exposed flanks and backs, with shallow
    // projections no farther out than the existing sill/trim envelope.
    if(elevation)for(const side of [-1,1])for(let b=0;b<=sideColumns.count;b++){
      const z=m.z-m.d/2+b*sideColumns.pitch;
      box(m.x+side*(m.w/2+.20),m.y,z,.18,m.h,treatment==='civic'?.30:.22,treatment==='warehouse'?kit.brick:kit.townTrim);
    }
    if(elevation)for(let b=0;b<=bays;b++)box(m.x-m.w/2+b*bay,m.y,m.z+m.d/2+.20,treatment==='civic'?.30:.22,m.h,.18,treatment==='warehouse'?kit.brick:kit.townTrim);
    for(const x of [m.x-m.w/2+.18,m.x+m.w/2-.18])box(x,m.y,front-.22,.08,m.h,.09,kit.metal);
    if(door){
      if(period.shutters&&period.sign<.3&&m.w>7&&m.h>4.5){
        // Old goods entrances have a cantilevered rain cover. Its drip edge
        // is above the footway. The brackets attach to the wall, with no
        // support posts across an entrance or near the driving envelope.
        const width=Math.min(m.w-.7,lot.decay>.74?11.2:7.4);
        box(m.x,3.09,front-.54,width,.11,1.49,kit.roof);
        box(m.x,3.01,front-1.265,width+.08,.15,.08,kit.metal);
        for(const side of [-1,1]){
          const x=m.x+side*(width*.5-.34);
          box(x,2.76,front-.11,.12,.68,.26,kit.metal);
          box(x,2.96,front-.67,.13,.16,1.18,kit.metal);
        }
        if(lot.decay>.7)for(const side of [-1,1]){
          const x=m.x+side*(width*.5+.04);
          box(x,1.51,front-.20,.15,3,.15,kit.metal);
          box(x,.41,front-.20,.24,.76,.26,kit.brick);
        }
      }
      // Repeated shop boards on residential doors obscured district changes.
      if(period.sign===1||(lot.decay??.5)<period.sign){
        const sign=lot.pilotRole==='civic-front'?kit.townCivic:lot.pilotRole==='closed-cafe'?kit.pilotCafeSign():kit.townSigns[(lot.signVariant||0)%kit.townSigns.length];
        plane(m.x,treatment==='civic'?3.12:2.72,front-.17,lot.pilotRole==='civic-front'?5.4:treatment==='civic'?2.1:Math.min(7,m.w-.65),treatment==='civic'?.32:.46,sign);
      }
      box(m.x+m.w*.39,.88,front-.18,.48,.72,.19,kit.metal);
    }
    if(door&&lot.pilotRole){
      plane(m.x,1.7,front-.18,.56,.28,kit.notice);
      // A modest service threshold and rain pipe belong at the back, not in
      // the public court. Keep the closed leaf just beyond the rear pilasters
      // so a facade strip cannot hide the door or its handle.
      const back=m.z+m.d/2;
      plane(m.x+3,1.22,back+.31,1.35,2.4,kit.metal,0);
      for(const dx of [-.72,.72])box(m.x+3+dx,1.24,back+.32,.055,2.48,.065,kit.townTrim);
      box(m.x+3,2.48,back+.32,1.50,.055,.065,kit.townTrim);
      box(m.x+3.43,1.15,back+.38,.045,.22,.07,kit.metal);
      box(m.x+3,2.52,back+.18,1.7,.10,.28,kit.roof);
      box(m.x+m.w/2-.35,m.h/2,back+.18,.09,m.h,.09,kit.metal);
      plane(m.x+m.w/2-.35,.7,back+.24,.8,1.4,kit.townDamp,0);
      if(lot.pilotRole==='closed-cafe'){
        // Lower serving windows and a small ledge identify the closed café.
        for(const x of [-4,4]){box(m.x+x,.92,front-.22,2.4,.14,.38,kit.wood);box(m.x+x,2.38,front-.15,2.6,.10,.38,kit.roof);}
      }
    }
  }
  for(const r of plan.roofs){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(countyRoofTriangles(r).flat(),3));g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));g.computeVertexNormals();
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));append(g,kit.roof);g.dispose();
    box(r.x,r.y+r.rise+.04,r.z,r.w+.16,.11,.18,kit.metal);box(r.x-r.w*.24,r.y+r.rise*.75+.35,r.z+.5,.58,1.1,.66,kit.brick);
  }
  group.userData.ownedGeometries=[];
  for(const [m,data]of parts){yield;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(data.uvs,2));geometry.setIndex(data.indices);const mesh=new THREE.Mesh(geometry,m);mesh.castShadow=!m.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
  yield;addBuildingReclamation(kit,lot,group);
  group.userData.colliderBoxes=lot.colliders;
  return group;
}
