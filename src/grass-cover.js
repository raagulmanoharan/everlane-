import * as THREE from 'three';
import {ecologyAt,ecologyUniform,meadowPatchAt} from './ground-ecology.js';
import {buildingVegetationExcludes} from './overgrowth.js';
import {applyGrassWind} from './grass-wind.js';
import {GROUND_DETAIL,groundDetailVariant} from './groundcover-profile.js';
import {buildBadlandsEcology} from './badlands-ecology.js';
import {countyPavementGrowthClearance,fitGrassClumpToPavement} from './pavement-growth-clearance.js';

// One shared tuft/material and one capacity class, recycled with terrain chunks.
export const GRASS_GRID=80;
export const GRASS_CAPACITY=GRASS_GRID*GRASS_GRID;
export const GRASS_FADE=[78,132];
export const GRASS_CULL=GRASS_FADE[1]+Math.SQRT2*32+2;
// The base is a low mat under nearby mesh blades, then gradually supplies
// distant height as those blades fade. Never shrink its ground footprint.
export const GRASS_STANDIN_HANDOFF_GLSL=`
float grassStandinHandoff(float distanceToViewer){
 return mix(.75,1.,smoothstep(${GROUND_DETAIL.full.toFixed(1)},${GROUND_DETAIL.end.toFixed(1)},distanceToViewer));
}`;
const up=new THREE.Vector3(0,1,0),aridTint=new THREE.Color(.36,.33,.24);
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
  const aridity=geometry.attributes.aridity;if(aridity){const a=aridity.getX(i),b=aridity.getX(i+1),c=aridity.getX(i+n+1),d=aridity.getX(i+n+2);out.aridity=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}else out.aridity=0;
  out.normal.set(-dx/step,1,-dz/step).normalize();return out;
}

export function* buildGrassCover(world,geometry,cx,cz){
  const size=world.size,ox=cx*size,oz=cz*size,seed=world.seed,step=size/GRASS_GRID;
  // Keep detail bounded around the playable road landscape; distant vegetation
  // remains a ground material, not millions of offscreen grass instances.
  if(!world.county&&Math.abs(world.boundary().offset(ox,oz))>192+size&&!world.authored?.().detailAllowed(ox,oz,32))return null;
  const grass=world.acquireGrass(GRASS_CAPACITY),q=new THREE.Quaternion(),turn=new THREE.Quaternion(),point=new THREE.Vector3(),scale=new THREE.Vector3(),tint=new THREE.Color();
  const pavement=countyPavementGrowthClearance(world,ox,oz);
  grass.userData.detailVariants ||= new Uint8Array(GRASS_CAPACITY);
  grass.userData.badlandsEcology=yield* buildBadlandsEcology(world,geometry,ox,oz);
  const surface={y:0,normal:new THREE.Vector3()},ecology=[0,0,0],ecologySeed=ecologyUniform(world).value;let used=0;
  const cemeteries=(world.authored?.().near?.(oz,size)||[]).filter(p=>p.id==='sad_hill');
  if(cemeteries[0])world.grassCemetery?.value.set(cemeteries[0].x,cemeteries[0].z,156);
  for(let i=0;i<GRASS_CAPACITY;i++){
    if(i%8===0)yield;
    // Jittered cells preserve organic placement without random large empty holes.
    const ix=i%GRASS_GRID,iz=Math.floor(i/GRASS_GRID),sx=cx*GRASS_GRID+ix,sz=cz*GRASS_GRID+iz;
    const x=(ix+.12+hash(sx,sz,seed+411)*.76)*step-size/2,z=(iz+.12+hash(sx,sz,seed+427)*.76)*step-size/2;
    const wx=ox+x,wz=oz+z,d=Math.abs(wx-world.roadCenter(wz));
    const shoulderDistance=world.county?world.roadClearance(wx,wz):d-world.roadHalfWidth(wz);
    if(shoulderDistance<.25||(!world.county&&d>192&&!world.authored?.().detailAllowed(wx,wz)))continue;
    terrainGrassSample(geometry,size,x,z,surface);
    if(surface.normal.y<.68)continue;
    const field=world.ruralFieldAt(wz),woodland=world.forestAt(wx,wz,field),patch=meadowPatchAt(wx,wz,ecologySeed),random=hash(sx,sz,seed+617);
    const arid=surface.aridity||0;
    // Wet badlands retain low hardy cover; their aridity shapes height/species,
    // not huge empty patches among a few isolated identical grass cards.
    const density=(.995+patch*.005)*THREE.MathUtils.smoothstep(surface.normal.y,.68,.86)*(1-arid*.30);
    if(random>density*THREE.MathUtils.smoothstep(shoulderDistance,.22,.95))continue;
    if((world.groundcoverExcludes?.(wx,wz,.15)??world.discoveryExcludes(wx,wz))||world.neighborhoodLaneAt(wx,wz)>0||world.waterAt(wx,wz)||world.liminalExcludes(wx,wz)||world.branchExcludes(wx,wz,1)||buildingVegetationExcludes(world,wx,wz))continue;
    const site=world.siteAt(wz);if(d<11.5&&site.active&&Math.abs(wz-site.z)<15)continue;
    const variation=hash(sx,sz,seed+433),accent=hash(sx,sz,seed+434),tall=field?.tall??(field?.type==='wild_field'?field.weight:0);
    const shoulderScale=THREE.MathUtils.lerp(.42,1,THREE.MathUtils.smoothstep(shoulderDistance,.25,1.7));
    const width=(2.18+variation*.58)*shoulderScale;
    // Matted low growth beneath irregular tall colonies; no mown field interior.
    const basal=(.43+patch*patch*.34+variation*.15)*(1-woodland*.25)*(1-arid*.35);
    const height=accent<.62-patch*.33?basal:basal+(.22+patch*.65+tall*.38)*(1-woodland*.30)*(1-arid*.35);
    q.setFromUnitVectors(up,surface.normal);q.multiply(turn.setFromAxisAngle(up,hash(sx,sz,seed+435)*Math.PI*2));
    const cemetery=cemeteries.some(p=>Math.hypot(wx-p.x,wz-p.z)<156);
    // Grave fields need connected low growth. The old compounded footprint
    // shrink left repeated isolated leaf prints even with a dense root lattice.
    const turfWidth=cemetery?.82+patch*.22:1,turfHeight=cemetery?.66+patch*patch*.70+(accent>.9?.26:0):1;
    scale.set(width*turfWidth,height*shoulderScale*turfHeight,width*(.88+accent*.23)*turfWidth);
    // Roots remain dense on soil. Only the broad clump contracts at a paved
    // edge; formerly its 2m cards projected from a root merely .15m away.
    if(pavement?.records)fitGrassClumpToPavement(scale,surface.normal,pavement.at(wx,wz),.82,accent);
    world.matrix.compose(point.set(x,surface.y-.035,z),q,scale);
    grass.setMatrixAt(used,world.matrix);grass.userData.detailVariants[used]=groundDetailVariant(wx,wz);ecologyAt(wx,wz,ecologySeed,ecology);tint.setRGB(...ecology);if(arid)tint.lerp(aridTint,arid*.75);grass.setColorAt(used++,tint);
  }
  grass.count=used;
  if(!used){world.recycleGrass(grass);return null;}
  grass.instanceMatrix.needsUpdate=true;grass.instanceColor.needsUpdate=true;grass.computeBoundingSphere();return grass;
}

export function configureGrassCover(world,{material=world.grass.material,detail=false,detailVariant=0}={}){
  world.grassViewer ||= {value:new THREE.Vector3()};const compile=material.onBeforeCompile;
  world.grassCemetery ||= {value:new THREE.Vector3()};
  if(!detail)material.defaultAttributeValues={...material.defaultAttributeValues,grassRibbonOffset:[0,0],grassRibbonId:[0]};
  material.name ||= detail?'Ground cover detail '+detailVariant:'Ground cover stand-in';
  // This shader owns colour, leaf relief and roughness. The generic patina
  // chunk declares its variables in color_fragment, which we replace below;
  // applying only its later roughness/normal chunks would fail compilation.
  material.defines={...material.defines,SURFACE_FOG_PLANT:1,MATERIAL_RELIEF:1};
  material.onBeforeCompile=shader=>{
    compile(shader);
    applyGrassWind(shader,material.userData.grassUniforms,{snowNormal:detail});
    if(!detail){
      shader.uniforms.grassCemetery=world.grassCemetery;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 grassCemetery;attribute vec2 grassRibbonOffset;attribute float grassRibbonId;');
      shader.vertexShader=shader.vertexShader.replace('grassWindDeform(grassRoot,mat3(grassTransform),position,objectNormal,',`
        // Apply the authored grass aspect before wind so roots and travelling
        // bend remain coherent. The outer 28 m blend has zero endpoint slope.
        float cemeteryAspect=grassCemetery.z>0.?1.-smoothstep(grassCemetery.z-28.,grassCemetery.z,distance(grassRoot.xz,grassCemetery.xy)):0.;
        // Break up identical six-frond stamps independently inside each root.
        // Arithmetic hash adds no texture reads or trigonometric evaluations.
        vec3 ribbonHash=fract(vec3(grassRoot.xz,grassRibbonId+1.)*.1031);
        ribbonHash+=dot(ribbonHash,ribbonHash.yzx+33.33);
        vec2 ribbonVariation=fract((ribbonHash.xx+ribbonHash.yz)*ribbonHash.zy);
        vec3 grassProfilePosition=position;
        grassProfilePosition.xz-=grassRibbonOffset*(.42*cemeteryAspect+.18*(ribbonVariation.x-.5));
        grassProfilePosition.y*=(1.+.18*cemeteryAspect)*mix(.80,1.20,ribbonVariation.y);
        grassWindDeform(grassRoot,mat3(grassTransform),grassProfilePosition,objectNormal,`);
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',THREE.ShaderChunk.begin_vertex.replace('vec3( position )','vec3( grassProfilePosition )'));
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','/* rounded grass normals remain upward */'));
    shader.uniforms.grassViewer=world.grassViewer;Object.assign(shader.uniforms,world.surfaceUniforms);
    // A per-material value keeps all three near forms on one shader program.
    shader.uniforms.grassSnowCompression={value:detail?(detailVariant===1?.20:detailVariant===2?.40:.30):.30};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 grassViewer;uniform float surfaceSnow,grassSnowCompression;varying float vGrassBladeHeight,vGrassUp;varying vec2 vGrassBladeUv;'+(detail?'':GRASS_STANDIN_HANDOFF_GLSL));
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float surfaceSnow,surfaceAutumn,surfaceSummer,surfaceWetness;varying float vGrassBladeHeight,vGrassUp;varying vec2 vGrassBladeUv;').replace('#include <color_fragment>',`
      // The fine-blade atlas is greyscale: tint it once, preserving strand detail.
      vec3 grassColor=mix(vec3(.20,.29,.13),vec3(.48,.60,.29),vGrassBladeHeight);
      vec3 strawColor=mix(vec3(.31,.27,.15),vec3(.68,.59,.36),vGrassBladeHeight);
      vec3 heathColor=mix(vec3(.22,.26,.17),vec3(.48,.49,.32),vGrassBladeHeight);
      grassColor=mix(grassColor,strawColor,vColor.r*.72);
      grassColor=mix(grassColor,heathColor,vColor.g*.58);
      grassColor=mix(grassColor,grassColor*vec3(.84,.98,.84),vColor.b*.40);
      diffuseColor.rgb*=grassColor*${detail?'.48':'1.'}*(1.-surfaceWetness*.23*(1.-surfaceSnow));
      ${detail?`float rib=pow(max(0.,1.-abs(vGrassBladeUv.x*2.-1.)),5.);
      float vein=.89+.11*sin(vGrassBladeUv.x*36.+vGrassBladeUv.y*2.);
      diffuseColor.rgb*=mix(.74,1.12,vGrassBladeUv.y)*vein*(.91+.09*rib);`:''}
      float dormant=surfaceSnow*.82+surfaceAutumn*.28+surfaceSummer*.12;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.245,.19),min(.9,dormant));
      // Snow rests on upper folds, leaving the dense basal mass dark. Whitening
      // every rounded card normal turned winter colonies into disconnected poles.
      float grassSnowCrest=smoothstep(${detail?'.62,.92,vGrassBladeUv.y':'.40,.88,vGrassBladeHeight'})*(.65+.35*sin(vGrassBladeUv.x*9.+vGrassBladeUv.y*5.)*sin(vGrassBladeUv.x*9.+vGrassBladeUv.y*5.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.80),surfaceSnow*grassSnowCrest*smoothstep(.12,.74,vGrassUp${detail?'*(gl_FrontFacing?1.:-1.)':''})*${detail?'.55':'.68'});
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      // Fine ground-cover cards need a broad wet lobe; glossy shared normals
      // reveal their crossed planes instead of the individual blade cutouts.
      roughnessFactor=mix(.90,.72,surfaceWetness*(1.-surfaceSnow))*(1.-vGrassBladeHeight*.04);
    `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=mix(.48,1.,smoothstep(.02,.70,vGrassBladeHeight));
    `);
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vGrassBladeHeight=clamp(position.y,0.,1.);
        vGrassBladeUv=uv;
        float grassDistance=distance(grassRoot.xz,grassViewer.xz);
        vec3 grassScale2=vec3(dot(grassTransform[0].xyz,grassTransform[0].xyz),dot(grassTransform[1].xyz,grassTransform[1].xyz),dot(grassTransform[2].xyz,grassTransform[2].xyz));
        vGrassUp=normalize(mat3(grassTransform)*(${detail?'grassBentSnowNormal':'grassBentNormal'}/max(grassScale2,vec3(.001)))).y;
        #ifdef USE_MAP
          float bladeVariant=${detail?'floor(fract(sin(dot(grassRoot.xz,vec2(12.9898,78.233)))*43758.5453)*4.)':'floor(ribbonVariation.x*4.)'};
          vMapUv.x=(vMapUv.x+bladeVariant)*.25;
        #endif
        // Keep the footprint: width shrinking exposed concentric rings of soil.
        ${detail?`transformed.y*=1.-smoothstep(${GROUND_DETAIL.full.toFixed(1)},${GROUND_DETAIL.end.toFixed(1)},grassDistance);`:`
        // Mats remain beneath true blades. Stand-in blades grow gradually as
        // the mesh blades lower into them; neither layer exposes a bare ring.
        transformed.y*=grassStandinHandoff(grassDistance);
        transformed.y*=1.-smoothstep(${GRASS_FADE[0].toFixed(1)},${GRASS_FADE[1].toFixed(1)},grassDistance);`}
        // Snow presses soft mats down; upright sedge stems hold more height.
        // Compressing every species like ground litter erased the near field.
        transformed.y*=1.-surfaceSnow*grassSnowCompression;
        #include <project_vertex>
        if(grassDistance>${(detail?GROUND_DETAIL.end:GRASS_FADE[1]).toFixed(1)})gl_Position=vec4(2.,2.,2.,1.);
      `);
  };
  material.customProgramCacheKey=()=> 'everwild-connected-grass-v14:'+detail;
}
