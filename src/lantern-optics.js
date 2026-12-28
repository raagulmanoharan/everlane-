import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicNodeMaterial,AdditiveBlending,
  DoubleSide,Vector3,Sphere} from 'three/webgpu';
import {float,vec3,vec4,uniform,uv,cameraPosition,cameraWorldMatrix,
  positionGeometry,modelWorldMatrix,normalize,dot,smoothstep,exp,varying} from 'three/tsl';

// One draw, no render target. The lamp belongs to the rotating physical
// Fresnel assembly. Depth testing hides it behind the ridge and buildings.
export function createLanternOptics(scene,compact){
  const geometry=new BufferGeometry(),positions=[],tex=[],indices=[];
  // Camera-facing halo and, on the compact renderer only, two sections of
  // light in the mist. Desktop already integrates the cones against depth.
  for(const side of compact?[0,-1,1]:[0]){
    const i=positions.length/3;
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push(x,y,side);tex.push(x,y);
    }
    indices.push(i,i+1,i+2,i+2,i+3,i);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(tex,2));
  geometry.setIndex(indices);
  geometry.boundingSphere=new Sphere(new Vector3(),compact?325:27);
  const material=new MeshBasicNodeMaterial({
    transparent:true,depthWrite:false,depthTest:true,fog:false,blending:AdditiveBlending,
    toneMapped:false,side:DoubleSide,forceSinglePass:true
  });
  const level=uniform(0),mist=uniform(0),axis=uniform(new Vector3(1,0,0));
  const eye=cameraPosition.sub(modelWorldMatrix.element(3).xyz);
  const n=normalize(eye),facing=dot(normalize(n.xz.add(.00001)),axis.xz).abs();
  const glint=smoothstep(.93,1,facing).pow(3);
  const diameter=smoothstep(65,550,eye.length()).mul(22).add(21).add(glint.mul(5));
  // Offset along the eye ray to the glass so the housing stays dark when
  // viewed through a foreground obstruction. The source remains registered.
  const offset=cameraWorldMatrix.element(0).xyz.mul(positionGeometry.x.sub(.5))
    .add(cameraWorldMatrix.element(1).xyz.mul(positionGeometry.y.sub(.5)));
  const glow=offset.mul(diameter).add(n.mul(4.7));
  const r=uv().sub(.5).mul(2),r2=dot(r,r);
  const luminous=exp(r2.mul(-57)).mul(1.55)
    .add(exp(r2.mul(-7.8)).mul(.26))
    .mul(varying(level.mul(glint.mul(2.5).add(.78))));
  let energy=luminous;
  material.positionNode=glow;
  if(compact){
    const along=positionGeometry.x.mul(306).add(2.6);
    const height=positionGeometry.y.sub(.5).mul(along.mul(.132).add(4.2));
    const beam=axis.mul(along.mul(positionGeometry.z))
      .add(vec3(0,height,0));
    const cone=positionGeometry.z.abs().greaterThan(.5);
    material.positionNode=cone.select(beam,glow);
    // Recover the physical cross section. Interpolated V on a taper
    // kinks across its diagonal and gives the haze a sharp triangular seam.
    const cross=varying(height).div(uv().x.mul(306*.132).add(4.2+2.6*.132)).mul(2);
    const scatter=exp(cross.mul(cross).mul(-5.8)).mul(float(1).sub(uv().x).pow(2))
      .mul(varying(mist.mul(float(1).sub(facing.mul(.74))))).mul(.39);
    energy=varying(positionGeometry.z).abs().greaterThan(.5).select(scatter,luminous);
  }
  material.colorNode=vec4(vec3(1,.72,.38).mul(energy),1);
  const mesh=new Mesh(geometry,material);
  mesh.name='Lantern Quay / Fresnel lens';mesh.visible=false;mesh.renderOrder=2;
  scene.add(mesh);
  return {
    update(source,direction,strength,haze){
      mesh.visible=!!source&&strength>.001;
      if(!mesh.visible)return;
      mesh.position.set(source.x,source.y+.24,source.z);
      axis.value.copy(direction);level.value=strength;mist.value=haze;
    },
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}
  };
}
