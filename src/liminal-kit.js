import {MeshStandardNodeMaterial} from './render/materials.js';
import {createArchitecturalGlass} from './architectural-glass.js';

import {configureMaterialRelief} from './material-relief.js';
import {registerPracticalLights} from './night-lighting.js';
import {posterGeometry} from './discovery-atlas.js';
import {districtCampaign} from './discovery-plan.js';
import {configureSnowMaterial} from './snow.js';
import {roadApproachHeading} from './sign-orientation.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Sparse, deterministic built places. Textures/materials are shared; chunk geometry is owned by the chunk. */
const KINDS=new Set(['tunnel_shell','overpass_deck','dry_fountain','play_structure','strange_billboard','watchtower']);
const roadKinds=new Set(['tunnel_shell','overpass_deck']);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const tileZ=z=>Math.floor((z+32)/64);
const noOp=()=>{};

export function createLiminalKit(world){
  const materials=[],textures=[];
  function mat(opts){const m=new MeshStandardNodeMaterial(opts);materials.push(m);return m;}
  const concrete=mat({map:world.stoneTexture,color:0xa7aca2,roughness:.95}),dark=mat({color:0x3b413b,roughness:.95}),trim=mat({color:0x67756f,metalness:.45,roughness:.62});
  const metal=mat({color:0x626d67,metalness:.64,roughness:.48}),rust=mat({color:0x70564a,metalness:.25,roughness:.86});
  const painted=mat({color:0x66786e,metalness:.30,roughness:.72}),rubber=mat({color:0x262c29,roughness:1});
  const glass=createArchitecturalGlass({wetness:world.surfaceUniforms?.surfaceWetness});materials.push(glass);
  const lamp=mat({color:0xe8cda1,emissive:0xffcf8a,emissiveIntensity:1.3,roughness:.35});
  world.architecture?.apply(concrete,'concrete');
  for(const m of [trim,metal,rust,painted])world.architecture?.apply(m,'metal',{metalness:m===metal?.85:.25});
  for(const m of [concrete,dark,trim,metal,rust,painted,rubber])configureSnowMaterial(m,world.surfaceUniforms?.surfaceSnow);
  configureMaterialRelief(concrete,'masonry',world.surfaceUniforms?.surfaceWetness);
  for(const m of [trim,metal,rust,painted])configureMaterialRelief(m,'metal',world.surfaceUniforms?.surfaceWetness);
  function anchor(e){
    const z=e.z,x=world.roadCenter(z),y=world.roadHeight(z),slope=(world.roadCenter(z+1)-world.roadCenter(z-1))/2,angle=Math.atan(slope);
    if(e.kind==='strange_billboard'){
      const bx=x+Math.cos(angle)*e.side*e.offset,bz=z-Math.sin(angle)*e.side*e.offset;
      return{x:bx,y,z:bz,angle:roadApproachHeading(world,bx,bz,60)};
    }
    return{x,y,z,angle};
  }
  function transform(a,x,z){const c=Math.cos(a.angle),s=Math.sin(a.angle);return{x:a.x+c*x+s*z,z:a.z-s*x+c*z};}
  function ground(a,x,z){const p=transform(a,x,z);return (world.groundHeightAt?.(p.x,p.z)??world.heightAt(p.x,p.z))-a.y;}
  function platform(a,x,w,d){
    const corners=[[-w/2,-d/2],[w/2,-d/2],[-w/2,d/2],[w/2,d/2],[0,0]].map(([dx,dz])=>ground(a,x+dx,dz));
    const low=Math.min(...corners),top=Math.max(...corners)+.04;return{low,top,depth:Math.max(.15,top-low+.15)};
  }
  function siteGeometry(e){
    const a=anchor(e),localX=e.kind==='strange_billboard'?0:e.side*e.offset,parts=new Map(),solids=[],glows=[];
    function add(g,m){if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}if(m===concrete){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));uv.setXY(i,(ny>.7?p.getX(i):nx>.7?p.getZ(i):p.getX(i))/3,(ny>.7?p.getZ(i):p.getY(i))/3);}}if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);}
    function box(x,y,z,w,h,d,m,rotation=0){const g=new THREE.BoxGeometry(w,h,d);if(rotation)g.rotateZ(rotation);g.translate(x,y,z);add(g,m);if(m===lamp)glows.push([x,y,z,Math.max(w,d)]);}
    function cylinder(x,y,z,r,h,m,segments=10){const g=new THREE.CylinderGeometry(r,r,h,segments);g.translate(x,y,z);add(g,m);}
    function beam(a,b,r,m){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),g=new THREE.CylinderGeometry(r,r,delta.length(),6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()));g.translate((av.x+bv.x)/2,(av.y+bv.y)/2,(av.z+bv.z)/2);add(g,m);}
    function solid(x,y,z,w,h,d){const p=transform(a,x,z);solids.push({id:e.id,x:p.x,y:a.y+y,z:p.z,halfExtents:[w/2,h/2,d/2],rotationY:a.angle});}
    function pad(w,d){const f=platform(a,localX,w,d);box(localX,f.top-f.depth/2,0,w,f.depth,d,concrete);return f.top;}
    // Thin ground-following surfaces share the final terrain/physics height.
    // They do not create elevated foundation boxes at a sloping site edge.
    function groundPatch(x,z,w,d,m){
      const g=new THREE.PlaneGeometry(w,d,Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(d)));g.rotateX(-Math.PI/2);g.translate(x,0,z);
      const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,ground(a,p.getX(i),p.getZ(i))+.035);
      g.computeVertexNormals();add(g,m);
    }
    if(e.kind==='tunnel_shell'){
      const half=Math.max(11.8,e.width/2||11.8),L=clamp(e.length||34,26,38),clearance=Math.max(6.8,e.clearance||6.8);
      for(const side of [-1,1]){const x=side*half,base=Math.min(ground(a,x,-L/2),ground(a,x,L/2),0)-.3,h=clearance-base+.9;box(x,base+h/2,0,1.25,h,L,concrete);solid(x,base+h/2,0,1.25,h,L);for(let j=0;j<=8;j++){const z=-L/2+j*L/8;box(x-side*.66,clearance*.52,z,.11,clearance*.96,.10,trim);}for(const z of [-L/2+.7,L/2-.7])box(x-side*.70,1.05,z,.10,.20,1.0,lamp);}
      const top=clearance+.35;box(0,top,0,2*half+1.25,.70,L,concrete);solid(0,top,0,2*half+1.25,.70,L);
      for(let z=-L/2+3;z<L/2;z+=8){box(0,clearance-.04,z,half*1.5,.06,.20,trim);for(const x of [-half*.62,half*.62])box(x,clearance-.09,z,1.4,.045,.22,lamp);}
      for(const z of [-L/2-.12,L/2+.12]){box(0,clearance+.28,z,half*2+2,.45,.55,trim);for(const side of [-1,1])box(side*half,clearance*.5,z,1.6,clearance+.2,.55,trim);}
    }else if(e.kind==='overpass_deck'){
      const half=Math.max(14,(e.width||28)/2),L=clamp(e.length||9,8,12),left=ground(a,-half,0),right=ground(a,half,0),deck=Math.max(e.clearance||6.8,left+3,right+3)+.6;
      box(0,deck,0,half*2+6,1.2,L,concrete);solid(0,deck,0,half*2+6,1.2,L);
      for(const side of [-1,1]){const x=side*half,base=side<0?left:right,h=deck-.5-base;box(x,base+h/2,0,1.55,h,1.8,concrete);solid(x,base+h/2,0,1.55,h,1.8);box(x,deck-.6,0,4,.35,2.6,trim);}
      for(const z of [-L/2+.12,L/2-.12]){box(0,deck+1.02,z,half*2+6,.14,.13,metal);for(let x=-half-2;x<half+3;x+=3)box(x,deck+.75,z,.09,.7,.09,metal);}
      for(let z=-L/2+1;z<L/2;z+=2.4)box(0,deck-.64,z,half*2+5,.16,.22,trim);
    }else if(e.kind==='dry_fountain'){
      const R=clamp(e.radius||4.2,3,5),base=pad(R*2.5,R*2.5);cylinder(localX,base+.17,0,R,.34,concrete,24);cylinder(localX,base+.38,0,R*.84,.14,dark,24);
      cylinder(localX,base+.46,0,R*.70,.035,glass,24);cylinder(localX,base+.79,0,.62,.75,trim,12);cylinder(localX,base+1.18,0,1.30,.14,concrete,20);cylinder(localX,base+1.47,0,.22,.50,trim,10);
      for(let i=0;i<8;i++){const ang=i*Math.PI/4;box(localX+Math.cos(ang)*R*.92,base+.44,Math.sin(ang)*R*.92,.34,.16,.34,concrete);}
      solid(localX,base+.25,0,R*2,.5,R*2);
      // A lone working light at an otherwise dry civic place: understated and
      // original, with the concrete footing on the existing site foundation.
      
    }else if(e.kind==='play_structure'){
      const x=localX,base=ground(a,x,0)+.04;
      groundPatch(x,0,15,11,dark);
      // The gate faces the existing roadside pull-off. A narrow, worn access
      // surface follows the actual grade, including the feathered site edge.
      const verge=e.side*((world.roadHalfWidth?.(e.z)||8.1)+.45),entry=x-e.side*6.1;
      groundPatch((verge+entry)/2,3.2,Math.abs(entry-verge),1.8,concrete);
      const front=x-e.side*7.65,back=x+e.side*7.65;
      function fence(x0,z0,x1,z1){
        const count=Math.ceil(Math.hypot(x1-x0,z1-z0)/1.9);
        for(let i=0;i<=count;i++){
          const t=i/count,px=x0+(x1-x0)*t,pz=z0+(z1-z0)*t,py=ground(a,px,pz);
          box(px,py+.44,pz,.095,.94,.095,painted);
          if(i===count)continue;
          const qx=x0+(x1-x0)*(i+1)/count,qz=z0+(z1-z0)*(i+1)/count,qy=ground(a,qx,qz);
          for(const h of [.34,.72])beam([px,py+h,pz],[qx,qy+h,qz],.035,painted);
          solid((px+qx)/2,(py+qy)/2+.43,(pz+qz)/2,Math.abs(qx-px)+.10,.86+Math.abs(qy-py),Math.abs(qz-pz)+.10);
        }
      }
      fence(front,-5.65,front,2.1);fence(front,4.3,front,5.65);
      fence(front,-5.65,back,-5.65);fence(front,5.65,back,5.65);fence(back,-5.65,back,5.65);
      // Seating and a bin establish the original public use without crowding
      // the swing safety area or the gate. Feet are individually grounded.
      const bx=x+e.side*4.8,bz=-4.1,by=ground(a,bx,bz);
      for(const dz of [-.20,0,.20])box(bx,by+.47,bz+dz,1.8,.065,.15,painted);
      for(const h of [.74,.94])box(bx,by+h,bz-.29,1.8,.13,.065,painted);
      for(const dx of [-.69,.69])for(const dz of [-.22,.22]){const fy=ground(a,bx+dx,bz+dz),top=Math.max(fy+.05,by+(dz<0?1.02:.44));box(bx+dx,(fy+top)/2,bz+dz,.065,top-fy,.065,metal);}
      solid(bx,by+.5,bz,1.8,1,.65);
      const binX=x-e.side*6.3,binZ=4.5,binY=ground(a,binX,binZ);
      cylinder(binX,binY+.38,binZ,.25,.76,metal,10);cylinder(binX,binY+.77,binZ,.27,.06,dark,10);solid(binX,binY+.4,binZ,.54,.8,.54);
      // Swing posts and chains, empty seats and a small slide; all still.
      for(const z of [-2.7,2.7]){for(const dx of [-1.2,1.2])beam([x+dx,base,z],[x,base+2.8,z],.07,metal);}
      beam([x,base+2.8,-2.9],[x,base+2.8,2.9],.08,metal);
      for(const z of [-1.25,1.25]){for(const dz of [-.27,.27])beam([x,base+2.72,z+dz],[x,base+.54,z+dz],.018,metal);box(x,base+.52,z,.40,.07,.70,rubber);}
      const sx=x+4.7;for(const dz of [-.55,.55]){beam([sx,base,dz],[sx,base+2.0,dz],.05,metal);beam([sx+2.7,base,dz],[sx,base+2.0,dz],.05,metal);}for(let i=0;i<5;i++)beam([sx,base+.3+i*.34,-.55],[sx,base+.3+i*.34,.55],.035,metal);
      // The shallow sloping chute has low side rails, with no bright toy colours.
      const chute=new THREE.BoxGeometry(3.2,.10,1.05);chute.rotateZ(-.58);chute.translate(sx+1.35,base+1.05,0);add(chute,painted);
      for(const dz of [-.57,.57])beam([sx-.05,base+2.0,dz],[sx+2.7,base+.16,dz],.04,metal);
      for(const z of [-2.7,2.7])solid(x,base+1.4,z,2.5,2.8,.15);
      solid(sx,base+1,0,.20,2,1.2);
    }else if(e.kind==='strange_billboard'){
      const x=localX,base=pad(11,3),w=clamp(e.width||9,7,10),h=clamp(e.height||6,5,7);
      for(const dx of [-w*.36,w*.36]){cylinder(x+dx,base+2.6,0,.13,5.2,metal,8);box(x+dx,base+.12,0,.60,.24,.6,concrete);beam([x+dx,base+.7,-.9],[x+dx,base+3.4,0],.055,metal);solid(x+dx,base+2.4,0,.28,4.8,.30);}
      box(x,base+5.5,0,w,h*.50,.22,trim);const sign=posterGeometry(w-.22,h*.50-.22,districtCampaign(world.seed,e.z).posterIndex);sign.translate(x,base+5.5,.13);add(sign,world.discoveryArt||painted);
      const back=posterGeometry(w-.22,h*.50-.22,districtCampaign(world.seed,e.z).posterIndex);back.rotateY(Math.PI);back.translate(x,base+5.5,-.13);add(back,world.discoveryArt||painted);
      for(const dx of [-w*.3,w*.3]){box(x+dx,base+7.12,.3,.12,.08,.6,metal);box(x+dx,base+7.04,.58,.34,.04,.20,lamp);}
    }else if(e.kind==='watchtower'){
      const x=localX,w=clamp(e.width||8,7,10),d=7.5,H=clamp(e.height||24,20,33),base=pad(w+2,d+2);
      box(x,base+H/2,0,w,H,d,concrete);solid(x,base+H/2,0,w,H,d);box(x,base+H+.22,0,w+.6,.44,d+.6,trim);box(x,base+.15,-d/2-.4,2.7,.3,.9,concrete);
      for(let row=0;row<Math.floor((H-3)/3);row++)for(const side of [-1,1]){const y=base+2.6+row*3.0;box(x+side*w*.27,y,-d/2-.02,1.02,1.55,.035,dark);box(x+side*w*.27,y,-d/2-.045,.92,1.4,.025,glass);}
      box(x,base+1.2,-d/2-.03,1.45,2.35,.06,metal);box(x,base+2.48,-d/2-.38,2.0,.12,.8,trim);
      box(x,base+2.40,-d/2-.50,.50,.04,.2,lamp);for(const z of [-d/2+.4,d/2-.4])box(x+w/2+.06,base+H/2,z,.09,H,.09,trim);
    }
    return{a,parts,solids,glows};
  }
  function elementsNear(z,radius){return world.placesNear(z,radius).flatMap(p=>p.elements.filter(e=>KINDS.has(e.kind)));}
  return {
    populate(group,ox,oz){
      const entries=elementsNear(oz,128);for(const e of entries){if(tileZ(e.z)!==Math.round(oz/64))continue;const {a,parts,glows}=siteGeometry(e),root=new THREE.Group();root.name=`Liminal ${e.kind}`;root.position.set(a.x-ox,a.y,a.z-oz);root.rotation.y=a.angle;
        for(const [material,geometries]of parts){const merged=mergeGeometries(geometries,false);for(const g of geometries)g.dispose();if(!merged)throw new Error(`Cannot merge ${e.kind} geometry`);const mesh=new THREE.Mesh(merged,material);mesh.receiveShadow=true;mesh.castShadow=material!==glass;root.add(mesh);group.userData.ownedGeometries.push(merged);}if(world.roadsideGlow)for(const [x,y,z,width] of glows){const halo=new THREE.Sprite(world.roadsideGlow);halo.position.set(x,y,z);const size=clamp(width*2.5,1.6,4);halo.scale.set(size,size,1);root.add(halo);}root.userData.practicalLights=glows.map(([x,y,z])=>({kind:e.kind==='strange_billboard'?'billboard':'fixture',position:[x,y-.04,z],target:e.kind==='strange_billboard'?[x,y-2,.12]:[x,ground(a,x,z)+.03,z],power:e.kind==='strange_billboard'?1800:y>3?900:100,range:28,angle:1.02}));registerPracticalLights(group,root,{...a,id:e.id});group.add(root);(group.userData.liminalElements||=([])).push({id:e.id,kind:e.kind,z:e.z});}
    },
    collidersNear(z,radius=96){const result=[];for(const e of elementsNear(z,radius+32))if(Math.abs(e.z-z)<=radius+Math.max(e.length||0,20)/2){const built=siteGeometry(e);result.push(...built.solids);for(const list of built.parts.values())for(const geometry of list)geometry.dispose();}return result;},
    excludes(x,z){for(const e of elementsNear(z,45)){const a=anchor(e),dx=x-a.x,dz=z-a.z,c=Math.cos(a.angle),s=Math.sin(a.angle),lx=c*dx-s*dz,lz=s*dx+c*dz;
      if(e.kind==='play_structure'&&Math.abs(lz-3.2)<1.2){const verge=(world.roadHalfWidth?.(e.z)||8.1)+.45;if(lx*e.side>verge&&lx*e.side<e.offset-6.1)return true;}
      if(roadKinds.has(e.kind)){if(Math.abs(lx)<Math.max(e.offset||12,13)+4&&Math.abs(lz)<(e.length||34)/2+5)return true;}
      else if(Math.hypot(lx-(e.kind==='strange_billboard'?0:e.side*e.offset),lz)<(e.footprintRadius||e.extent||9)+2)return true;
    }return false;},
    dispose(){for(const m of materials)m.dispose();for(const t of textures)t.dispose();},
    state(){return{materials:materials.length,textures:textures.length};},
  };
}
