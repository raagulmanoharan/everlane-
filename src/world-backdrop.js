import * as THREE from 'three';

const field=`
float ridgeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ridgeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ridgeHash(i),ridgeHash(i+vec2(1.,0.)),f.x),mix(ridgeHash(i+vec2(0.,1.)),ridgeHash(i+vec2(1.)),f.x),f.y);}
`;

/** Two bounded, world-anchored terrain LODs. No tree generation or shadow maps. */
export function createWorldBackdrop(world){
 const scene=world.scene,root=new THREE.Group();root.name='Layered mountain and water horizon';scene.add(root);
 const nearBounds=new THREE.Vector4(),midBounds=new THREE.Vector4(),snow={value:0},clock={value:0};
 const levels=[{size:8192,segments:128,snap:1024,drop:2},{size:65536,segments:256,snap:4096,drop:12}];
 // Allocate both buffers at startup; crossing a tile never constructs another
 // 65k-vertex PlaneGeometry or discards its GPU buffers.
 const geometryPools=levels.map(s=>Array.from({length:2},()=>{const g=new THREE.PlaneGeometry(s.size,s.size,s.segments,s.segments);g.rotateX(-Math.PI/2);return g;}));
 const tiles=[null,null],requests=[null,null],keys=['',''],waterMeshes=new Map();let job=null,rebuilds=0,maxSliceMs=0;
 function material(index){
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,defines:{PERSISTENT_SCENERY:1,SURFACE_FOG_GROUND:1}});
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{boundaryCutout:{value:index?midBounds:nearBounds},boundaryRock:{value:world.rockTexture},boundaryGrass:{value:world.grassTexture},boundarySnow:snow});
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBoundaryWorld;varying vec3 vBoundaryNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBoundaryWorld=(modelMatrix*vec4(position,1.)).xyz;vBoundaryNormal=normalize(mat3(modelMatrix)*normal);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vBoundaryWorld;varying vec3 vBoundaryNormal;uniform vec4 boundaryCutout;uniform sampler2D boundaryRock,boundaryGrass;uniform float boundarySnow;${field}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=vBoundaryWorld.xz;
    if(p.x>boundaryCutout.x&&p.y>boundaryCutout.y&&p.x<boundaryCutout.z&&p.y<boundaryCutout.w)discard;
    vec3 n=abs(normalize(vBoundaryNormal));float slope=1.-n.y;
    vec2 face=n.x>n.z?vBoundaryWorld.zy:vBoundaryWorld.xy;
    vec2 warp=vec2(ridgeNoise(p*.0017),ridgeNoise(p*.0023+17.))*24.;
    vec3 rock=mix(texture2D(boundaryRock,face*.016+warp).rgb,texture2D(boundaryRock,mat2(.8,-.6,.6,.8)*face*.027-warp).rgb,.43);
    float strata=.96+.04*sin(vBoundaryWorld.y*.046+ridgeNoise(p*.004)*7.);
    rock*=vec3(.77,.83,.86)*strata*(.76+.28*ridgeNoise(p*.008));
    vec3 grass=texture2D(boundaryGrass,p*.035).rgb*vec3(.36,.43,.31);
    float exposed=max(smoothstep(.09,.40,slope),smoothstep(220.,1300.,vBoundaryWorld.y));
    vec3 land=mix(grass,rock,exposed);
    // Beyond individual-tree range, overlapping canopy crowns become surface
    // detail. No extra trees or draw calls are generated on remote mountains.
    vec2 crownCell=floor(p/13.),crownLocal=fract(p/13.)-.5;
    float crown=1.-smoothstep(.12,.65,length(crownLocal+vec2(ridgeHash(crownCell),ridgeHash(crownCell+19.))*.25-.125));
    float canopy=(.58+.28*crown)*(.72+.28*ridgeNoise(p*.08));
    float treeline=1.-smoothstep(1050.+ridgeNoise(p*.001)*350.,1700.,vBoundaryWorld.y);
    float cover=treeline*(1.-smoothstep(.35,.7,slope))*smoothstep(500.,750.,abs(p.x));
    land=mix(land,vec3(.052,.085,.059)*canopy,cover*.92);
    float snowline=2500.+ridgeNoise(p*.0006)*1000.-boundarySnow*2000.;
    float ice=smoothstep(snowline,snowline+420.,vBoundaryWorld.y)*smoothstep(.22,.76,n.y+ridgeNoise(face*.009)*.23);
    diffuseColor.rgb*=mix(land,vec3(.78,.82,.84),ice*.95);
   `);
  };m.customProgramCacheKey=()=> 'world-boundary-rock-v2';return m;
 }
 const materials=[material(0),material(1)];
 const waterMaterial=new THREE.MeshStandardMaterial({color:0x344b51,roughness:.31,metalness:.24,defines:{PERSISTENT_SCENERY:1}});
 waterMaterial.onBeforeCompile=shader=>{
  shader.uniforms.boundaryTime=clock;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBasinWorld;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBasinWorld=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBasinWorld;uniform float boundaryTime;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float waves=sin(vBasinWorld.x*.18+vBasinWorld.z*.12+boundaryTime*.28)*.018+sin(vBasinWorld.z*.43-boundaryTime*.41)*.012;
    normal=normalize(normal+vec3(waves,0.,waves*.4));
   `);
 };waterMaterial.customProgramCacheKey=()=> 'world-boundary-water-v1';
 function syncWater(z){
  const wanted=new Set();
  for(const p of world.boundary().lakesNear(z,34000)){
   wanted.add(p.id);if(waterMeshes.has(p.id))continue;
   const geometry=new THREE.PlaneGeometry(35400,p.radius*2);geometry.rotateX(-Math.PI/2);
   const mesh=new THREE.Mesh(geometry,waterMaterial);mesh.position.set(p.side*18300,p.level,p.z);mesh.name=p.id;root.add(mesh);waterMeshes.set(p.id,mesh);
  }
  for(const [id,mesh]of waterMeshes)if(!wanted.has(id)){root.remove(mesh);mesh.geometry.dispose();waterMeshes.delete(id);}
 }
 function* build(index,ox,oz,key){
  const settings=levels[index],g=geometryPools[index].pop();
  const p=g.attributes.position,n=g.attributes.normal,rows=settings.segments+1,step=settings.size/settings.segments;
  for(let i=0;i<p.count;i++){if(i%64===0)yield;p.setY(i,world.heightAt(ox+p.getX(i),oz+p.getZ(i))-settings.drop);}
  // Finite differences avoid a single large normal-building task at publication.
  for(let i=0;i<p.count;i++){
   if(i%256===0)yield;
   const row=Math.floor(i/rows),col=i%rows,l=col?i-1:i,r=col<rows-1?i+1:i,b=row?i-rows:i,t=row<rows-1?i+rows:i;
   const nx=(p.getY(l)-p.getY(r))/(step*(r-l||1)),nz=(p.getY(b)-p.getY(t))/(step*((t-b)/rows||1)),length=Math.hypot(nx,1,nz);n.setXYZ(i,nx/length,1/length,nz/length);
  }
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,5000,0),Math.hypot(settings.size*.72,15000));
  p.needsUpdate=true;n.needsUpdate=true;
  const mesh=new THREE.Mesh(g,materials[index]);mesh.position.set(ox,0,oz);mesh.name=index?'Distant massifs':'Foothills and middle ridges';return {mesh,index,key,ox,oz};
 }
 function update(position,weather={},immediate=false){
  snow.value=world.surfaceUniforms?.surfaceSnow.value||0;clock.value=weather.elapsed||0;
  const f=world.farTerrain?.position;if(f)nearBounds.set(f.x-1008,f.z-1008,f.x+1008,f.z+1008);
  for(let i=0;i<2;i++){
   const snap=levels[i].snap,ox=Math.round(position.x/snap)*snap,oz=Math.round(position.z/snap)*snap,key=`${ox}:${oz}`;
   if(key!==keys[i]){keys[i]=key;requests[i]={index:i,ox,oz,key};if(!i)syncWater(position.z);}
  }
  const started=performance.now(),deadline=immediate?Infinity:started+.8;
  do{
   if(!job){const request=requests[0]||requests[1];if(!request)break;requests[request.index]=null;job={task:build(request.index,request.ox,request.oz,request.key)};}
   const result=job.task.next();if(result.done){job=null;const tile=result.value;
    if(tile.key===keys[tile.index]){const old=tiles[tile.index];if(old){root.remove(old.mesh);geometryPools[tile.index].push(old.mesh.geometry);}tiles[tile.index]=tile;root.add(tile.mesh);rebuilds++;
     if(!tile.index)midBounds.set(tile.ox-4048,tile.oz-4048,tile.ox+4048,tile.oz+4048);
    }else geometryPools[tile.index].push(tile.mesh.geometry);
   }
  }while(performance.now()<deadline);
  if(!immediate)maxSliceMs=Math.max(maxSliceMs,performance.now()-started);
 }
 return {update,get state(){return{layers:4,terrainMeshes:tiles.filter(Boolean).length,vertices:tiles.reduce((n,t)=>n+(t?.mesh.geometry.attributes.position.count||0),0),waterMeshes:waterMeshes.size,rebuilds,maxSliceMs,pending:!!job||requests.some(Boolean)};},dispose(){
  if(job){let r;do{r=job.task.next();}while(!r.done);r.value.mesh.geometry.dispose();job=null;}
  for(const t of tiles)t?.mesh.geometry.dispose();for(const pool of geometryPools)for(const g of pool)g.dispose();for(const m of waterMeshes.values())m.geometry.dispose();for(const m of materials)m.dispose();waterMaterial.dispose();scene.remove(root);
 }};
}
