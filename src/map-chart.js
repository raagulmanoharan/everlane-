import {CUTTING,DUNWICH} from './west-reach.js';
import {COUNTY} from './county-config.js';
import {avenueAt} from './crosstown.js';
import {HIGH_PASS} from './upland-passes.js';
import {project,northing} from './map-projection.js';
import {traceRoute} from './county-route-planner.js';

export function destinations(atlas,sites){
  const places=[];
  for(const site of sites){
    const edge=site.journey.edges.find(e=>e.id==='main');
    const v=edge.points.at(-1);
    places.push({id:site.id,name:site.name,site:true,
      x:site.x+v.x*site.c+v.z*site.s,z:site.z-v.x*site.s+v.z*site.c,y:v.y});
  }
  for(const {id,road,index,name} of [
    {...HIGH_PASS,name:'High Pass'},
    CUTTING,DUNWICH,
    {id:'sound',road:'peninsula-sound',index:20,name:'The Narrows'},
    {id:'crescent',road:'peninsula-crescent',index:20,name:'Crescent Water'}
  ]){
    const r=atlas.roads.get(road);
    if(!r||index>=r.count)continue;
    const i=(r.start+index)*8,p=atlas.points;
    places.push({id,name,x:p[i],y:p[i+1],z:p[i+2]});
  }
  if(atlas.manifest.crosstown){
    const a=avenueAt(atlas,505);
    places.push({id:'crosstown',name:'Crosstown Hill',x:a.x,z:a.z});
  }
  return places;
}

// The full-county relief always shares the same world-space ink. It is
// safe to reuse it across menu opens, selections and viewport resizes.
function roadLayer(paths,view){
  const strokes=Array.from({length:5},()=>new Path2D());
  for(const {r,points:p} of paths){
    if(r.junction||r.kind==='fork')continue;
    const main=r.kind==='highway'||r.kind==='avenue';
    if(r.site||r.urban&&!main||r.kind==='avenue'&&!r.crosstown&&r.width<12)continue;
    const dirt=r.surface&&r.surface!=='asphalt';
    const arterial=r.kind==='avenue'||r.kind==='arterial'||r.kind==='coast'||r.width>=9;
    const path=strokes[r.kind==='highway'?4:arterial?3:r.urban?0:dirt?1:2];
    for(let i=0;;i=Math.min(i+4,r.count-1)){
      const k=(r.start+i)*8;
      const y=-northing(view,p[k],p[k+2]);
      if(!i)path.moveTo(p[k],y);else path.lineTo(p[k],y);
      if(i===r.count-1)break;
    }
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

function driver(c,x,y,angle){
  c.save();c.translate(x,y);c.beginPath();
  if(angle==null){
    c.arc(0,0,4.5,0,Math.PI*2);
  }else{
    c.rotate(angle);
    c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath();
  }
  c.lineJoin='round';c.lineWidth=2;c.strokeStyle='#10282d';
  c.fillStyle='#f4ffff';c.fill();c.stroke();c.restore();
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
    c.save();c.globalAlpha=alpha*.48;c.translate(x*width,y*height);c.rotate(angle);
    c.drawImage(mist,-size/2,-size*.235,size,size*.47);
    c.restore();
  }
  c.restore();
}

export function createMapChart(world,paths,redraw){
  const b=COUNTY.bounds;
  let strokes,trunk,routePath,routeSource;
  function pathFor(route,view){
    if(routeSource!==route){
      routeSource=route;
      routePath=new Path2D();
      traceRoute({
        moveTo(x,y){routePath.moveTo(x,-northing(view,x,-y));},
        lineTo(x,y){routePath.lineTo(x,-northing(view,x,-y));}
      },route);
    }
    return routePath;
  }
  function image(name){
    const img=new Image();img.onload=redraw;
    img.src='/assets/relief/'+name+'.webp';
    return img;
  }
  const relief=image('county'),mist=image('mist'),models=image('landmarks');
  function paint(canvas,view,{position,heading,route,proposal,places,hover,focus}){
    const {width,height,scale,x,z,angle,tilt}=view;
    const ratio=Math.min(devicePixelRatio||1,2,3200/Math.max(width,height));
    const pw=Math.round(width*ratio),ph=Math.round(height*ratio);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    const c=canvas.getContext('2d');
    c.setTransform(pw/width,0,0,ph/height,0,0);
    c.fillStyle='#14252a';c.fillRect(0,0,width,height);
    c.save();c.translate(width/2,height/2);c.scale(scale,scale*tilt);c.rotate(angle);c.translate(-x,z);
    c.lineCap='round';c.lineJoin='round';
    if(relief.naturalWidth)c.drawImage(relief,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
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
    function stroke(path,color,pixels){
      c.lineWidth=pixels/scale;c.strokeStyle=color;c.stroke(path);
    }
    c.save();
    c.globalAlpha=route?.49:.68;
    for(const [i,path] of strokes.entries()){
      if(i===1)c.setLineDash([4/scale,4/scale]);
      stroke(path,colors[i],widths[i]);
      if(i===1)c.setLineDash([]);
    }
    stroke(trunk,colors[4],widths[4]);
    c.restore();
    if(models.naturalWidth)c.drawImage(models,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
    const fit=Math.min(1.1,Math.max(.86,Math.sqrt(Math.min(width/1440,height/790))));
    const weight=fit*(1.97+1.04*Math.sqrt(scale));
    if(route){
      const line=pathFor(route,view);
      stroke(line,'#23190d99',weight+1.6);
      c.shadowColor='#efae4eb0';c.shadowBlur=weight*2.25;
      stroke(line,'#efb95e',weight);
      c.shadowBlur=0;stroke(line,'#ffe6ad',weight*.34);
    }
    c.restore();
    clouds(c,mist,width,height);

    const hits=[];
    const [px,py]=project(view,position.x,position.z);
    const small=width<990||height<440;
    let caption,showEnd=!!route;
    for(const p of places){
      const [u,v]=project(view,p.x,p.z);
      if(u<0||u>width||v<0||v>height)continue;
      const active=route&&Math.hypot(p.x-route.x,p.z-route.z)<10;
      const close=active&&Math.hypot(u-px,v-py)<36;
      if(close)showEnd=false;
      const hot=close||(hover||focus)===p.id;
      if(!p.site&&!hot&&!active)continue;
      // Put the tiny locator below the model. The road end remains
      // selectable even when the model is offset to clear the driver's car.
      const head=p.id==='keeper_pier'||p.id==='north_observatory';
      const r=Math.max(17,scale*1130);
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
      c.beginPath();c.arc(0,0,fit*4.6,0,Math.PI*2);c.fill();c.stroke();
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
      c.restore();hits.unshift({x:u,y:v,a,d,place:p});
    }
    if(proposal){
      c.strokeStyle='#ffcf83';c.lineWidth=2;c.beginPath();
      c.arc(...project(view,proposal.x,proposal.z),weight*2.3,0,2*Math.PI);c.stroke();
    }
    if(showEnd)waypoint(c,...project(view,route.x,route.z),weight,tilt);
    const bearing=heading+angle;
    driver(c,px,py,heading==null?null:Math.atan2(Math.sin(bearing),tilt*Math.cos(bearing)));
    return hits;
  }
  return paint;
}

// A heading-up strip of the same survey as the full map. The dot is the
// actual car pose, including its offset within a lane. A brighter stroke
// follows the selected route, or the road beneath the car when exploring.
export function createDrivingMap(canvas,world,paths){
  const c=canvas.getContext('2d');
  const size=180,scale=.74,reach=340,ax=size/2,ay=size*.69;
  canvas.width=canvas.height=size*2;
  let tileX,tileZ,roads,line,source,last,angle;
  const segments=[];
  function rebuild(x,z){
    tileX=x;tileZ=z;
    roads=new Path2D();
    segments.length=0;
    function stroke(){
      const path=new Path2D();
      let a,b,h;
      return {
        point(u,v,y){
          if(Math.abs(u-x)>reach+32||Math.abs(v-z)>reach+32){a=undefined;return;}
          if(a===undefined)path.moveTo(u,-v);
          else{
            path.lineTo(u,-v);
            const dx=u-a,dz=v-b,len2=dx*dx+dz*dz;
            if(len2>.001)segments.push({a,b,h,dx,dz,dy:y-h,len2,path});
          }
          a=u;b=v;h=y;
        },
        end(){roads.addPath(path);}
      };
    }
    for(const {r,points:p,bounds:[x0,z0,x1,z1]} of paths){
      if(x0>x+reach||x1<x-reach||z0>z+reach||z1<z-reach)continue;
      const road=stroke();
      for(let i=r.start*8,end=i+r.count*8;i<end;i+=8)road.point(p[i],p[i+2],p[i+1]);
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
    for(const s of segments){
      const u=x-s.a,v=z-s.b;
      const t=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)/s.len2));
      const d=(u-t*s.dx)**2+(v-t*s.dz)**2+(y-s.h-t*s.dy)**2+
        14*(s.dx*cos-s.dz*sin)**2/s.len2;
      if(d<best){best=d;active=s.path;}
    }
    return active;
  }
  return function paint({x,y=0,z},heading,route,now,facing){
    const jump=!last||Math.hypot(x-last.x,z-last.z)>35;
    // At rest retain the last travel direction, including after reversing.
    // At spawn there is no prior motion, so use the car's orientation.
    if(heading==null)heading=jump?(facing?.()??0):angle;
    const elapsed=jump?0:now-last.time;
    if(!jump&&source===route&&(elapsed<40||
      Math.hypot(x-last.x,z-last.z)<.08&&Math.abs(heading-angle)<.003))return;
    if(jump)angle=heading;
    // Smooth steering jitter on the shortest arc, including across north.
    const delta=heading-angle;
    angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-elapsed/88));
    last={x,z,time:now};
    if(!roads||Math.max(Math.abs(x-tileX),Math.abs(z-tileZ))>120)rebuild(x,z);
    if(source!==route){
      source=route;line=null;
      if(route){line=new Path2D();traceRoute(line,route);}
    }
    const current=line||underCar(x,y,z,heading);
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,size,size);
    c.save();
    c.translate(ax,ay);c.rotate(-angle);c.scale(scale,scale);c.translate(-x,z);
    c.lineCap='round';c.lineJoin='round';
    c.strokeStyle='rgba(227,241,238,.27)';c.lineWidth=3.3;c.stroke(roads);
    if(current){
      c.shadowColor='rgba(229,242,242,.56)';c.shadowBlur=13;
      c.lineWidth=line?8.4:7.3;
      c.strokeStyle=line?'rgba(255,248,224,.88)':'rgba(249,250,245,.78)';
      c.stroke(current);
    }
    c.restore();
    // No compass, beam or pin. The player sits in the foot of the trace.
    c.beginPath();c.arc(ax,ay,4.1,0,2*Math.PI);
    c.fillStyle='#192527';c.fill();
    c.lineWidth=3.2;c.strokeStyle='#fafaf1';c.stroke();
  };
}
