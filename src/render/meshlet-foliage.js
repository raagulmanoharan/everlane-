import {BufferGeometry,BufferAttribute,FrontSide} from 'three/webgpu';
import {BotanicalMaterial,configureBotanicalMaterial} from './vegetation-nodes.js';

/** Experimental paired leaf surfaces. Each back vertex gets the opposite
 * rounded normal and snow normal, not just reversed winding. No leaf is removed.
 * Input geometry and shared texture ownership stay with the caller. */
export function meshletFoliageGeometry(source,{leaves=true,born=-1000000}={}){
  if(!source.index||!source.attributes.normal)throw Error('Indexed botanical geometry with normals required');
  const geometry=new BufferGeometry(),count=source.attributes.position.count;
  for(const [name,attribute]of Object.entries(source.attributes)){
    if(attribute.isInterleavedBufferAttribute)throw Error('Interleaved botanical input is not supported');
    const values=new attribute.array.constructor(attribute.array.length*(leaves?2:1));values.set(attribute.array);
    if(leaves){values.set(attribute.array,attribute.array.length);if(name==='normal'||name==='snowNormal')for(let i=attribute.array.length;i<values.length;i++)values[i]=-values[i];}
    geometry.setAttribute(name,new BufferAttribute(values,attribute.itemSize,attribute.normalized));
  }
  const index=source.index.array,indices=new Uint32Array(index.length*(leaves?2:1));indices.set(index);
  if(leaves)for(let i=0;i<index.length;i+=3){indices[index.length+i]=index[i+2]+count;indices[index.length+i+1]=index[i+1]+count;indices[index.length+i+2]=index[i]+count;}
  geometry.setIndex(new BufferAttribute(indices,1));
  geometry.setAttribute('botanicalBorn',new BufferAttribute(new Float32Array(count*(leaves?2:1)).fill(born),1));
  geometry.boundingBox=source.boundingBox?.clone()||null;geometry.boundingSphere=source.boundingSphere?.clone()||null;
  geometry.userData.botanicalMeshlet={paired:leaves,sourceVertices:count,sourceTriangles:index.length/3};
  return geometry;
}

/** Rebuild from the same source maps and botanical recipe, without losing the
 * custom canopy lighting model through a plain standard-material conversion.
 * Mesh objects only: the production BatchedMesh path remains the default. */
export function meshletFoliageMaterial(source,uniforms,options){
  const material=new BotanicalMaterial({map:source.map,normalMap:source.normalMap,normalScale:source.normalScale?.clone(),roughnessMap:source.roughnessMap,roughness:source.roughness,color:source.color.clone(),alphaTest:source.alphaTest,side:FrontSide,forceSinglePass:true});
  material.defines={...source.defines};
  configureBotanicalMaterial(material,uniforms,{...options,meshlet:true});
  material.userData.meshletExperimental=true;
  return material;
}
