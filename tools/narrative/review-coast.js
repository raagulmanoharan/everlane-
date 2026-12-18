import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const v=(...a)=>new T.Vector3(...a),{sin,cos,PI}=Math;
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const vert=`
varying vec3 local,world;
varying vec2 sampleAt;
void main(){
 local=position;world=(modelMatrix*vec4(position,1.)).xyz;sampleAt=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const common=`
varying vec3 local,world; varying vec2 sampleAt;
uniform sampler2D sky,road,turf,grain;
uniform float seconds,sunYaw;
const vec3 mist=vec3(.379,.463,.529);
vec3 sunVec(){return normalize(vec3(sin(sunYaw),.121,-cos(sunYaw)));}
vec3 haze(vec3 color){return mix(color,mist,1.-exp(-length(world)*.0034));}
vec3 clouds(vec3 n){
  vec2 p=vec2(.5+atan(n.x,-n.z)*.15915-sunYaw*.15915+.134+seconds*.00013,asin(clamp(n.y,0.,1.))*.6366);
  vec3 tex=texture2D(sky,p).rgb;
  vec3 blue=mix(vec3(.129,.178,.24),vec3(.521,.587,.655),smoothstep(.17,.94,tex.g));
  float gap=distance(n,sunVec());
  blue=mix(blue,mist,.64*exp(-max(n.y,0.)*9.));
  vec3 glow=vec3(.985,.66,.439)*(.23*exp(-gap*7.)+.31*exp(-gap*30.)+.21*exp(-gap*114.));
  return blue+glow*(.38+tex.g*.68);
}
`;
function canvasMap(size,paint){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  paint(canvas.getContext('2d'),size);
  const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;return map;
}
function generator(seed=988){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);}
export function glass(){
  const rnd=generator(521);
  const wet=canvasMap(1024,(c,size)=>{
    for(let i=0;i<1140;i++){
      const x=rnd()*size,y=rnd()*size,r=.83+rnd()**4*4.92;
      c.save();c.translate(x,y);c.scale(r,r*(.8+rnd()*.72));c.rotate(.79*rnd()-.36);
      const g=c.createRadialGradient(0,.37,.05,0,0,1);
      g.addColorStop(0,'#f0faffc7');g.addColorStop(.36,'#cde7fa59');
      g.addColorStop(.65,'#0e22316c');g.addColorStop(.88,'#0813219f');g.addColorStop(1,'#0b223003');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(let i=0;i<37;i++){
      const x=rnd()*size,y=rnd()*size;
      c.strokeStyle='#d4e9f011';c.lineWidth=.6+rnd()*1.1;c.beginPath();c.moveTo(x,y);
      c.bezierCurveTo(x-3,y+16,x+7,y+24,x-7,y+55);c.stroke();
    }
  });
  const uniforms={wet:{value:wet},time:{value:0},wash:{value:1},blade:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:vert,fragmentShader:`
    varying vec3 local,world;uniform sampler2D wet;uniform float time,wash,blade;
    void main(){
      float front=1.-step(-.43,local.z);
      vec2 uv=vec2(front>.5?local.x:local.z,local.y)*1.4;
      uv.y+=.0022*sin(uv.x*14.+time*.8)+.0004*time;
      vec4 bead=texture2D(wet,uv);
      vec4 fine=texture2D(wet,uv*1.42+vec2(.72,.1+.001*time));
      bead=mix(bead,fine,fine.a*.48);
      float mask=1.;
      if(front>.5){
        vec2 p=vec2(local.x+.4348,(local.y-1.009)*1.66);
        for(int i=0;i<2;i++){
          float a=atan(p.y,p.x);
          if(a>=0.&&a<1.91&&length(p)<.614&&length(p)>.145)mask=min(mask,a<blade?.06:wash);
          p.x-=.6;
        }
      }
      float alpha=bead.a*(front>.5?.42:.52)*mask;
      gl_FragColor=vec4(mix(vec3(.49,.596,.69),bead.rgb,alpha/(alpha+.061)),alpha+.061);
    }`});
  return {material,tick(t){
    const at=[.65,12.4,24.8,32,40,49,59,69,77.5,85.2,94.16,103.2].filter(x=>x<=t).at(-1);
    const n=at===undefined?5:t-at;
    uniforms.time.value=t;uniforms.wash.value=.067+.91*ease(.46,8,n);
    return uniforms.blade.value=1.8*ease(0,.47,n)*(1-ease(.49,1.02,n));
  }};
}
export async function coast(scene){
  const coast=new T.Group();scene.add(coast);
  const rnd=generator(),loader=new T.TextureLoader();
  const [sky,road,turf,grain,rock,bush]=await Promise.all(['sky/belfast.webp','road-pbr/color.webp',
    'meadow-turf.jpg','road-pbr/surface.webp','rock-face.jpg','shrub-standins.png'].map(file=>loader.loadAsync('/assets/'+file)));
  for(const tex of [sky,road,turf,grain,rock])tex.wrapS=tex.wrapT=T.RepeatWrapping;
  rock.colorSpace=T.SRGBColorSpace;
  const uniforms={sky:{value:sky},road:{value:road},turf:{value:turf},grain:{value:grain},seconds:{value:0},sunYaw:{value:0}};
  const shader=source=>new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:vert,fragmentShader:common+source});
  function add(g,m,parent=coast){const o=new T.Mesh(g,m);parent.add(o);return o;}
  scene.fog=new T.FogExp2(0x607387,.0038);scene.background=scene.fog.color;
  const dome=add(new T.SphereGeometry(1900,36,20),shader(`void main(){
    gl_FragColor=vec4(clouds(normalize(world)),1.);
  }`),scene);
  dome.material.side=T.BackSide;dome.renderOrder=10;
  const sea=add(new T.PlaneGeometry(3000,2400).rotateX(-PI/2).translate(0,-4.2,-430),
    shader(`void main(){
      vec3 n=normalize(world);
      vec2 p=local.xz*vec2(.14,.028)+seconds*.011;
      float foam=texture2D(grain,p).r;
      float ripple=texture2D(grain,p*vec2(.312,.248)-.037*seconds).g;
      vec3 water=vec3(.147,.224,.273)+.16*foam+.16*ripple;
      water+=vec3(.615,.49,.402)*exp(-28.*abs(n.x-sunVec().x))*(.25+foam);
      gl_FragColor=vec4(haze(water),1.);
    }`));
  const x=s=>ease(9,118,s)*(18*sin(s*.014)+11*sin(.0213*s)+7*cos(.035*s)-12);
  const h=s=>ease(27,161,s)*(2.75*sin(.019*s)+1.24*sin(.049*s)+2.57);
  const wide=s=>2.3*(1-ease(6,26,Math.abs(s)));
  function ribbon(a,b,step,cross,material){
    const data=[],uv=[],idx=[];let cols=0;
    for(let s=a;s<=b;s+=step){
      const profile=cross(s);cols=profile.length;
      for(let j=0;j<cols;j++){
        const [dx,dy,u=dx]=profile[j],i=data.length/3;
        data.push(x(s)+dx,h(s)+dy,-s);uv.push(u,s);
        if(j&&s>a)idx.push(i-1-cols,i-1,i,i,i-cols,i-1-cols);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(data,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    return add(geo,material);
  }
  const asphalt=shader(`void main(){
    vec2 p=sampleAt;
    float d=length(world.xz);
    vec3 n=normalize(world);
    float v=texture2D(grain,p*.12).r;
    float a=texture2D(road,p*.241).r;
    float wet=1.-smoothstep(.405,.489,v);
    vec3 col=(.032+.24*a)*vec3(.766,.813,.85);
    float centre=step(abs(p.x-1.88),.068)*step(mod(p.y,9.),3.8);
    float shoulder=step(abs(abs(p.x-1.88)-3.78),.077);
    float track=abs(abs(p.x)-.77);
    float reflectivity=.063+.355*wet+.062*smoothstep(.15,.61,track);
    col=mix(col,vec3(.52,.577,.654),reflectivity);
    col+=vec3(.99,.764,.54)*exp(-31.*abs(n.x-sunVec().x))*smoothstep(2.,10.,d)*(.19+.54*wet);
    col+=vec3(.159,.131,.083)*exp(-.013*world.x*world.x-.002*world.z*world.z)*.65;
    col=mix(col,vec3(.81,.78,.665)*(.66+.83*a),.77*max(centre,shoulder));
    gl_FragColor=vec4(haze(col),1.);
  }`);
  ribbon(-146,1280,2,s=>[[-2.18-wide(s),.01],[6.12,.01]],asphalt);
  const soil=shader(`void main(){
    vec2 p=sampleAt;
    vec3 col=texture2D(turf,p*.156).rgb;
    float tint=texture2D(grain,p*.038).r;
    col=col*vec3(.365,.444,.514)*(.75+.52*tint);
    float shade=1.-.43*exp(-abs(p.x+5.23)*2.3);
    col*=shade;
    gl_FragColor=vec4(haze(col),1.);
  }`);
  ribbon(-146,1280,2,s=>[[-15,-5.1],[-8,-.43+.27*sin(s*.13)],[-5.8,.062],[-2.17-wide(s),.001]],soil);
  ribbon(-146,1280,2,s=>[[6.1,.002],[8.5,.15],[13,1.4+1.4*sin(s*.17)],
    [26,4.4+4*sin(s*.062)],[55,13+5*cos(s*.046)],[121,26+14*sin(s*.03)]],soil);
  for(let i=0;i<4;i++){
    const geo=new T.PlaneGeometry(1800,1600,61,30).rotateX(-PI/2),p=geo.attributes.position;
    const rx=[-470,37,-390,420][i],rz=[90,-1340,-760,-330][i];
    for(let j=0;j<p.count;j++){
      const u=p.getX(j),w=p.getZ(j),range=Math.hypot(u*.82,w*.67);
      p.setXYZ(j,u+rx,-8+Math.max(0,252-range)*(.22+.048*sin(.035*u)+.027*sin(w*.094)+.013*rnd()),w+rz);
    }
    geo.computeVertexNormals();
    add(geo,new T.MeshBasicMaterial({color:0x304150,side:T.DoubleSide}));
  }
  const rail=new T.MeshLambertMaterial({color:0x62635f,side:T.DoubleSide});
  for(const side of [-1,1]){
    const edge=s=>side<0?-3.41-wide(s):6.86;
    for(let off=-144;off<1176;off+=132){
      ribbon(off,off+132,2,s=>[[edge(s),.6],[edge(s)-side*.044,.654],[edge(s),.72],
        [edge(s)-side*.044,.774],[edge(s),.83],[edge(s)+side*.07,.83]],rail);
      const beams=[],markers=[];
      for(let s=off;s<off+132;s+=4){
        const u=x(s)+edge(s)+side*.064;
        beams.push(new T.BoxGeometry(.104,.9,.135).translate(u,h(s)+.381,-s));
        if(s%16===0)markers.push(new T.BoxGeometry(.067,.069,.037).translate(u-side*.083,h(s)+.759,-s));
      }
      add(mergeGeometries(beams),rail);
      add(mergeGeometries(markers),new T.MeshBasicMaterial({color:side<0?0xa24a29:0xc8b178}));
    }
  }
  // Low heather behind the rail, growing in patches. Two crossed planes
  // per shrub keep the clumps legible in both directions.
  bush.colorSpace=T.SRGBColorSpace;
  const heather=new T.MeshBasicMaterial({color:0x8296ac,map:bush,alphaTest:.53,side:T.DoubleSide});
  const crag=new T.MeshLambertMaterial({color:0x75797c,map:rock});
  for(let off=-112;off<1100;off+=84){
    const clumps=[],stones=[];
    for(let i=0;i<92;i++){
      const s=off+84*rnd(),left=rnd()<.54;
      const size=.365+(.75+.48*sin(.081*s))*(left?.83:2.4)*rnd();
      const row=Math.floor(rnd()*6),col=Math.floor(rnd()*3);
      const dx=left?-3.73-rnd()*3.1-wide(s)*.7:7.1+rnd()*4.2;
      const base=left?-.19:.064;
      for(const spin of [.32,1.91]){
        const g=new T.PlaneGeometry(1.52*size,size).rotateY(spin+.6*rnd());
        const uv=g.attributes.uv;
        for(let j=0;j<4;j++)uv.setXY(j,(col+.01+.98*uv.getX(j))/3,(row+.01+.98*uv.getY(j))/6);
        clumps.push(g.translate(x(s)+dx,h(s)+base+.391*size,-s));
      }
      if(i%6===0){
        const r=.616+rnd()*1.32;
        stones.push(new T.DodecahedronGeometry(1).scale(1.3*r,r,r).rotateY(rnd()*2)
          .translate(x(s)+(left?-8.6-rnd()*1.34:9+rnd()*5),h(s)+(left?-.84:0),-s));
      }
    }
    add(mergeGeometries(clumps),heather);
    add(mergeGeometries(stones),crag);
  }
  const shadow=canvasMap(128,(c,size)=>{
    const fill=c.createRadialGradient(64,64,1,64,64,64);
    fill.addColorStop(0,'#000000d8');fill.addColorStop(1,'#00000000');
    c.fillStyle=fill;c.fillRect(0,0,size,size);
  });
  const patch=add(new T.PlaneGeometry(1.04,.88).rotateX(-PI/2),new T.MeshBasicMaterial({
    map:shadow,transparent:true,depthWrite:false}),scene);
  return (t,s,speed,man)=>{
    const yaw=Math.atan((x(s+1)-x(s-1))*.5);
    coast.rotation.y=yaw;
    coast.position.set(-x(s),-h(s),s).applyAxisAngle(v(0,1,0),yaw);
    uniforms.sunYaw.value=-yaw-.016;uniforms.seconds.value=t;
    patch.position.set(man.position.x,.021,man.position.z);patch.visible=t<16.62;
    return speed*(.056*sin(t*.87)+.043*cos(t*.45)+(x(s+7)+x(s-7)-2*x(s))*.31);
  };
}

// The shallow, darkened silver has its own analytic distant-road reflection.
// Draw the two strips in mirror coordinates, including parallax when the
// driver's eye moves. No extra world passes in the software render.
export function fittings(cabin,metadata){
  const uniforms={offset:{value:0},travel:{value:0}};
  let left;
  for(const name of ['rearMirror','leftMirror','rightMirror','radio']){
    const def=metadata.surfaces[name];
    const radio=name==='radio',rear=name==='rearMirror';
    const geo=new T.PlaneGeometry(def.width*(radio?1:.935),def.height*.91);
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:vert,
      fragmentShader:`
      varying vec2 sampleAt;
      uniform float offset,travel;
      void main(){
        vec2 p=sampleAt;
        vec2 d=abs(p-.5);
        if(length(max((d-.5)*vec2(3.,1.)+.157,0.))>.157)discard;
        float z=.58-p.y;
        float x=p.x-.46+offset+(.61-p.y)*${rear?'.08':'-.43'};
        vec3 sky=vec3(.236,.278,.32)+.064*p.y;
        if(z>-.073+sin(x*16.)*.021)sky=vec3(.168,.205,.22);
        if(z>-.012)sky=vec3(.117,.142,.122);
        if(z>0.){
          float u=x/(z+.008)+.17*sin(travel*.009+z*4.);
          if(abs(u)<1.56)sky=vec3(.129,.146,.168);
          if(abs(abs(u)-1.49)<.047)sky+=.119;
          if(abs(u-.52)<.044&&fract(.37/z+travel*.119)<.462)sky+=.185;
        }
        vec3 trim=vec3(.073,.064,.053);
        float aperture=${rear?'smoothstep(-.32,-.17,x)*(1.-smoothstep(.39,.475,x))*smoothstep(.041,.21,p.y)':'smoothstep(.04,.105,p.x)'};
        gl_FragColor=vec4(mix(trim,sky,aperture*.787)+.018,1.);
      }`}));
    if(radio){
      const map=canvasMap(384,(c,n)=>{
        c.fillStyle='#131c1b';c.fillRect(0,0,n,n);
        for(let i=0;i<62;i++){
          c.fillStyle='#42524c';c.fillRect(i*6+5,284,2,i%5?41:63);
        }
        c.fillStyle='#8b9e85';c.font='Bold 34px sans-serif';
        c.scale(1,4.3);c.textAlign='center';c.fillText('104.7   FM',192,52);
      });
      map.colorSpace=T.SRGBColorSpace;mesh.material=new T.MeshBasicMaterial({map});
    }
    mesh.position.fromArray(def.center).addScaledVector(v(...def.normal),rear?.0026:.0034);
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v(...def.u),v(...def.v),v(...def.normal)));
    cabin.add(mesh);if(name==='leftMirror')left=mesh;
  }
  return {left,update(s,yaw){uniforms.offset.value=.084*yaw;uniforms.travel.value=s;}};
}
