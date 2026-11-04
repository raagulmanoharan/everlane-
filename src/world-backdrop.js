import * as THREE from 'three';
import {coastX} from './county-coast.js';
import {COUNTY} from './county-config.js';
import {createWaterMaterial,createWaterUniforms,disposeWaterUniforms,updateWaterWeather,setWaterDepth,createBasinWaterGeometry,WATER_BUDGET} from './water-material.js';
import {createRockWeatheringTexture,rockWeatheringGLSL} from './rock-weathering.js';

const field=`
float ridgeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ridgeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ridgeHash(i),ridgeHash(i+vec2(1.,0.)),f.x),mix(ridgeHash(i+vec2(0.,1.)),ridgeHash(i+vec2(1.)),f.x),f.y);}
`;

/** Three bounded terrain LODs with stitched edges and eroded rock shading. */
export function createWorldBackdrop(world){
 const scene=world.scene,root=new THREE.Group();root.name='Layered mountain and water horizon';scene.add(root);
 const ownsWeathering=!world.rockWeatheringTexture,weathering=world.rockWeatheringTexture||createRockWeatheringTexture(world.seed||0);
 const cutouts=Array.from({length:3},()=>new THREE.Vector4()),snow={value:0},clock={value:0};
 const levels=[{size:8192,segments:256,snap:1024,drop:2},{size:24576,segments:192,snap:4096,drop:6},{size:65536,segments:256,snap:4096,drop:12}];
 // Visible and staging geometry are allocated once. More resolution is kept
 // on the first ridgeline (32 m cells), matching the finer county atlas and
 // connected erosion relief. The far range uses 256 m rather than 341 m
 // cells so its eroded crests survive silhouetting. The added 57,344 far
 // triangles keep the same two buffers and 16-vertex cooperative yields.
 const geometryPools=levels.map(s=>Array.from({length:2},()=>{const g=new THREE.PlaneGeometry(s.size,s.size,s.segments,s.segments);g.rotateX(-Math.PI/2);g.setAttribute('mountainConcavity',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count),1));return g;}));
 const tiles=levels.map(()=>null),requests=levels.map(()=>null),keys=levels.map(()=>''),waterMeshes=new Map();let job=null,rebuilds=0,maxSliceMs=0;
 function material(index){
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,defines:{PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1}});
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{boundaryCutout:{value:cutouts[index]},boundaryRock:{value:world.rockTexture},boundaryGrass:{value:world.grassTexture},boundarySnow:snow,rockWeathering:{value:weathering}});
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float mountainConcavity;varying float vMountainConcavity;varying vec3 vBoundaryWorld;varying vec3 vBoundaryNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMountainConcavity=mountainConcavity;vBoundaryWorld=(modelMatrix*vec4(position,1.)).xyz;vBoundaryNormal=normalize(mat3(modelMatrix)*normal);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vMountainConcavity;varying vec3 vBoundaryWorld;varying vec3 vBoundaryNormal;uniform vec4 boundaryCutout;uniform sampler2D boundaryRock,boundaryGrass;uniform float boundarySnow;${field}${rockWeatheringGLSL}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=vBoundaryWorld.xz;
    if(p.x>boundaryCutout.x&&p.y>boundaryCutout.y&&p.x<boundaryCutout.z&&p.y<boundaryCutout.w)discard;
    vec3 n=abs(normalize(vBoundaryNormal));float slope=1.-n.y;
    vec3 weights=pow(n,vec3(4.));weights/=max(dot(weights,vec3(1.)),.0001);
    vec3 q=vBoundaryWorld;
    vec2 warp=vec2(ridgeNoise(p*.0017),ridgeNoise(p*.0023+17.))-.5;
    vec3 a=q*.019+vec3(warp.x,warp.y,warp.x-warp.y)*1.8;
    vec3 b=q*.043+vec3(19.3,8.7,31.1);
    mat2 rotate=mat2(.8,-.6,.6,.8);
    vec3 rockA=texture2D(boundaryRock,a.yz).rgb*weights.x+texture2D(boundaryRock,a.xz).rgb*weights.y+texture2D(boundaryRock,a.xy).rgb*weights.z;
    vec3 rockB=texture2D(boundaryRock,rotate*b.yz).rgb*weights.x+texture2D(boundaryRock,rotate*b.xz).rgb*weights.y+texture2D(boundaryRock,rotate*b.xy).rgb*weights.z;
    float macro=ridgeNoise(p*.0013+q.y*.0007),mineralPatch=ridgeNoise(p*.0061+warp*1.3);
    vec3 rock=mix(rockA,rockB,.25+mineralPatch*.35)*mix(vec3(.62,.67,.70),vec3(.86,.79,.68),macro*.65);
    vec3 mappedRockNormal;float mappedRockHeight,mappedRockRoughness;
    weatheredRock(q,vBoundaryNormal,mappedRockNormal,mappedRockHeight,mappedRockRoughness);
    rock*=.70+mappedRockHeight*.58;
    // Broken strata and mineral patches, not a repeated horizontal stripe.
    float strata=ridgeNoise(vec2(q.x*.004+q.z*.002,q.y*.016)+warp*2.);
    rock*=.72+.22*strata+.16*mineralPatch;
    float cavity=clamp(vMountainConcavity,0.,1.);
    vec3 grass=texture2D(boundaryGrass,p*.035).rgb*vec3(.36,.43,.31);
    float exposed=max(smoothstep(.06,.25,slope),smoothstep(350.,1050.,q.y));
    vec3 land=mix(grass,rock,exposed);
    // Continuous, warped canopy texture: no repeated circular crown lattice.
    vec2 canopyWarp=vec2(ridgeNoise(p*.009),ridgeNoise(p*.011+39.))*9.;
    float crown=ridgeNoise((p+canopyWarp)*.095);
    float canopy=(.57+.30*crown)*(.72+.28*ridgeNoise(p*.018));
    float treeline=1.-smoothstep(1050.+ridgeNoise(p*.001)*350.,1700.,q.y);
    float grove=smoothstep(.32,.68,ridgeNoise(p*.0041+warp*2.));
    float sheltered=1.-smoothstep(.035,.25,-vMountainConcavity);
    float cover=treeline*(1.-smoothstep(.12,.32,slope))*smoothstep(500.,750.,abs(p.x))*sheltered*(.12+.68*grove);
    land=mix(land,vec3(.052,.085,.059)*canopy,cover*.75);
    // Concave gullies keep darker sheltered rock and collect scree/snow.
    float scree=cavity*(1.-smoothstep(.15,.48,slope))*(1.-treeline);
    land=mix(land,rock*vec3(.80,.79,.75),scree*.45);
    land*=1.-cavity*.24;
    float snowline=3000.+ridgeNoise(p*.0006)*600.-boundarySnow*1600.;
    float retention=smoothstep(.35,.85,n.y+cavity*.22+(mineralPatch-.5)*.16);
    float ice=smoothstep(snowline,snowline+450.,q.y)*retention;
    diffuseColor.rgb*=mix(land,vec3(.57,.63,.67),ice*.92);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    // The mipmapped normal/height data retains real fractured surface relief.
    normal=normalize(mix(normal,mat3(viewMatrix)*mappedRockNormal,exposed*(1.-cover)*(1.-ice)*.85));
    normal=weatheredReliefNormal(normal,-vViewPosition,mappedRockHeight*1.6*exposed*(1.-cover)*(1.-ice));
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(1.,mappedRockRoughness,exposed*(1.-cover)*(1.-ice));
   `);
  };m.customProgramCacheKey=()=> 'world-boundary-eroded-rock-v5';return m;
 }
 const materials=levels.map((_,i)=>material(i));
 const ownsWaterUniforms=!world.waterUniforms,waterUniforms=world.waterUniforms||createWaterUniforms();
 const waterMaterial=createWaterMaterial(waterUniforms,{persistent:true});
 function syncWater(z){
  const wanted=new Set();
  if(world.county?.manifest.coast){
   const id='greywater-sea';wanted.add(id);
   if(!waterMeshes.has(id)){
    const vertices=[],indices=[],depth=[],north=COUNTY.bounds.maxZ+40000,south=COUNTY.bounds.minZ-40000,count=Math.ceil((north-south)/128),columns=4;
    for(let i=0;i<=count;i++){
     const z=north-(north-south)*i/count,edge=coastX(z),xs=[-120000,edge-60,edge-5,edge+8];
     for(let k=0;k<columns;k++){vertices.push(xs[k],0,z);depth.push(k===3?0:Math.min(32,3+Math.max(0,edge-xs[k])*.13));}
     if(i)for(let k=0;k<columns-1;k++){const a=(i-1)*columns+k,b=a+columns;indices.push(a,a+1,b,a+1,b+1,b);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();setWaterDepth(g,depth);
    const mesh=new THREE.Mesh(g,waterMaterial);mesh.name=id;root.add(mesh);waterMeshes.set(id,mesh);
   }
  }
  for(const river of world.county?.manifest.rivers||[]){
   wanted.add(river.id);if(waterMeshes.has(river.id))continue;
   const vertices=[],indices=[],depth=[],ps=river.points,columns=[-1,-.96,-.65,0,.65,.96,1];
   for(let i=0;i<ps.length;i++){
    const p=ps[i],a=ps[Math.max(0,i-1)],b=ps[Math.min(ps.length-1,i+1)],length=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/length,nz=-(b.x-a.x)/length;
    // Small bank overlap reaches the actual sampled terrain triangles. The
    // ideal hydrology edge alone can end centimetres above a coarse bank;
    // land depth hides the excess without changing water level or mesh count.
    for(const side of columns){const distance=p.width*.5*side+(Math.abs(side)===1?Math.sign(side)*6:0);vertices.push(p.x+nx*distance,p.y,p.z+nz*distance);depth.push(Math.min(8,(1-Math.abs(side))*p.width*.5*.12));}
    if(i)for(let k=0;k<columns.length-1;k++){const a=(i-1)*columns.length+k,b=a+columns.length;indices.push(a,b,a+1,a+1,b,b+1);}
   }
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();setWaterDepth(geometry,depth);
   const mesh=new THREE.Mesh(geometry,waterMaterial);mesh.name=river.id;root.add(mesh);waterMeshes.set(river.id,mesh);
  }
  for(const p of world.boundary().lakesNear(z,34000)){
   wanted.add(p.id);if(waterMeshes.has(p.id))continue;
   const geometry=world.county?createBasinWaterGeometry(p.rx,p.rz):new THREE.PlaneGeometry(35400,p.radius*2);if(!world.county)geometry.rotateX(-Math.PI/2);
   const mesh=new THREE.Mesh(geometry,waterMaterial);mesh.position.set(world.county?p.x:p.side*18300,p.level,p.z);mesh.name=p.id;root.add(mesh);waterMeshes.set(p.id,mesh);
  }
  for(const [id,mesh]of waterMeshes)if(!wanted.has(id)){root.remove(mesh);mesh.geometry.dispose();waterMeshes.delete(id);}
 }
 function* build(index,ox,oz,key){
  const settings=levels[index],g=geometryPools[index].pop();
  const p=g.attributes.position,n=g.attributes.normal,cavity=g.attributes.mountainConcavity,rows=settings.segments+1,step=settings.size/settings.segments;
  const coarser=levels[index+1];
  for(let i=0;i<p.count;i++){
   if(i%16===0)yield;
   const x=ox+p.getX(i),z=oz+p.getZ(i);let height=world.heightAt(x,z)-settings.drop;
   if(coarser){
    const cell=coarser.size/coarser.segments,edge=settings.size/2-Math.max(Math.abs(p.getX(i)),Math.abs(p.getZ(i)));
    if(edge<cell*2){
     const x0=Math.floor(x/cell)*cell,z0=Math.floor(z/cell)*cell,u=(x-x0)/cell,v=(z-z0)/cell;
     const a=world.heightAt(x0,z0),b=world.heightAt(x0+cell,z0),c=world.heightAt(x0,z0+cell),d=world.heightAt(x0+cell,z0+cell);
     // The outermost vertices follow the next grid, 25 cm above it to
     // cover sub-pixel Float32 cracks. All snap distances
     // and extents align with that coarser world-space lattice.
     const coarse=THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,u),THREE.MathUtils.lerp(c,d,u),v)-coarser.drop+.25;
     height=THREE.MathUtils.lerp(coarse,height,THREE.MathUtils.smoothstep(edge,0,cell*2));
    }
   }
   p.setY(i,height);
  }
  // Finite differences avoid a single large normal-building task at publication.
  for(let i=0;i<p.count;i++){
   if(i%256===0)yield;
   const row=Math.floor(i/rows),col=i%rows,l=col?i-1:i,r=col<rows-1?i+1:i,b=row?i-rows:i,t=row<rows-1?i+rows:i;
   // Sobel slopes smooth lighting across coarse grid diagonals while leaving
   // the actual pointed silhouette, collision heights and stitched edges intact.
   const bl=b-col+(col?col-1:col),br=b-col+(col<rows-1?col+1:col),tl=t-col+(col?col-1:col),tr=t-col+(col<rows-1?col+1:col);
   const nx=(p.getY(bl)+2*p.getY(l)+p.getY(tl)-p.getY(br)-2*p.getY(r)-p.getY(tr))/(4*step*(r-l||1));
   const nz=(p.getY(bl)+2*p.getY(b)+p.getY(br)-p.getY(tl)-2*p.getY(t)-p.getY(tr))/(4*step*((t-b)/rows||1)),length=Math.hypot(nx,1,nz);n.setXYZ(i,nx/length,1/length,nz/length);
   cavity.setX(i,row&&col&&row<rows-1&&col<rows-1?THREE.MathUtils.clamp((p.getY(l)+p.getY(r)+p.getY(b)+p.getY(t)-4*p.getY(i))/(step*.65),-1,1):0);
  }
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,5000,0),Math.hypot(settings.size*.72,15000));
  p.needsUpdate=true;n.needsUpdate=true;cavity.needsUpdate=true;
  const mesh=new THREE.Mesh(g,materials[index]);mesh.position.set(ox,0,oz);mesh.name=['Foothills and middle ridges','Middle mountain ranges','Distant massifs'][index];mesh.userData.mountainLOD=index;return {mesh,index,key,ox,oz};
 }
 function update(position,weather={},immediate=false){
  snow.value=world.surfaceUniforms?.surfaceSnow.value||0;clock.value=weather.elapsed||0;updateWaterWeather(waterUniforms,weather);
  const f=world.farTerrain?.position;if(f)cutouts[0].set(f.x-1008,f.z-1008,f.x+1008,f.z+1008);
  for(let i=0;i<levels.length;i++){
   const snap=levels[i].snap,ox=Math.round(position.x/snap)*snap,oz=Math.round(position.z/snap)*snap,key=`${ox}:${oz}`;
   if(key!==keys[i]){keys[i]=key;requests[i]={index:i,ox,oz,key};if(!i)syncWater(position.z);}
  }
  const started=performance.now(),deadline=immediate?Infinity:started+.8;
  do{
   if(!job){const request=requests.find(Boolean);if(!request)break;requests[request.index]=null;job={task:build(request.index,request.ox,request.oz,request.key)};}
   const result=job.task.next();if(result.done){job=null;const tile=result.value;
    if(tile.key===keys[tile.index]){const old=tiles[tile.index];if(old){root.remove(old.mesh);geometryPools[tile.index].push(old.mesh.geometry);}tiles[tile.index]=tile;root.add(tile.mesh);rebuilds++;
     if(tile.index<levels.length-1){const half=levels[tile.index].size/2-.5;cutouts[tile.index+1].set(tile.ox-half,tile.oz-half,tile.ox+half,tile.oz+half);}
    }else geometryPools[tile.index].push(tile.mesh.geometry);
   }
  }while(performance.now()<deadline);
  if(!immediate)maxSliceMs=Math.max(maxSliceMs,performance.now()-started);
 }
 return {update,get state(){return{layers:3,terrainBuffers:levels.length*2,terrainMeshes:tiles.filter(Boolean).length,vertices:tiles.reduce((n,t)=>n+(t?.mesh.geometry.attributes.position.count||0),0),waterMeshes:waterMeshes.size,water:{...WATER_BUDGET,ior:1.333,reflection:waterUniforms.waterSkyEnabled.value?'shared visible sky cache':'existing environment'},rebuilds,maxSliceMs,pending:!!job||requests.some(Boolean)};},dispose(){
  if(job){let r;do{r=job.task.next();}while(!r.done);r.value.mesh.geometry.dispose();job=null;}
  for(const t of tiles)t?.mesh.geometry.dispose();for(const pool of geometryPools)for(const g of pool)g.dispose();for(const m of waterMeshes.values())m.geometry.dispose();for(const m of materials)m.dispose();waterMaterial.dispose();if(ownsWaterUniforms)disposeWaterUniforms(waterUniforms);if(ownsWeathering)weathering.dispose();scene.remove(root);
 }};
}
