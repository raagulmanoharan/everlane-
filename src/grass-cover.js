import * as THREE from 'three';
import {ecologyAt,ecologyUniform,meadowPatchAt} from './ground-ecology.js';

// One shared tuft/material and one capacity class, recycled with terrain chunks.
export const GRASS_GRID=96;
export const GRASS_CAPACITY=GRASS_GRID*GRASS_GRID;
export const GRASS_FADE=[78,132];
export const GRASS_CULL=GRASS_FADE[1]+Math.SQRT2*32+2;
const up=new THREE.Vector3(0,1,0);
function hash(x,z,s){let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(s|0,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}

// Use the already-built triangles, rather than evaluating the procedural world
// twenty times for each root and normal. Also matches the actual rendered slope.
export function terrainGrassSample(geometry,size,x,z,out){
  const p=geometry.attributes.position,n=Math.round(Math.sqrt(p.count))-1,step=size/n;
  const gx=Math.max(0,Math.min(n-1e-6,(x+size/2)/step)),gz=Math.max(0,Math.min(n-1e-6,(z+size/2)/step));
  const ix=Math.floor(gx),iz=Math.floor(gz),u=gx-ix,v=gz-iz,i=iz*(n+1)+ix;
  const a=p.getY(i),b=p.getY(i+1),c=p.getY(i+n+1),d=p.getY(i+n+2);
  const dx=u+v<=1?b-a:d-c,dz=u+v<=1?c-a:d-b;
  out.y=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  out.normal.set(-dx/step,1,-dz/step).normalize();return out;
}

export function* buildGrassCover(world,geometry,cx,cz){
  const size=world.size,ox=cx*size,oz=cz*size,seed=world.seed,step=size/GRASS_GRID;
  // Keep detail bounded around the playable road landscape; distant vegetation
  // remains a ground material, not millions of offscreen grass instances.
  if(Math.abs(world.boundary().offset(ox,oz))>192+size&&!world.authored?.().detailAllowed(ox,oz,32))return null;
  const grass=world.acquireGrass(GRASS_CAPACITY),q=new THREE.Quaternion(),turn=new THREE.Quaternion(),point=new THREE.Vector3(),scale=new THREE.Vector3(),tint=new THREE.Color();
  const surface={y:0,normal:new THREE.Vector3()},ecology=[0,0,0],ecologySeed=ecologyUniform(world).value;let used=0;
  for(let i=0;i<GRASS_CAPACITY;i++){
    if(i%8===0)yield;
    // Jittered cells preserve organic placement without random large empty holes.
    const ix=i%GRASS_GRID,iz=Math.floor(i/GRASS_GRID),sx=cx*GRASS_GRID+ix,sz=cz*GRASS_GRID+iz;
    const x=(ix+.12+hash(sx,sz,seed+411)*.76)*step-size/2,z=(iz+.12+hash(sx,sz,seed+427)*.76)*step-size/2;
    const wx=ox+x,wz=oz+z,d=Math.abs(wx-world.roadCenter(wz));
    const shoulderDistance=d-world.roadHalfWidth(wz);
    if(shoulderDistance<.42||(d>192&&!world.authored?.().detailAllowed(wx,wz)))continue;
    terrainGrassSample(geometry,size,x,z,surface);
    if(surface.y<1||surface.normal.y<.68)continue;
    const field=world.ruralFieldAt(wz),woodland=world.forestAt(wx,wz,field),patch=meadowPatchAt(wx,wz,ecologySeed),random=hash(sx,sz,seed+617);
    const density=(.89+patch*.10-woodland*.04)*THREE.MathUtils.smoothstep(surface.normal.y,.68,.86);
    if(random>density*THREE.MathUtils.smoothstep(shoulderDistance,.40,1.35))continue;
    if((field?.type==='farmland'||field?.type==='barren')&&hash(sx,sz,seed+123)<field.weight*(field.type==='barren'?.96:.75))continue;
    if(world.discoveryExcludes(wx,wz)||world.neighborhoodLaneAt(wx,wz)>0||world.waterAt(wx,wz)||world.liminalExcludes(wx,wz)||world.branchExcludes(wx,wz,1)||world.buildingInfluence(wx,wz))continue;
    const site=world.siteAt(wz);if(d<11.5&&site.active&&Math.abs(wz-site.z)<15)continue;
    const variation=hash(sx,sz,seed+433),accent=hash(sx,sz,seed+434),tall=field?.tall??(field?.type==='wild_field'?field.weight:0);
    const shoulderScale=THREE.MathUtils.lerp(.38,1,THREE.MathUtils.smoothstep(shoulderDistance,.4,1.7));
    const width=(1.30+variation*.40)*shoulderScale;
    // A continuous short sward under taller blades, not widely spaced giant tufts.
    const basal=(.18+patch*patch*.25+variation*.13)*(1-woodland*.30);
    const height=accent<.73-patch*.34?basal:basal+(.16+patch*.42+tall*.55)*(1-woodland*.45);
    q.setFromUnitVectors(up,surface.normal);q.multiply(turn.setFromAxisAngle(up,hash(sx,sz,seed+435)*Math.PI*2));
    world.matrix.compose(point.set(x,surface.y-.035,z),q,scale.set(width,height*shoulderScale,width*(.88+accent*.23)));
    grass.setMatrixAt(used,world.matrix);ecologyAt(wx,wz,ecologySeed,ecology);tint.setRGB(...ecology);grass.setColorAt(used++,tint);
  }
  grass.count=used;
  if(!used){world.recycleGrass(grass);return null;}
  grass.instanceMatrix.needsUpdate=true;grass.instanceColor.needsUpdate=true;grass.computeBoundingSphere();return grass;
}

export function configureGrassCover(world){
  world.grassViewer={value:new THREE.Vector3()};const material=world.grass.material,compile=material.onBeforeCompile;
  material.defines={...material.defines,SURFACE_FOG_PLANT:1};
  material.onBeforeCompile=shader=>{
    compile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','/* rounded grass normals remain upward */'));
    shader.uniforms.grassViewer=world.grassViewer;Object.assign(shader.uniforms,world.surfaceUniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 grassViewer;uniform float surfaceSnow;varying float vGrassBladeHeight;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float surfaceSnow,surfaceAutumn,surfaceSummer,surfaceWetness;varying float vGrassBladeHeight;').replace('#include <color_fragment>',`
      // The fine-blade atlas is greyscale: tint it once, preserving strand detail.
      vec3 grassColor=mix(vec3(.20,.29,.13),vec3(.48,.60,.29),vGrassBladeHeight);
      vec3 strawColor=mix(vec3(.31,.27,.15),vec3(.68,.59,.36),vGrassBladeHeight);
      vec3 heathColor=mix(vec3(.22,.26,.17),vec3(.48,.49,.32),vGrassBladeHeight);
      grassColor=mix(grassColor,strawColor,vColor.r*.72);
      grassColor=mix(grassColor,heathColor,vColor.g*.58);
      grassColor=mix(grassColor,grassColor*vec3(.84,.98,.84),vColor.b*.40);
      diffuseColor.rgb*=grassColor*(1.-surfaceWetness*.16);
      float dormant=surfaceSnow*.82+surfaceAutumn*.28+surfaceSummer*.12;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.245,.19),min(.9,dormant));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.80,.79),surfaceSnow*smoothstep(.18,.78,vGrassBladeHeight)*.88);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      // Fine ground-cover cards need a broad wet lobe; glossy shared normals
      // reveal their crossed planes instead of the individual blade cutouts.
      roughnessFactor=mix(.90,.72,surfaceWetness*(1.-surfaceSnow))*(1.-vGrassBladeHeight*.04);
    `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=mix(.48,1.,smoothstep(.02,.70,vGrassBladeHeight));
    `);
    shader.vertexShader=shader.vertexShader.replace('smoothstep(0.0, 1.0, uv.y)','smoothstep(0.0, 1.0, position.y)')
      .replace('grassPatchZ += instanceMatrix[3].y;','grassPatchZ += instanceMatrix[3].z;')
      .replace('* 0.012 + grassTime','* 0.075 + grassTime')
      .replace('sin(grassPhase) * 0.7 + sin(grassPhase * 0.43 + 1.7) * 0.3','.40 + sin(grassPhase) * .42 + sin(grassPhase * .43 + 1.7) * .18')
      .replace('transformed += vec3(grassWindDirection.x, 0.0, grassWindDirection.y) * grassBend;',`
        vec3 worldGrassWind=vec3(grassWindDirection.x,0.,grassWindDirection.y);
        vec3 localGrassWind=vec3(dot(normalize(instanceMatrix[0].xyz),worldGrassWind),0.,dot(normalize(instanceMatrix[2].xyz),worldGrassWind));
        float windScale=length(instanceMatrix[1].xyz)/max(.1,length(instanceMatrix[0].xyz));
        transformed+=localGrassWind*grassBend*windScale;
      `).replace('#include <project_vertex>',`
        vGrassBladeHeight=clamp(position.y,0.,1.);
        vec3 grassRoot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        float grassDistance=distance(grassRoot.xz,grassViewer.xz);
        #ifdef USE_MAP
          float bladeVariant=floor(fract(sin(dot(vec2(grassPatchX,grassPatchZ),vec2(12.9898,78.233)))*43758.5453)*4.);
          vMapUv.x=(vMapUv.x+bladeVariant)*.25;
        #endif
        // Keep the footprint: width shrinking exposed concentric rings of soil.
        transformed.y*=1.-smoothstep(${GRASS_FADE[0].toFixed(1)},${GRASS_FADE[1].toFixed(1)},grassDistance);
        transformed.y*=1.-surfaceSnow*.58;
        #include <project_vertex>
        if(grassDistance>${GRASS_FADE[1].toFixed(1)})gl_Position=vec4(2.,2.,2.,1.);
      `);
  };
  material.customProgramCacheKey=()=> 'everwild-connected-grass-v4';
}
