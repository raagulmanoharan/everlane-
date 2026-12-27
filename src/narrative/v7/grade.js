import {BufferAttribute,MathUtils} from 'three';

// Linear colour multipliers for the three fitted Rocketbox costumes.
// All distances below are bind-pose metres, shared by both texture tiers.
const oilskin=[.18,.29,.57],burgundy=[.72,.73,.83],tweed=[.97,.54,.33];
const dyed=new WeakSet();
const {smoothstep}=MathUtils;

// Match the jaw and the lip and nose cutouts baked by wardrobe.py.
function beard(u,v){
  function oval(cx,cy,rx,ry,edge){
    return 1-smoothstep(Math.hypot((u-cx)/rx,(v-cy)/ry),edge,1);
  }
  return oval(.498,.464,.196,.123,.55)*(1-oval(.498,.407,.061,.019,.5))*
    (1-oval(.498,.337,.064,.038,.65));
}

// Do this once during the V7 load, before either LOD is uploaded. Keep the
// original maps, facial controls and draw count. Clara has normalized RGBA
// on both base surfaces, so only write RGB into the imported attributes.
export function grade(man,id){
  const coat=id==='fisherman'?oilskin:id==='teacher'?burgundy:id==='reluctant'?tweed:null;
  if(!coat)return;
  man.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||dyed.has(mesh.geometry))return;
    const {geometry,material}=mesh;
    const face=material.name==='Skin and eyes',trim=material.name==='Cord and brushed wool';
    if(!face&&!trim&&material.name!=='Field coat')return;
    const {position,uv,color}=geometry.attributes;
    const rgb=color||new BufferAttribute(new Float32Array(position.count*3),3);
    for(let i=0;i<position.count;i++){
      const x=Math.abs(position.getX(i)),y=position.getY(i),front=-position.getZ(i);
      let [r,g,b]=coat;
      if(face){
        const under=(1-smoothstep(Math.hypot((y-1.573)/.014,(x-.033)/.025),.5,1))*smoothstep(front,.06,.094);
        const brow=(1-smoothstep(Math.hypot((y-1.607)/.012,(x-.035)/.03),.34,1))*smoothstep(front,.07,.097);
        let shade=1-.27*under-.34*brow;
        if(coat===oilskin){
          shade*=1-.66*beard(uv.getX(i),uv.getY(i));
          shade*=1-.66*Math.max(smoothstep(y,1.625,1.693),
            smoothstep(y,1.592,1.64)*(1-smoothstep(front,.017,.07)));
        }
        r=.85*shade;g=.82*shade;b=.83*shade;
      }else if(trim&&coat===burgundy){
        // The scarf and swept hair share a single draw.
        if(y>1.49){r=.17;g=.14;b=.14;}
        else {r=.38;g=.31;b=.32;}
      }else if(trim&&coat===tweed&&y>1.49){
        const grey=.64*(1-smoothstep(y,1.59,1.68))+.36*smoothstep(x,.043,.074);
        r=1+1.24*grey;g=1.06+2.18*grey;b=1.1+2.97*grey;
      }else{
        // Hands, trousers and jacket share the coat atlas.
        const joint=mesh.skeleton.bones[geometry.attributes.skinIndex.getX(i)];
        const dye=/Hand|Finger|Thigh|Calf/.test(joint.name)?0:smoothstep(y,.67,.74);
        r=1+dye*(r-1);g=1+dye*(g-1);b=1+dye*(b-1);
      }
      if(color){r*=color.getX(i);g*=color.getY(i);b*=color.getZ(i);}
      rgb.setXYZ(i,r,g,b);
    }
    if(!color)geometry.setAttribute('color',rgb);
    rgb.needsUpdate=true;
    material.vertexColors=true;
    material.needsUpdate=true;
    dyed.add(geometry);
  });
}
