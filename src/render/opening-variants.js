import {Mesh,PlaneGeometry,Float32BufferAttribute} from 'three';

// Compile the real materials in the same lights, fog and HDR pass as
// their first draw. No dummy scene or colour-only shader variant.
// Only change visibility during compilation. No draw sees forced flags.
export async function compileDeparture(renderer,scene,camera,dust,fence,progress){
 const restore=[];
 // The first run of chain-link lies beyond the opening reserve. Compile
 // its actual vertex layout without publishing any geometry or drawing it.
 let template;
 if(fence){
   const geometry=new PlaneGeometry();
   geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(12).fill(1),3));
   template=new Mesh(geometry,fence);
   template.receiveShadow=template.castShadow=true;
 }
 function include(mesh){
   if(!mesh)return;
   const {visible,frustumCulled}=mesh;
   restore.push(()=>{mesh.visible=visible;mesh.frustumCulled=frustumCulled;});
   mesh.visible=true;mesh.frustumCulled=false;
 }
 try{
   if(template){scene.add(template);include(template);}
   include(dust?.mesh);
   include(dust?.litter);
   const layouts=new Set();
   scene.traverse(o=>{
     const {departureLayout,departureShader}=o.userData;
     if(departureShader)include(o);
     else if(departureLayout&&!layouts.has(departureLayout)){
       layouts.add(departureLayout);
       include(o);
     }
   });
   await renderer.compileAsync(scene,camera,null,progress);
 }finally{
   for(const reset of restore)reset();
   if(template){scene.remove(template);template.geometry.dispose();}
 }
}
