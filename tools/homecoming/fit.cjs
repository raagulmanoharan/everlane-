/* Standalone motion contact sheet using the actual assets. No game lighting. */
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const motion=process.argv.includes('--motion');
const {chromium}=require('playwright');
(async()=>{
 const {createServer}=await import('vite');
 const dir='artifacts/homecoming';fs.mkdirSync(dir,{recursive:true});
 const server=await createServer({cacheDir:dir+'/cache',server:{port:5717,host:'127.0.0.1',hmr:false,watch:null}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const p=await browser.newPage({viewport:{width:640,height:520}});
  p.on('pageerror',e=>console.error(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,240));});
  await p.route('**/fit-screen',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style>'}));
  await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/fit-screen');
  await p.evaluate(async(motion)=>{
    const T=await import('/node_modules/three/build/three.module.js');
    const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const {MeshoptDecoder}=await import('/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js');
    const {createPerformance}=await import('/src/passenger-performance.js');
    const {frontDoor}=await import('/src/homecoming-door.js');
    const {QUESTION_SECONDS}=await import('/src/homecoming-script.js');
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(640,520);document.body.append(renderer.domElement);
    const camera=new T.PerspectiveCamera(41,640/520,.014,50);
    const scene=new T.Scene();scene.background=new T.Color(0x485356);
    const gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const man=(await gltf.loadAsync('/assets/homecoming/west-reach.glb')).scene;
    man.traverse(o=>{
      if(!o.isMesh)return;
      if(o.material.name==='Grey hair'){
        Object.assign(o.material,{transparent:true,depthWrite:false,alphaTest:.012,opacity:.46});
        o.material.color.setRGB(.88,1.01,1.05);
      }
    });
    const car=(await gltf.loadAsync('/assets/uploaded-car.glb')).scene;
    const cabin=new T.Group();car.updateMatrixWorld();
    car.traverse(o=>{if(o.isMesh){const g=o.geometry.clone();
      for(const key of ['position','normal']){
        const attr=g.attributes[key];if(!attr)continue;
        const arr=[];for(let n=0;n<attr.count;n++)arr.push(attr.getX(n),attr.getY(n),attr.getZ(n));g.setAttribute(key,new T.Float32BufferAttribute(arr,3));
      }
      g.applyMatrix4(o.matrixWorld);
      const m=new T.Mesh(g,o.material);m.name=o.name;cabin.add(m);
      if(o.name==='Weather_Glass'){m.material.transparent=true;m.material.opacity=.1;}
    }});
    const door=frontDoor(cabin);
    const perf=createPerformance(man);
    scene.add(new T.HemisphereLight(0xfffffa,0xc3b8ae,1.9));const sun=new T.DirectionalLight(0xffeedb,2.15);sun.position.set(-3,4,-4);scene.add(sun,cabin,man);
    const vec=(...a)=>new T.Vector3(...a);
    const origin={point:vec(-2.75,.038,.16),heading:-2.63};
    const walk=perf.plan(origin.point,origin.heading);
    if(motion){
      const {createDriver}=await import('/src/driver.js');
      const {steering}=await (await fetch('/assets/uploaded-car-surfaces.json')).json();
      const driver=await createDriver({cabin,camera,steering});
      const floor=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshStandardMaterial({color:0x465051}));
      floor.rotation.x=-Math.PI/2;floor.position.y=.038;floor.receiveShadow=true;scene.add(floor);
      scene.fog=new T.FogExp2(0x798688,.062);scene.background=new T.Color(0x798688);
      renderer.shadowMap.enabled=true;
      scene.traverse(m=>{if(m.isMesh&&m!==floor&&m.name!=='Weather_Glass'){m.castShadow=true;m.receiveShadow=true;}});
      sun.castShadow=true;sun.position.set(-4,6,2);sun.color.setHex(0xe9f2fb);
      sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.005;sun.shadow.bias=-.0001;
      renderer.setSize(896,504);camera.aspect=16/9;
      const decode=new OfflineAudioContext(1,1,24000);
      const waves=await Promise.all(['dunwich','years'].map(async name=>{
        const response=await fetch('/assets/homecoming/'+name+'.mp3');
        return (await decode.decodeAudioData(await response.arrayBuffer())).getChannelData(0);
      }));
      window.frame=frame=>{
        const time=frame/24,step=time-2,enter=step-walk-QUESTION_SECONDS,seat=enter-5.95;
        const [phase,t]=step<0?['waiting',time]:enter<0?['approach',step]:seat<0?['entry',enter]:['riding',seat];
        const offset=seat<0?step-walk:seat-.91,samples=waves[seat<0?0:1];
        let level=0;
        for(let i=0;i<360;i+=6)level+=(samples[Math.floor(offset*24000)+i]||0)**2;
        const voice=Math.min(.93,Math.sqrt(level/60)*6.4);
        const a=perf.update(1/24,phase,t,{origin,wave:phase==='waiting'?T.MathUtils.smoothstep(time,.12,1.23):0,voice});
        door.set(a);
        camera.fov=34;
        if(step<0){camera.position.set(-1.73,1.32,3.37);camera.lookAt(-2.68,.89,.1);}
        else if(step<walk-.31){camera.position.set(-4.12,1.26,3.44);camera.lookAt(-1.62,.86,.22);}
        else if(enter<0){camera.position.set(.322,1.167,-.019);camera.fov=32;camera.lookAt(-1.113,1.285,.335);}
        else if(enter<1.21){camera.position.set(-2.244,1.321,-1.514);camera.fov=39;camera.lookAt(-1.217,.977,.451);}
        else if(enter<3.68){camera.position.set(-3.26,1.352,2.68);camera.fov=32;camera.lookAt(-1.09,.82,.018);}
        else if(seat<.38){camera.position.set(.287,1.215,-.16);camera.fov=65;camera.lookAt(-.463,1.001,-.12);}
        else if(seat>4.4){camera.position.set(.256,1.207,-.145);camera.fov=67;camera.lookAt(-.422,.971,-.132);}
        else{camera.position.set(.104,1.184,-.555);camera.fov=69;camera.lookAt(-.415,1.025,-.127);}
        driver.setViewMode(enter<3.68&&(step<walk-.31||enter>=0)?'third-person':'cockpit');
        driver.update(0,1/24);
        camera.updateProjectionMatrix();renderer.render(scene,camera);
        return renderer.domElement.toDataURL('image/jpeg',.955).split(',')[1];
      };
    }
    window.render=(phase,t,view)=>{
      cabin.visible=view!=='wait'&&view!=='solo';camera.fov=41;
      const dt=.1;
      const args={origin:{point:vec(0,0,0),heading:0},wave:t>1?1:0};
      let a;for(let i=0;i<15;i++)a=perf.update(dt,phase,t,args);door.set(a);
      camera.position.set(-3.06,1.55,2.38);camera.lookAt(-.97,.85,0);
      if(view==='wait'){camera.position.set(-.28,1.28,-2.9);camera.lookAt(0,.877,0);}
      if(view==='solo'){camera.position.set(.95,1.26,-1.87);camera.lookAt(-.405,.96,-.1);}
      if(view==='eye'){camera.position.set(.4,1.23,.035);camera.fov=65;camera.lookAt(-.42,1.015,-.112);}
      if(view==='chase'){camera.position.set(-1.9,2.36,5.44);camera.lookAt(-.58,.76,0);}
      camera.updateProjectionMatrix();renderer.render(scene,camera);
      return renderer.domElement.toDataURL('image/jpeg',.95);
    };
  },motion);
  if(motion){
    const {QUESTION_SECONDS}=await import('../../src/homecoming-script.js');
    const entry=Math.round(1000*(5.41+QUESTION_SECONDS));
    const child=spawn('ffmpeg',['-loglevel','error','-y','-r','24','-f','image2pipe','-i','pipe:0',
      '-i','public/assets/homecoming/dunwich.mp3','-i','public/assets/homecoming/years.mp3',
      '-i','public/assets/car-audio/gear-heavy-1.ogg','-i','public/assets/impacts/metal-light-0.ogg',
      '-i','public/assets/impacts/wood-heavy-2.ogg','-filter_complex',
      `[1]lowpass=f=2750,adelay=5410[a];[2]adelay=${entry+6860}[b];[3]volume=.24,adelay=${entry+440}[c];[4]volume=.105,lowpass=f=1850,adelay=${entry+5270}[d];[5]lowpass=f=630,volume=.39,adelay=${entry+5295}[e];[a][b][c][d][e]amix=inputs=5:normalize=0,apad[track]`,
      '-map','0:v','-map','[track]','-c:v','libx264','-threads','2','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','-shortest',dir+'/motion.mp4'],{stdio:['pipe','ignore','inherit']});
    const done=once(child,'exit');
    for(let i=0;i<24*24;i++){
      const frame=Buffer.from(await p.evaluate(i=>window.frame(i),i),'base64');
      if(!child.stdin.write(frame))await once(child.stdin,'drain');
      if(i%48===0)console.log(i);
    }
    child.stdin.end();
    if((await done)[0])throw Error('Encode failed');
    return;
  }
  for(const [name,phase,t,view] of [['stand','waiting',0,'wait'],['hail','waiting',2,'wait'],...([0,.55,1.25,2,2.6,3,3.55,4.2,4.95].map((t,i)=>['board'+i,'entry',t,'outside'])),['chair','riding',8,'solo'],['hands','riding',2,'solo'],['rub','riding',2,'eye'],['profile','riding',7,'eye'],['chase','entry',1.68,'chase']]){
    const data=await p.evaluate(args=>window.render(...args),[phase,t,view]);
    fs.writeFileSync(dir+'/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'));
  }
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
