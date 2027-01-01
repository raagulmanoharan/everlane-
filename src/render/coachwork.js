import {BoxGeometry,InstancedMesh,MeshBasicNodeMaterial,Object3D,CubeCamera,CubeRenderTarget,HalfFloatType,LinearFilter,Mesh,Scene,Vector3} from 'three/webgpu';
import {abs,cameraWorldMatrix,uniformCubeTexture,mix,dot,float,min,normalize,positionView,positionWorld,reflect,sign,smoothstep,vec3} from 'three/tsl';
import {live} from './surface-nodes.js';

// Three slots so glass and paint read two completed views while the next
// one is assembled. No surface can ever sample the face being written.
function captureSlot(){
  const target=new CubeRenderTarget(96,{type:HalfFloatType,minFilter:LinearFilter,magFilter:LinearFilter,generateMipmaps:false});
  target.texture.name='Sedan • sky, buildings and treeline';
  return target;
}
function liveCube(slot){
  const node=uniformCubeTexture(slot.value).onRenderUpdate(function(){this.value=slot.value;});
  node.onReference(function(){return this;});
  return node;
}

// Reflection-only occlusion, from resident building footprints. Never fetch
// lots or retain ownership of tile geometry from a camera pass.
function townCapture(chunks){
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicNodeMaterial({fog:false}),160);
  const transform=new Object3D();
  mesh.name='Resident walls in glass';
  mesh.frustumCulled=false;
  mesh.count=0;
  function collect(eye,sky){
    let n=0;
    for(const {group} of chunks.values()){
      if(Math.abs(group.position.x-eye.x)>180||Math.abs(group.position.z-eye.z)>180)continue;
      for(const list of [group.userData.terraces,group.userData.buildings]){
        if(!list)continue;
        for(const lot of list){
          const {x,y,z,width,height,depth,angle=0}=lot;
          if(!(height>0&&width>0&&depth>0)||!Number.isFinite(x+y+z+angle)||lot.landmark)continue;
          if((x-eye.x)**2+(z-eye.z)**2>125**2||n>=mesh.instanceMatrix.count)continue;
          transform.position.set(x,y+height*.5,z);
          transform.rotation.y=angle;
          transform.scale.set(width,height,depth);
          transform.updateMatrix();
          mesh.setMatrixAt(n++,transform.matrix);
        }
      }
    }
    mesh.count=n;mesh.visible=n>0;
    if(n){
      mesh.instanceMatrix.needsUpdate=true;
      if(sky)mesh.material.color.copy(sky.value).multiplyScalar(.19);
    }
  }
  return {mesh,collect,dispose(){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}};
}

// Strada (Leonxlnx, MIT, 49c6e86) motivated the car-height capture.
// Never recurse into the main world, render the sedan itself or rebake PMREM.
export function createCoachworkProbe(renderer){
  const targets=Array.from({length:3},captureSlot),target=targets[0];
  const previousMap={value:target.texture},currentMap={value:target.texture},blend={value:1};
  let front=0,back=1,cycles=0,buildings;
  const rig=new CubeCamera(.2,1600,target),scene=new Scene();
  rig.coordinateSystem=renderer.coordinateSystem;
  rig.updateCoordinateSystem();
  for(const camera of rig.children)camera.userData.foliageProxy=true;
  const eye=new Vector3(),center={value:eye},strength={value:0};
  const contributors=[];
  let horizon;
  let faces=0,age=0,since=0,submitted=0;
  function bind(sky,trees,chunks){
    horizon=sky.material.uniforms?.fogColor;
    for(const source of [sky,...trees]){
      const proxy=new Mesh(source.geometry,source.material);
      proxy.frustumCulled=false;
      proxy.renderOrder=source.renderOrder;
      scene.add(proxy);
      contributors.push({source,proxy});
    }
    if(chunks){buildings=townCapture(chunks);scene.add(buildings.mesh);}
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
    const read=slot=>{
      const map=liveCube(slot);
      const tap=(x,y,z)=>map.sample(r.add(vec3(x,y,z).mul(.051))).level(0).rgb;
      return softPaint
        ? tap(1,1,1).add(tap(-1,-1,1)).add(tap(1,-1,-1)).add(tap(-1,1,-1)).mul(.25)
        : map.sample(r).level(0).rgb;
    };
    const light=mix(read(previousMap),read(currentMap),live(blend));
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
    if(!exterior||eye.distanceToSquared(position)>24*24){
      faces=cycles=0;strength.value=0;age=3;blend.value=1;
      previousMap.value=currentMap.value;
      if(!exterior)return;
    }
    eye.copy(position);eye.y+=1.24;
    age+=dt;since+=dt;
    const interval=reduced?.042:.021;
    if(cycles){
      strength.value=Math.min(1,strength.value+dt*3);
      blend.value=Math.min(1,blend.value+dt/Math.max(.09,interval*5));
      if(since<interval)return;
      if(faces===0&&eye.distanceToSquared(rig.position)<.6&&age<3)return;
    }
    // Five faces contribute above the horizon. Skip -Y entirely.
    const face=faces<3?faces:faces+1;
    if(!faces){
      rig.position.copy(eye);rig.updateMatrixWorld(true);age=0;
      buildings?.collect(eye,horizon);
    }
    for(const {source,proxy} of contributors){
      proxy.visible=source.visible;
      proxy.position.copy(source.position);
    }
    // Keep the sky centred for all six faces, even while driving.
    contributors[0].proxy.position.copy(rig.position);
    const previous=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    try{
      renderer.setRenderTarget(targets[back],face);
      renderer.render(scene,rig.children[face]);
      submitted++;since=0;
      if(++faces===5){
        const old=front;
        front=back;back=3-old-front;
        previousMap.value=targets[cycles?old:front].texture;
        currentMap.value=targets[front].texture;
        blend.value=cycles?0:1;
        cycles++;faces=0;
      }
    }finally{renderer.setRenderTarget(previous,side,level);}
  }
  return {bind,sample,update,dispose(){for(const t of targets)t.dispose();buildings?.dispose();scene.clear();},
    get state(){return {submitted,cycles,front,back,blend:blend.value,buildings:buildings?.mesh.count??0,strength:strength.value,side:target.width};}};
}
