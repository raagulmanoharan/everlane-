import {CubeCamera,CubeRenderTarget,HalfFloatType,LinearFilter,Mesh,Scene,Vector3} from 'three/webgpu';
import {abs,cameraWorldMatrix,cubeTexture,dot,float,min,normalize,positionView,positionWorld,reflect,sign,smoothstep,vec3} from 'three/tsl';
import {live} from './surface-nodes.js';

// Strada (Leonxlnx, MIT, 49c6e86, src/renderer and motor) motivated the
// vehicle-height capture and local box projection. Here the only contributors
// are the live sky and resident forest cards. No second county, lights,
// render of the vehicle into itself, PMREM rebuild or mirror recursion.
export function createCoachworkProbe(renderer){
  const target=new CubeRenderTarget(96,{type:HalfFloatType,minFilter:LinearFilter,magFilter:LinearFilter,generateMipmaps:false});
  target.texture.name='Sedan • sky and treeline';
  const rig=new CubeCamera(.2,1600,target),scene=new Scene();
  rig.coordinateSystem=renderer.coordinateSystem;
  rig.updateCoordinateSystem();
  for(const camera of rig.children)camera.userData.foliageProxy=true;
  const eye=new Vector3(),center={value:eye},strength={value:0};
  const contributors=[];
  let horizon;
  let faces=0,age=0,since=0,submitted=0;
  function bind(sky,trees){
    horizon=sky.material.uniforms?.fogColor;
    for(const source of [sky,...trees]){
      const proxy=new Mesh(source.geometry,source.material);
      proxy.frustumCulled=false;
      proxy.renderOrder=source.renderOrder;
      scene.add(proxy);
      contributors.push({source,proxy});
    }
  }
  // The capture origin stays fixed for a sweep. Centre the projection box
  // on the car every frame so the body never slides out of that volume.
  function sample(normal,softPaint=false){
    const incident=normalize(positionView);
    const ray=reflect(incident,normal).transformDirection(cameraWorldMatrix);
    const offset=positionWorld.sub(live(center,'vec3'));
    const toWall=vec3(11,15,11).sub(sign(ray).mul(offset)).div(abs(ray).max(.001));
    const r=normalize(ray.mul(min(toWall.x,min(toWall.y,toWall.z)).max(3)).add(offset.mul(.74)));
    // Paint scatters a wider cone than glass. Filter in direction space
    // so the footprint crosses cube seams without a six-face mip rebuild.
    // The four tetrahedron vertices have zero mean and equal axial spread.
    const tap=(x,y,z)=>cubeTexture(target.texture,r.add(vec3(x,y,z).mul(.051))).level(0).rgb;
    const capture=softPaint
      ? tap(1,1,1).add(tap(-1,-1,1)).add(tap(1,-1,-1)).add(tap(-1,1,-1)).mul(.25)
      : cubeTexture(target.texture,r).level(0).rgb;
    // Keep the captured radiance in scene space. Boosting the bright
    // half of the sky made pale paint converge on the window highlight.
    const light=capture;
    const above=smoothstep(-.035,.225,r.y);
    const weight=live(strength).mul(above);
    const edge=float(1).sub(abs(dot(normal,incident)).clamp()).pow(5);
    // A broad sky estimate during the initial sweep, gated by the same
    // reflected elevation as the live cube. Never lift the ground.
    const standby=above.sub(weight);
    const sky=horizon&&!softPaint?live(horizon,'color'):vec3(0);
    return {light,weight,edge,sky,standby};
  }
  function update(dt,position,exterior,reduced){
    if(!exterior){strength.value=0;age=3;return;}
    // Compare consecutive positions. Comparing with the start of a sweep
    // would continually invalidate a reduced-rate probe at highway speeds.
    if(eye.distanceToSquared(position)>24*24){faces=0;strength.value=0;}
    eye.copy(position);eye.y+=1.24;
    age+=dt;since+=dt;
    if(faces>=6){
      strength.value=Math.min(1,strength.value+dt*3);
      if(since<(reduced ? .105 : .036))return;
      if(faces%6===0&&eye.distanceToSquared(rig.position)<.6&&age<3)return;
    }
    // The probe contributes only above y=-.035. Even the widest paint
    // tap stays well clear of the -Y cube face (y <= -1/sqrt(3)). Leave
    // its time slot empty to save a forest and sky pass every six slots.
    const face=faces%6;
    if(face===3){faces++;since=0;return;}
    if(face===0){
      rig.position.copy(eye);rig.updateMatrixWorld(true);age=0;
    }
    for(const {source,proxy} of contributors){
      proxy.visible=source.visible;
      proxy.position.copy(source.position);
    }
    // Keep the sky centred for all six faces, even while driving.
    contributors[0].proxy.position.copy(rig.position);
    const previous=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    try{
      renderer.setRenderTarget(target,face);
      renderer.render(scene,rig.children[face]);
      faces++;submitted++;since=0;
    }finally{renderer.setRenderTarget(previous,side,level);}
  }
  return {bind,sample,update,dispose(){target.dispose();scene.clear();},
    get state(){return {submitted,strength:strength.value,side:target.width};}};
}
