import * as THREE from 'three';
const smooth=THREE.MathUtils.smoothstep, clamp=THREE.MathUtils.clamp;

// An impact changes only vertices close to the contact patch. Work from
// the rest shape so shared seams, fitted lenses and trim move together.
export function buckle(point,panels) {
  const {x,y,z}=point;
  let dx=0,dy=0,dz=0,wear=0;
  for(const p of panels){
    const depth=p.depth;
    if(p.face==='front'||p.face==='rear'){
      const side=p.face==='front'?-1:1,run=z*side;
      if(run<1.02)continue;
      const across=Math.abs(x-p.x);
      const spread=1-smooth(across,.08,.51+depth*.98);
      const influence=spread*smooth(run,1.02,2.34);
      if(!influence)continue;
      const fascia=1-smooth(y,.55,.66);
      const top=smooth(y,.66,.81);
      // A compressed bonnet rises behind the hard leading edge. The
      // flexible bumper sags on its torn end instead of folding upwards.
      const fold=Math.sin(run*12.7+x*2.9)*.073+Math.sin(run*22-x*6)*.036;
      const crush=influence*depth;
      const crown=top*spread*depth*smooth(run,1.04,1.58)*(1-smooth(run,1.96,2.34));
      dz-=side*crush*(.51+.05*Math.sin(x*7.7+y*13)-.19*fascia);
      dy+=crown*(.25+fold*1.94)-crush*(.32*fascia+.045);
      dx+=crush*(.07*Math.sin(z*13.2+y*6.1)+x*.08);
      wear=Math.max(wear,crush*1.5+crown*.55,influence*(p.scuffed?.52:0));
    }else if(p.face==='roof'){
      const roof=smooth(y,1.13,1.43)*(1-smooth(Math.abs(x-p.x),.18,1.22));
      dy-=roof*depth*(.19+.04*Math.sin(z*11));
      wear=Math.max(wear,roof*depth);
    }else{
      const side=p.face==='left'?-1:1;
      const edge=smooth(side*x,.49,.86)*(1-smooth(y,.95,1.23));
      const distance=Math.abs(z-p.z);
      if(!edge || distance>1.6)continue;
      const weight=edge*(1-smooth(distance,.09,.68+depth*.77));
      dx-=side*depth*weight*(.29+.08*Math.sin(19*y+z*3.1));
      dy+=depth*weight*.065*Math.cos(z*9.3);
      wear=Math.max(wear,weight*depth*1.8,p.scuffed?edge*(1-smooth(distance,.4,1.55))*.65:0);
    }
  }
  point.set(x+clamp(dx,-.36,.36),y+clamp(dy,-.33,.38),z+clamp(dz,-.61,.61));
  return Math.min(1,wear);
}

export function createCrumple(cabin,headlamps){
  const body=cabin.getObjectByName('Vehicle_Body');
  const trims=['Fitted headlamp lenses','Rear running lenses','Reverse lenses','Registration plate'];
  const pieces=[body,...trims.map(name=>cabin.getObjectByName(name))].map(mesh=>{
    const g=mesh.geometry;
    const position=g.attributes.position,normal=g.attributes.normal;
    return {mesh,g,position,normal,rest:position.array.slice(),directions:normal.array.slice()};
  });
  const wear=new THREE.BufferAttribute(new Float32Array(body.geometry.attributes.position.count),1);
  body.geometry.setAttribute('impactWear',wear);
  const v=new THREE.Vector3(),m=new THREE.Matrix4();
  let revision=0;
  return function sync(damage){
    if(revision===damage.revision)return;
    revision=damage.revision;
    headlamps.setBroken(damage.lamps&3);
    for(const {mesh,g,position,normal,rest,directions} of pieces){
      const skin=mesh===body,plate=mesh.name==='Registration plate',front=mesh.name==='Fitted headlamp lenses';
      mesh.updateMatrix();
      m.copy(mesh.matrix).invert();
      if(!damage.panels.length){
        position.array.set(rest);normal.array.set(directions);
        if(skin)wear.array.fill(0);
      }else{
        for(let i=0;i<position.count;i++){
          v.fromArray(rest,i*3);
          if(plate)v.applyMatrix4(mesh.matrix);
          const sign=v.x>0?1:0;
          const broken=damage.lamps & (1<<((front||v.z<0?0:2)+sign));
          const lens=broken && Math.abs(v.x)>.4 && v.y>.60 && v.y<.85 && Math.abs(v.z)>2.23;
          const mark=buckle(v,damage.panels);
          if(skin)wear.setX(i,lens?1:mark);
          else if(plate)v.applyMatrix4(m);
          // Degenerate the broken half of the paired, single-draw lens.
          else if(broken)v.set(0,0,0);
          position.setXYZ(i,v.x,v.y,v.z);
        }
        g.computeVertexNormals();
        // Keep all authored normals outside the bent panels.
        if(skin)for(let i=0;i<normal.count;i++)if(wear.array[i]===0){
          const k=i*3;
          normal.setXYZ(i,directions[k],directions[k+1],directions[k+2]);
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
      g.computeBoundingSphere();
    }
    wear.needsUpdate=true;
  };
}
