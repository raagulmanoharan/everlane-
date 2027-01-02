import {arrivalPaths} from './site-arrivals.js';
import {localRelief,createMapTerrain} from './map-terrain.js';
import {createRoadInk,labelStops} from './map-road-ink.js';
import {COUNTY} from './county-config.js';
import {project,northing,centreNorth} from './map-projection.js';
import {traceRoute} from './county-route-planner.js';
import {createMemoryChart,createLocalMemory} from './map-memory.js';
export {destinations} from './map-destinations.js';

// The full-county relief always shares the same world-space ink. It is
// safe to reuse it across menu opens, selections and viewport resizes.
function roadLayer(paths,view){
  const strokes=Array.from({length:5},()=>new Path2D());
  for(const {r,points:p} of paths){
    const main=r.kind==='highway'||r.kind==='avenue';
    // Keep side streets and campus access roads on the county plate.
    // Use a lighter pen than the main roads even in a dense town.
    const local=r.site||r.junction||r.kind==='fork'||r.urban&&!main||r.kind==='avenue'&&!r.crosstown&&r.width<12;
    const dirt=r.surface&&r.surface!=='asphalt';
    const arterial=r.kind==='avenue'||r.kind==='arterial'||r.kind==='coast'||r.width>=9;
    const path=strokes[local?0:r.kind==='highway'?4:arterial?3:dirt?1:2];
    const first=r.join&&r.edge.id==='main';
    if(first)path.moveTo(r.join.x,-northing(view,r.join.x,r.join.z));
    for(let i=0;;i=Math.min(i+(r.kind==='approach'?1:4),r.count-1)){
      const k=(r.start+i)*8;
      const y=-northing(view,p[k],p[k+2]);
      if(!i&&!first)path.moveTo(p[k],y);else path.lineTo(p[k],y);
      if(i===r.count-1)break;
    }
    if(r.join&&!first)path.lineTo(r.join.x,-northing(view,r.join.x,r.join.z));
  }
  return strokes;
}


// Scale the inlaid marks with the road ink. Both live in projected
// ground space. Touch and mouse bounds are independent of their ink size.
function waypoint(c,x,y,weight,tilt){
  c.save();c.translate(x,y);c.scale(1,Math.max(.70,tilt));
  c.shadowColor='#eca75480';c.shadowBlur=weight*2;
  c.beginPath();c.arc(0,0,weight*2.08,0,2*Math.PI);
  c.fillStyle='#231e15';c.fill();
  c.strokeStyle='#ffcc7e';c.lineWidth=weight*.78;c.stroke();
  c.restore();
}

function bearingMark(c,x,y,angle,color='#f4ffff',size=1){
  c.save();c.translate(x,y);c.beginPath();
  if(angle==null){
    c.arc(0,0,4.5,0,Math.PI*2);
  }else{
    c.rotate(angle);c.scale(size,size);
    c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath();
  }
  c.lineJoin='round';c.lineWidth=2;c.strokeStyle='#10282d';
  c.fillStyle=color;c.fill();c.stroke();c.restore();
}

function clouds(c,mist,width,height){
  if(!mist.naturalWidth)return;
  c.save();
  for(const [x,y,w,alpha,angle] of [
    [.05,.08,.48,.77,-.32],[.41,-.04,.44,.69,-.33],[.85,-.09,.34,.51,.24],
    [1,.28,.39,.5,-.46],[.58,.38,.25,.41,-.48],[.32,.53,.29,.40,-.47],
    [.09,.72,.35,.51,.23],[.84,.60,.31,.46,-.43],[.06,.98,.58,.77,-.19],
    [.54,1.08,.70,.74,-.25],[.97,.98,.62,.77,-.47]
  ]){
    const size=w*width;
    c.save();c.globalAlpha*=alpha*.48;c.translate(x*width,y*height);c.rotate(angle);
    c.drawImage(mist,-size/2,-size*.235,size,size*.47);
    c.restore();
  }
  c.restore();
}

export function createMapChart(world,paths,redraw,knowledge,touch=false){
  paths=paths.concat(arrivalPaths(world));
  const b=COUNTY.bounds;
  const memory=knowledge&&createMemoryChart(world,paths,knowledge);
  const terrain=memory?null:createMapTerrain(world,redraw);
  const roadInk=!memory&&createRoadInk(world,paths);
  let surface,strokes,trunk,routePath,routeSource,revision,previewX,previewZ,regional;
  function pathFor(route,view,position){
    if(surface!==view.local||regional!==view.regional||routeSource!==route||revision!==knowledge?.revision||
      memory&&(previewX!==position.x||previewZ!==position.z)){
      surface=view.local;regional=view.regional;routeSource=route;
      revision=knowledge?.revision;
      previewX=position.x;previewZ=position.z;
      routePath=new Path2D();
      traceRoute({
        moveTo(x,y){routePath.moveTo(x,-northing(view,x,-y));},
        lineTo(x,y){routePath.lineTo(x,-northing(view,x,-y));}
      },route,memory?position:undefined);
    }
    return routePath;
  }
  function image(name){
    const img=new Image();img.onload=img.onerror=redraw;
    img.src='/assets/relief/'+name+'.webp';
    return img;
  }
  const relief=image('county'),mist=image('mist'),models=memory?null:image('landmarks');
  function paint(canvas,view,{position,heading,route,proposal,places,hover,focus}){
    // A path from a different drive must never take the unrestricted
    // traceRoute branch when it reaches a narrative canvas.
    if(memory&&route?.knowledge!==knowledge)route=null;
    if(memory)places=knowledge.chartPlaces?.(places)??places.filter(p=>knowledge.level(p.id)>=2);
    memory?.layout(view,position,places);
    const {width,height,scale,x,angle,tilt}=view;
    // Resolve the road ink at native phone density, independently of the
    // 3D renderer. A large touch display still gets at most 2.7 MP.
    const limit=touch?Math.min(3,Math.sqrt(2_700_000/(width*height))):2;
    const ratio=Math.min(devicePixelRatio||1,limit,3200/Math.max(width,height));
    const pw=Math.floor(width*ratio),ph=Math.floor(height*ratio);
    if(canvas.width!==pw)canvas.width=pw;
    if(canvas.height!==ph)canvas.height=ph;
    const c=canvas.getContext('2d');
    c.setTransform(pw/width,0,0,ph/height,0,0);
    c.fillStyle='#14252a';c.fillRect(0,0,width,height);
    function transform(){
      c.translate(width/2,height/2);c.scale(scale,scale*tilt);c.rotate(angle);c.translate(-x,centreNorth(view));
      c.lineCap='round';c.lineJoin='round';
    }
    // The oblique projection compresses east-west strokes below a pixel.
    const lineScale=scale*(touch?Math.max(.72,Math.sqrt(tilt)):1);
    function stroke(path,color,pixels){
      c.lineWidth=pixels/lineScale;c.strokeStyle=color;c.stroke(path);
    }
    c.save();transform();
    // At local scale a single texel of the county plate can span an
    // entire corner. Draw the surveyed terrain in relief instead.
    const detail=!memory&&localRelief(view);
    if(!detail&&relief.naturalWidth){
      if(knowledge?.storyMap)c.globalAlpha=Math.max(.38,Math.min(1,.07/scale));
      c.drawImage(relief,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
    }
    let buildings;
    if(detail){
      c.restore();c.save();
      buildings=terrain(c,view,models);
      c.restore();c.save();transform();
    }
    if(memory){
      c.restore();
      memory.draw(c,view,transform,route,lineScale);
      c.save();transform();
    }else if(detail){
      roadInk(c,view);
    }else{
      if(!strokes){
        strokes=roadLayer(paths,view);
        trunk=new Path2D();
        for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=24){
          const tx=world.roadCenter(z);
          trunk[z===COUNTY.trunk.minZ?'moveTo':'lineTo'](tx,-northing(view,tx,z));
        }
      }
      const widths=[.82,.86,1.04,1.42,1.65];
      const colors=['#9d9a8740','#b5aa8c60','#ded3bc73','#e1d8bf9c','#e9ddc2b1'];
      c.save();
      c.globalAlpha=route?.49:.68;
      for(const [i,path] of strokes.entries()){
        if(i===1)c.setLineDash([4/scale,4/scale]);
        stroke(path,colors[i],widths[i]);
        if(i===1)c.setLineDash([]);
      }
      stroke(trunk,colors[4],widths[4]);
      c.restore();
      if(models.naturalWidth&&!(view.zoom>1.75))c.drawImage(models,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
    }
    const fit=Math.min(1.1,Math.max(.86,Math.sqrt(Math.min(width/1440,height/790))));
    const weight=fit*(1.97+1.04*Math.sqrt(scale));
    if(route&&detail){
      const line=pathFor(route,view,position);
      const width=Math.min(5,Math.max(2,scale*3.5));
      stroke(line,'#2a1d10db',width+2.4);
      stroke(line,'#e4a14b',width+.7);stroke(line,'#ffe2a0',width*.46);
    }else if(route){
      const line=pathFor(route,view,position);
      stroke(line,'#23190d99',weight+1.6);
      c.shadowColor='#efae4eb0';c.shadowBlur=weight*2.25;
      stroke(line,'#efb95e',weight);
      c.shadowBlur=0;stroke(line,'#ffe6ad',weight*.34);
    }
    c.restore();
    if(!detail)clouds(c,mist,width,height);
    else if(scale<.45){
      c.save();c.globalAlpha=.5;clouds(c,mist,width,height);c.restore();
    }

    const hits=[];
    const [px,py]=project(view,position.x,position.z);
    const small=width<990||height<440;
    let caption,showEnd=!!route;
    if(memory)memory.captions(c,view,position,places,hover||focus,hits);
    else if(detail){
      hits.push(...labelStops(c,view,places,{hover,focus,route,position,paths,buildings}));
      if(route&&places.some(p=>Math.hypot(p.x-route.x,p.z-route.z)<2))showEnd=false;
    }else for(const p of places){
      const [u,v]=project(view,p.x,p.z);
      if(u<0||u>width||v<0||v>height)continue;
      const active=route&&Math.hypot(p.x-route.x,p.z-route.z)<10;
      const close=active&&Math.hypot(u-px,v-py)<36;
      if(close)showEnd=false;
      const hot=close||(hover||focus)===p.id;
      // Put the tiny locator below the model. The road end remains
      // selectable even when the model is offset to clear the driver's car.
      const head=!(view.zoom>1.75)&&(p.id==='keeper_pier'||p.id==='north_observatory');
      const r=Math.min(28,Math.max(17,scale*1130));
      const fx=u+(head?scale*1880:0);
      const fy=v+(close&&!head?28:Math.min(r*.57,21));
      hits.push({x:u,y:v,a:r,d:r,place:p});
      if(head)hits.push({x:fx,y:v-r*.42,a:r,d:r*1.35,place:p});
      if(close){
        // At county scale a nearby destination can sit underneath the car.
        // Join its offset locator to the actual road end with a fine leader.
        c.save();c.strokeStyle='#ffce86';c.lineWidth=1.35;
        c.setLineDash([2,2]);c.beginPath();c.moveTo(u,v);c.lineTo(fx,fy);c.stroke();c.restore();
      }
      hits.push({x:fx,y:fy,a:17,d:17,place:p});
      if(hover===p.id&&p.id!==focus&&!active)caption={p,x:fx,y:fy};
      if(active&&!close)continue;
      if(hot){
        waypoint(c,fx,fy,Math.max(weight,2.5),tilt);
        continue;
      }
      c.save();c.translate(fx,fy);c.scale(1,Math.max(.74,tilt));
      c.globalAlpha=route?.60:.97;
      c.shadowColor='#0a0a0a';c.shadowBlur=3;
      c.lineWidth=1.1;
      c.strokeStyle='#efdfb9';c.fillStyle='#171a15eb';
      c.beginPath();c.arc(0,0,fit*(p.site?4.6:3.5),0,Math.PI*2);c.fill();c.stroke();
      c.shadowBlur=0;c.fillStyle='#f3e6be';
      c.beginPath();c.arc(0,0,fit*1.48,0,Math.PI*2);c.fill();
      c.restore();
    }
    if(caption){
      const {p,x,y}=caption;
      c.save();c.font='500 '+(small?16:19)+'px EverwildDisplay, Georgia, serif';
      const a=c.measureText(p.name).width*.5+13,d=17;
      const u=Math.min(width-a-8,Math.max(a+8,x));
      const v=y<height-105?y+37:y-64;
      c.fillStyle='#0f1211ed';c.strokeStyle='#ffdf9c73';c.lineWidth=1;
      c.beginPath();c.roundRect(u-a,v-d,a*2,d*2,3);c.fill();c.stroke();
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff0d0';c.fillText(p.name,u,v);
      c.restore();hits.unshift({x:u,y:v,a,d,place:p,caption:true});
    }
    if(proposal){
      c.strokeStyle='#ffcf83';c.lineWidth=2;c.beginPath();
      c.arc(...project(view,proposal.x,proposal.z),weight*2.3,0,2*Math.PI);c.stroke();
    }
    if(showEnd)waypoint(c,...project(view,route.x,route.z),weight,tilt);
    const bearing=heading+angle;
    bearingMark(c,px,py,heading==null?null:Math.atan2(Math.sin(bearing),tilt*Math.cos(bearing)));
    return hits;
  }
  // The survey and two plates decode independently. Paint the memory once,
  // instead of repeating the same compositing work for interim frames.
  paint.release=()=>terrain?.release();
  paint.dispose=()=>terrain?.dispose();
  paint.pending=()=>memory&&(!relief.complete||!mist.complete);
  return paint;
}

// A heading-up strip of the same survey as the full map. The dot is the
// actual car pose, including its offset within a lane. A brighter stroke
// follows the selected route, or the road beneath the car when exploring.
export function createDrivingMap(canvas,world,paths,knowledge){
  paths=paths.concat(arrivalPaths(world));
  // Keep the little 2D chart off the scene's GPU queue. A route change
  // never needs to read, blur or copy the live 3D canvas underneath.
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const size=180,scale=.74,reach=340,ax=size/2,ay=size*.69;
  const memory=knowledge&&createLocalMemory(world,paths,knowledge,reach);
  const layers=[];
  canvas.width=canvas.height=size*2;
  // Cache the edge falloff in chart space. Fade only the road ink:
  // the car dot and bearing should retain their contrast at the edges.
  const across=c.createLinearGradient(0,0,size,0),along=c.createLinearGradient(0,0,0,size);
  for(const [ramp,stops] of [[across,[.01,.34,.66,.99]],[along,[.03,.26,.71,.87]]]){
    for(let i=0;i<4;i++)ramp.addColorStop(stops[i],i===0||i===3?'transparent':'#000');
  }
  let tileX,tileZ,roads,line,source,last,angle,revision,opacity;
  function rebuild(x,z){
    tileX=x;tileZ=z;
    layers.length=0;
    function stroke(){
      const path=new Path2D(),segments=[];
      const layer={path,segments,weight:1};
      let a,b,h;
      return {
        moveTo(u,v,y){a=undefined;this.point(u,-v,y);},
        lineTo(u,v,y){this.point(u,-v,y);},
        point(u,v,y){
          if(Math.abs(u-x)>reach+32||Math.abs(v-z)>reach+32){a=undefined;return;}
          if(a===undefined)path.moveTo(u,-v);
          else{
            path.lineTo(u,-v);
            const dx=u-a,dz=v-b,len2=dx*dx+dz*dz;
            if(len2>.001)segments.push({a,b,h,dx,dz,dy:y-h,len2});
          }
          a=u;b=v;h=y;
        },
        end(weight=1,connected=false){
          layer.first=connected?layers.at(-1).first:layers.length;
          layer.weight=weight;layers.push(layer);
          if(!memory)roads.addPath(path);
        }
      };
    }
    if(memory)return memory(x,z,stroke);
    roads=new Path2D();
    for(const {r,points:p,bounds:[x0,z0,x1,z1]} of paths){
      if(x0>x+reach||x1<x-reach||z0>z+reach||z1<z-reach)continue;
      const road=stroke();
      if(r.join&&r.edge.id==='main')road.point(r.join.x,r.join.z,r.join.y);
      for(let i=r.start*8,end=i+r.count*8;i<end;i+=8)road.point(p[i],p[i+2],p[i+1]);
      if(r.join&&r.edge.id==='exit')road.point(r.join.x,r.join.z,r.join.y);
      road.end();
    }
    const lo=Math.max(COUNTY.trunk.minZ,Math.floor((z-reach)/4)*4);
    const hi=Math.min(COUNTY.trunk.maxZ,z+reach);
    const trunk=stroke();
    for(let i=lo;i<=hi;i+=4){
      const u=world.roadCenter(i);
      if(Math.abs(u-x)<=reach+32)trunk.point(u,i,world.roadHeight(i));
      else trunk.point(u,i,0);
    }
    trunk.end();
  }
  // Elevation separates crossings. Prefer the aligned road through a fork
  // until the car actually turns. Never guess a route to a destination.
  function underCar(x,y,z,heading){
    let best=18*18,active;
    const sin=Math.sin(heading),cos=Math.cos(heading);
    for(const layer of layers)for(const s of layer.segments){
      const u=x-s.a,v=z-s.b;
      const t=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)/s.len2));
      const d=(u-t*s.dx)**2+(v-t*s.dz)**2+(y-s.h-t*s.dy)**2+
        14*(s.dx*cos-s.dz*sin)**2/s.len2;
      if(d<best){best=d;active=layer;}
    }
    return active;
  }
  return function paint({x,y=0,z},heading,route,now,facing,hint){
    if(memory&&route?.knowledge!==knowledge)route=null;
    if(route||!memory)hint=null;
    const jump=!last||Math.hypot(x-last.x,z-last.z)>35;
    // At rest retain the last travel direction, including after reversing.
    // At spawn there is no prior motion, so use the car's orientation.
    if(heading==null)heading=jump?(facing?.()??0):angle;
    const elapsed=jump?0:now-last.time;
    const tone=knowledge&&Math.ceil(knowledge.sourceOpacity*32);
    const discovered=knowledge&&revision!==knowledge.revision;
    const changed=knowledge&&(discovered||opacity!==tone);
    if(!jump&&source===route&&!changed&&hint?.x===last.hx&&hint?.z===last.hz&&(elapsed<40||
      Math.hypot(x-last.x,z-last.z)<.08&&Math.abs(heading-angle)<.003))return;
    if(jump)angle=heading;
    // Smooth steering jitter on the shortest arc, including across north.
    const delta=heading-angle;
    angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-elapsed/88));
    last={x,z,time:now,hx:hint?.x,hz:hint?.z};
    const moved=tileX===undefined||Math.hypot(x-tileX,z-tileZ)>120;
    if(moved||changed){
      revision=knowledge?.revision;opacity=tone;
      rebuild(moved?x:tileX,moved?z:tileZ);
    }
    if(source!==route||memory&&(moved||discovered)){
      source=route;line=null;
      if(route){
        line=new Path2D();
        traceRoute(line,route,memory?{x,y,z,reach}:undefined);
      }
    }
    const current=line?null:underCar(x,y,z,heading);
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,size,size);
    c.save();
    c.translate(ax,ay);c.rotate(-angle);c.scale(scale,scale);c.translate(-x,z);
    c.lineCap='round';c.lineJoin='round';
    c.strokeStyle='rgba(227,241,238,.27)';c.lineWidth=3.3;
    if(memory)for(const {path,weight} of layers){c.globalAlpha=weight;c.stroke(path);}
    else c.stroke(roads);
    if(line||current){
      c.shadowColor='rgba(229,242,242,.56)';c.shadowBlur=13;
      c.lineWidth=line?8.4:7.3;
      c.strokeStyle=line?'rgba(255,248,224,.88)':'rgba(249,250,245,.78)';
      if(line){c.globalAlpha=1;c.stroke(line);}
      else for(let i=current.first;layers[i]?.first===current.first;i++){
        c.globalAlpha=layers[i].weight;c.stroke(layers[i].path);
      }
    }
    c.restore();
    c.save();
    c.globalCompositeOperation='destination-in';
    c.fillStyle=across;c.fillRect(0,0,size,size);
    c.fillStyle=along;c.fillRect(0,0,size,size);
    c.restore();
    // Show only a bearing, even beyond the map edge. Keep the existing
    // heading mark inside the soft mask, never pin or reveal the turnout.
    if(hint){
      const dx=hint.x-x,dz=hint.z-z,distance=Math.hypot(dx,dz);
      const bearing=Math.atan2(dx,dz)-angle,forward=Math.cos(bearing);
      if(distance>6&&forward>=-.05){
        const radius=Math.min(40+24*forward,Math.max(24,distance*scale));
        bearingMark(c,ax+radius*Math.sin(bearing),ay-radius*forward,bearing,'#ffcc7e',1.35);
      }
    }
    c.beginPath();c.arc(ax,ay,4.1,0,2*Math.PI);
    c.fillStyle='#192527';c.fill();
    c.lineWidth=3.2;c.strokeStyle='#fafaf1';c.stroke();
  };
}
