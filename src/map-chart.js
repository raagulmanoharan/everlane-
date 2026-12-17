import {COUNTY} from './county-config.js';
import {avenueAt} from './crosstown.js';
import {HIGH_PASS} from './upland-passes.js';
import {plates} from './map-survey.js';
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

function intersects(b,x,z,w,h){
  return b[0]<=x+w&&b[2]>=x-w&&b[1]<=z+h&&b[3]>=z-h;
}

// Cache geometry, never the player or the waypoint. A small margin
// outside the view avoids rebuilding every stroke during a drag.
function roadLayer(paths,level,x,z,w,h,view){
  const strokes=Array.from({length:5},()=>new Path2D());
  const rx=w*1.3+300,rz=h*1.3+300+(view.regional?5000:0);
  for(const {r,points:p,bounds} of paths){
    if(r.junction||r.kind==='fork'||!intersects(bounds,x,z,rx,rz))continue;
    const main=r.kind==='highway'||r.kind==='avenue';
    if(!level&&(r.site||r.urban&&!main||r.kind==='avenue'&&!r.crosstown&&r.width<12))continue;
    if(level===1&&r.urban&&!main)continue;
    const dirt=r.surface&&r.surface!=='asphalt';
    const arterial=r.kind==='avenue'||r.kind==='arterial'||r.kind==='coast'||r.width>=9;
    const path=strokes[r.kind==='highway'?4:arterial?3:r.urban?0:dirt?1:2];
    const step=level===0?4:level===1?2:1;
    for(let i=0;;i=Math.min(i+step,r.count-1)){
      const k=(r.start+i)*8;
      const y=-northing(view,p[k],p[k+2]);
      if(!i)path.moveTo(p[k],y);else path.lineTo(p[k],y);
      if(i===r.count-1)break;
    }
  }
  const regional=view.regional,rise=view.rise;
  return {strokes,contains:(l,u,v,a,b)=>regional===view.regional&&rise===view.rise&&l===level&&Math.abs(x-u)+a<=rx&&Math.abs(z-v)+b<=rz};
}


function marker(c,x,y,angle,size=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  c.fillStyle='#fff9e9';c.strokeStyle='#1a1a18';c.lineWidth=1.6;c.lineJoin='round';
  c.shadowBlur=9;c.shadowColor='#000';
  c.beginPath();c.moveTo(0,-18);c.lineTo(-11,11);c.lineTo(0,6);c.lineTo(11,11);c.closePath();
  c.stroke();c.fill();
  c.fillStyle='#bcb5a6';c.beginPath();c.moveTo(0,-16);c.lineTo(0,6);c.lineTo(10,10);c.fill();
  c.restore();
}

function pin(c,u,v){
  c.save();c.translate(u,v);
  c.fillStyle='#ffc36b';c.strokeStyle='#533d23';c.lineWidth=1;
  c.shadowColor='#0009';c.shadowBlur=7;
  c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-4,-5,-10,-11,-10,-16);
  c.arc(0,-16,10,Math.PI,Math.PI*2);c.bezierCurveTo(10,-11,4,-5,0,1);c.fill();c.stroke();
  c.fillStyle='#342f25';c.beginPath();c.arc(0,-16,4,0,2*Math.PI);c.fill();c.restore();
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
  const atlas=world.county,b=COUNTY.bounds,images=new Map();
  let layer,routePath,routeSource,routeRise;
  function pathFor(route,view){
    const rise=view.regional?view.rise:null;
    if(routeSource!==route||routeRise!==rise){
      routeRise=rise;routeSource=route;
      routePath=new Path2D();
      traceRoute({
        moveTo(x,y){routePath.moveTo(x,-northing(view,x,-y));},
        lineTo(x,y){routePath.lineTo(x,-northing(view,x,-y));}
      },route);
    }
    return routePath;
  }
  const pinned=new Set(['county','landmarks','backcountry','mist']);
  function image(name){
    if(!images.has(name)){
      if(images.size>=10){
        for(const key of images.keys()){
          if(pinned.has(key))continue;
          images.delete(key);break;
        }
      }
      const img=new Image();img.onload=redraw;
      img.src='/assets/relief/'+name+'.webp';images.set(name,img);
    }
    return images.get(name);
  }
  function paint(canvas,view,{position,heading,route,proposal,places,hover,focus}){
    const {width,height,scale,x,z,angle,tilt}=view;
    const ratio=Math.min(devicePixelRatio||1,2,3200/Math.max(width,height));
    const pw=Math.round(width*ratio),ph=Math.round(height*ratio);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    const c=canvas.getContext('2d');
    const co=Math.abs(Math.cos(angle)),si=Math.abs(Math.sin(angle));
    const w=(width*co+height*si/tilt)/(2*scale),h=(height*co/tilt+width*si)/(2*scale);
    c.setTransform(pw/width,0,0,ph/height,0,0);
    c.fillStyle='#14252a';c.fillRect(0,0,width,height);
    c.save();c.translate(width/2,height/2);c.scale(scale,scale*tilt);c.rotate(angle);c.translate(-x,z);
    c.lineCap='round';c.lineJoin='round';
    const relief=image(view.regional?'county':'backcountry'),mist=image('mist');
    if(relief.naturalWidth)c.drawImage(relief,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
    let roof;
    if(!view.regional)for(const hill of plates){
      if(Math.abs(hill.x-x)>hill.r+w||Math.abs(hill.z-z)>hill.r+h)continue;
      const img=image(hill.name);
      if(img.naturalWidth)c.drawImage(img,hill.x-hill.r,-hill.z-hill.r,2*hill.r,2*hill.r);
      if(hill.name==='meridian'||hill.name==='keeper')roof=hill;
    }
    if(!view.regional){
      c.strokeStyle='#172e35';
      for(const river of atlas.manifest.rivers||[])for(let i=1;i<river.points.length;i++){
        const a=river.points[i-1],b=river.points[i],d=Math.max(a.width,b.width);
        if(Math.abs(a.x-x)>w+Math.abs(a.x-b.x)+d||Math.abs(a.z-z)>h+Math.abs(a.z-b.z)+d)continue;
        c.lineWidth=(a.width+b.width)/2;c.beginPath();c.moveTo(a.x,-a.z);c.lineTo(b.x,-b.z);c.stroke();
      }
    }
    if(scale>.12){
      c.fillStyle='#676760';c.strokeStyle='#1c292c';c.lineWidth=.8/scale;
      for(const lot of atlas.districts.within(x,z,Math.hypot(w,h)+50)){
        c.save();c.translate(lot.x,-lot.z);c.rotate(lot.angle);
        c.fillRect(-lot.width/2,-lot.depth/2,lot.width,lot.depth);
        c.strokeRect(-lot.width/2,-lot.depth/2,lot.width,lot.depth);c.restore();
      }
    }
    const level=scale<.04?0:scale<.1?1:2;
    if(!layer?.contains(level,x,z,w,h)){
      layer=roadLayer(paths,level,x,z,w,h,view);
      layer.trunk=new Path2D();
      for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=24){
        const tx=world.roadCenter(z);
        layer.trunk[z===COUNTY.trunk.minZ?'moveTo':'lineTo'](tx,-northing(view,tx,z));
      }
    }
    const {strokes,trunk}=layer;
    const widths=level?[Math.max(1,4*scale),1,Math.max(1.7,3*scale),Math.max(1.7,4*scale),Math.max(2,4.5*scale)]:
      [.82,.86,1.04,1.42,1.65];
    const colors=level?['#949891','#ada590','#b0aba0','#cac0ab','#d0cabd']:['#9d9a8740','#b5aa8c60','#ded3bc73','#e1d8bf9c','#e9ddc2b1'];
    function stroke(path,color,pixels){
      c.lineWidth=pixels/scale;c.strokeStyle=color;c.stroke(path);
    }
    c.save();
    c.globalAlpha=level?(route?.40:.68):(route?.49:.68);
    if(level){
      for(let i=0;i<strokes.length;i++)stroke(strokes[i],'#171d1ea3',widths[i]+2.1);
      stroke(trunk,'#131b1cba',widths[4]+2.1);
    }
    for(const [i,path] of strokes.entries()){
      if(i===1)c.setLineDash([4/scale,4/scale]);
      stroke(path,colors[i],widths[i]);
      if(i===1)c.setLineDash([]);
    }
    stroke(trunk,colors[4],widths[4]);
    c.restore();
    if(view.regional){
      // The mountain and buildings share a camera. Restore just the
      // silhouettes in front of the road ink, behind live directions.
      const models=image('landmarks');
      if(models.naturalWidth)c.drawImage(models,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
    }else if(roof){
      const model=image(roof.name+'-roof'),r=roof.r/4;
      if(model.naturalWidth)c.drawImage(model,roof.x-r,-roof.z-r,r*2,r*2);
    }
    if(route){
      const line=pathFor(route,view);
      const weight=Math.max(level?3.8:3.25,3.3*scale);
      stroke(line,'#372816a0',weight+3);
      c.shadowColor='#e89535e0';c.shadowBlur=11;
      stroke(line,'#ffbf60',weight);
      c.shadowBlur=0;stroke(line,'#ffe3aa',weight*.32);
    }
    c.restore();
    clouds(c,mist,width,height);

    const hits=[];
    const [px,py]=project(view,position.x,position.z);
    const small=width<990||height<440;
    let caption,showPin=!!route;
    for(const p of places){
      const [u,v]=project(view,p.x,p.z);
      if(u<0||u>width||v<0||v>height)continue;
      const active=route&&Math.hypot(p.x-route.x,p.z-route.z)<10;
      const close=active&&Math.hypot(u-px,v-py)<36;
      if(close)showPin=false;
      const hot=close||(hover||focus)===p.id;
      if(!p.site&&!level&&!hot&&!active)continue;
      // Put the tiny locator below the model. The road end remains
      // selectable even when the model is offset to clear the driver's car.
      const head=p.id==='keeper_pier'||p.id==='north_observatory';
      const r=view.regional?Math.max(17,scale*1450):17;
      const fx=u+(head&&view.regional?scale*2450:0);
      const fy=v+(close&&!head?28:Math.min(view.regional?r*.74:6,21));
      hits.push({x:u,y:v,a:r,d:r,place:p});
      if(head&&view.regional)hits.push({x:fx,y:v-r*.42,a:r,d:r*1.35,place:p});
      hits.push({x:fx,y:fy,a:17,d:17,place:p});
      if(hover===p.id&&p.id!==focus&&!active)caption={p,x:fx,y:fy};
      if(active&&!close)continue;
      c.save();c.translate(fx,fy);
      c.globalAlpha=hot?1:route?.54:.91;
      c.shadowColor='#0a0a0a';c.shadowBlur=4;
      c.lineWidth=hot?1.7:1.3;
      c.strokeStyle=hot?'#ffcf78':'#f1e9d6';c.fillStyle='#101412e6';
      c.beginPath();c.arc(0,0,hot?8:5.5,0,Math.PI*2);c.fill();c.stroke();
      c.shadowBlur=0;c.fillStyle=hot?'#ffcb69':'#f9edce';
      c.beginPath();c.arc(0,0,hot?4.2:2.3,0,Math.PI*2);c.fill();
      if(hot){
        c.strokeStyle='#ffcb6988';c.lineWidth=1;
        c.beginPath();c.arc(0,0,13,0,Math.PI*2);c.stroke();
      }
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
      c.arc(...project(view,proposal.x,proposal.z),12,0,2*Math.PI);c.stroke();
    }
    if(showPin)pin(c,...project(view,route.x,route.z));
    const bearing=heading+angle;
    marker(c,px,py,Math.atan2(Math.sin(bearing),tilt*Math.cos(bearing)),small?.74:.94);
    return hits;
  }
  return paint;
}
