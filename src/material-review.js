import * as THREE from 'three';

// QA-only comparison, invoked after world readiness and never during driving.
// Actual admitted material instances and maps are copied; their compile hooks
// are preserved. No replacement material is presented as production evidence.
export function renderMaterialReview({renderer,sourceScene,world,cockpit}){
 const body=cockpit.cabin.getObjectByName('Vehicle_Body'),glass=cockpit.cabin.getObjectByName('Weather_Glass');
 const bark=[...world.vegetation.materials.entries()].find(([key])=>key.includes(':false:true:false'))?.[1];
 const samples=[['Asphalt',world.roadMaterial],['Mud',world.journeyDirt],['Stone',world.wallMaterial],['Concrete',world.concreteMaterial],['Bark',bark],['Car paint',body?.material,body?.geometry],['Glass',glass?.material,glass?.geometry]];
 if(samples.some(([,m])=>!m))throw Error('Material review needs resident bark, authored dirt and loaded car materials.');
 const size=renderer.getSize(new THREE.Vector2()),viewport=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),test=renderer.getScissorTest();
 const state={autoClear:renderer.autoClear,color:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),target:renderer.getRenderTarget()};
 const stage=new THREE.Scene();stage.background=new THREE.Color(.035,.04,.046);stage.environment=sourceScene.environment;stage.environmentIntensity=sourceScene.environmentIntensity;stage.environmentRotation.copy(sourceScene.environmentRotation);
 stage.add(new THREE.HemisphereLight(0xdde3eb,0x3f4542,.65));const light=new THREE.DirectionalLight(0xe0e6ed,1.8);light.position.set(-3,6,4);stage.add(light);
 const camera=new THREE.PerspectiveCamera(42,(size.x/4)/(size.y/2),.05,50);camera.position.set(4,4.8,6.2);camera.lookAt(0,.6,0);camera.updateMatrixWorld(true);
 const metadata={kind:'Actual production material comparison in a shared diagnostic stage; not gameplay',exposure:renderer.toneMappingExposure,toneMapping:renderer.toneMapping,postprocessing:false,wetness:.88,snow:0,environmentIntensity:stage.environmentIntensity,directionalIntensity:1.8,hemisphereIntensity:.65,samples:[]};
 const resources=[];
 renderer.setRenderTarget(null);renderer.autoClear=true;renderer.setScissorTest(false);renderer.setClearColor(stage.background,1);renderer.clear();renderer.setScissorTest(true);
 const oldLabels=document.getElementById('material-review-labels');oldLabels?.remove();const labels=document.createElement('div');labels.id='material-review-labels';labels.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:99999;visibility:visible!important';document.body.appendChild(labels);
 try{
  for(let i=0;i<samples.length;i++){
   const [name,source,actualGeometry]=samples[i],material=source.clone(),compile=source.onBeforeCompile;
   material.onBeforeCompile=shader=>{
    compile.call(source,shader);
    // Freeze shared weather without mutating the live world's uniform objects.
    for(const key of ['surfaceWetness','pavementWet','vegWetness','carWetness','glassWetness','trackWetness','reliefWetness'])if(shader.uniforms[key])shader.uniforms[key]={value:.88};
    for(const key of ['surfaceSnow','settledSnow','vegSnow','surfaceAutumn','vegAutumn','vegWind','surfaceRain','glassRain','glassRefraction'])if(shader.uniforms[key])shader.uniforms[key]={value:0};
    if(shader.uniforms.vegAnchor)shader.uniforms.vegAnchor={value:new THREE.Vector3()};
    if(shader.uniforms.vegVehicle)shader.uniforms.vegVehicle={value:new THREE.Vector3(1000,0,1000)};
   };
   material.customProgramCacheKey=()=>source.customProgramCacheKey()+':shared-light-material-review';material.fog=false;
   const geometry=actualGeometry?actualGeometry.clone():name==='Bark'?new THREE.CylinderGeometry(.65,.72,2.3,32,8):new THREE.BoxGeometry(3,.22,3,16,1,16);
   if(actualGeometry){geometry.computeBoundingBox();const center=geometry.boundingBox.getCenter(new THREE.Vector3());geometry.translate(-center.x,-geometry.boundingBox.min.y,-center.z);}
   else if(name==='Bark')geometry.translate(0,1.15,0);
   else geometry.translate(0,.11,0);
   const count=geometry.attributes.position.count,road=new Float32Array(count*2),track=new Float32Array(count*2);
   for(let n=0;n<count;n++){road[n*2]=geometry.attributes.position.getX(n);road[n*2+1]=4;track[n*2]=geometry.attributes.position.getX(n);track[n*2+1]=4;}
   geometry.setAttribute('surfaceRoad',new THREE.BufferAttribute(road,2));geometry.setAttribute('trackDistance',new THREE.BufferAttribute(track,2));
   // Material.clone() does not copy the custom attribute defaults that the
   // live paving material uses. Bind zero explicitly for a neutral sample.
   geometry.setAttribute('pavingSpan',new THREE.BufferAttribute(new Float32Array(count*2),2));
   const mesh=new THREE.Mesh(geometry,material);stage.add(mesh);resources.push(geometry,material);
   const x=(i%4)*size.x/4,y=size.y-(Math.floor(i/4)+1)*size.y/2;
   renderer.setViewport(x,y,size.x/4,size.y/2);renderer.setScissor(x,y,size.x/4,size.y/2);renderer.render(stage,camera);
   const label=document.createElement('div');label.textContent=name;label.style.cssText=`position:absolute;left:${i%4*25+1}%;top:${Math.floor(i/4)*50+1}%;font:16px system-ui;color:#e3e8ed;background:#101820bb;padding:5px 9px`;labels.appendChild(label);
   metadata.samples.push({name,materialType:source.type,sourceName:source.name,programKey:source.customProgramCacheKey(),roughness:source.roughness,metalness:source.metalness,normalScale:source.normalScale?.toArray(),maps:Object.fromEntries(['map','normalMap','bumpMap','roughnessMap','metalnessMap'].map(key=>[key,source[key]?{id:source[key].uuid,width:source[key].image?.width,height:source[key].image?.height,repeat:source[key].repeat.toArray(),colorSpace:source[key].colorSpace}:null])),geometry:actualGeometry?'Original admitted vehicle geometry':'3 metre physical sample / 2.3 metre bark cylinder'});
   stage.remove(mesh);
  }
 }finally{
  renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(test);renderer.setClearColor(state.color,state.alpha);renderer.autoClear=state.autoClear;renderer.setRenderTarget(state.target);resources.forEach(r=>r.dispose());
 }
 return metadata;
}
