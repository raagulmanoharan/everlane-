import {COUNTY} from './county-config.js';
import {project,northing} from './map-projection.js';

// Paths in metres in the same raised projection as the land. Clip to a generously padded
// tile and reuse across small pans and label changes. At street scale all
// stations, right down to the last metres of a parking spur, are significant.
export function createRoadInk(world,paths){
  let cache;
  function tile(view){
    const {x,z,width,height,scale}=view;
    const w=width/(2*scale),h=height/(2*scale*view.tilt);
    if(cache&&cache.local===view.local&&Math.abs(cache.x-x)+w<cache.w&&Math.abs(cache.z-z)+h<cache.h&&w>cache.w/4)return cache;
    const dx=1.35*w+100,dz=1.5*h+400;
    const layers=Array.from({length:6},()=>new Path2D());
    for(const {r,points:p,bounds:[x0,z0,x1,z1]} of paths){
      if(x0>x+dx||x1<x-dx||z0>z+dz||z1<z-dz)continue;
      const dirt=r.surface==='gravel'||r.surface==='dirt';
      const type=dirt?0:r.kind==='highway'?5:r.kind==='arterial'||r.kind==='avenue'||r.width>10?4:
        r.edge?.id==='yard'||r.edge?.id==='photo'||r.edge?.id==='view'?1:
        r.kind==='approach'||r.width>=7.5?3:2;
      const path=layers[type];
      if(r.join&&r.edge.id==='main')path.moveTo(r.join.x,-northing(view,r.join.x,r.join.z));
      for(let i=r.start*8,end=i+r.count*8;i<end;i+=8){
        if(i===r.start*8&&!(r.join&&r.edge.id==='main'))path.moveTo(p[i],-northing(view,p[i],p[i+2]));
        else path.lineTo(p[i],-northing(view,p[i],p[i+2]));
      }
      if(r.join&&r.edge.id==='exit')path.lineTo(r.join.x,-northing(view,r.join.x,r.join.z));
    }
    const low=Math.max(COUNTY.trunk.minZ,Math.floor((z-dz)/4)*4);
    const high=Math.min(COUNTY.trunk.maxZ,z+dz);
    for(let s=low;s<=high;s+=4){
      const u=world.roadCenter(s);
      if(s===low)layers[5].moveTo(u,-northing(view,u,s));else layers[5].lineTo(u,-northing(view,u,s));
    }
    return cache={local:view.local,x,z,w:dx,h:dz,layers};
  }
  return (c,view)=>{
    const {layers}=tile(view),s=view.scale;
    const width=[1.25,1.4,1.2,1.65,2,2.45].map((minimum,i)=>
      Math.min(10,Math.max(minimum,Math.pow(s,.68)*[4,5,5,6,7,8][i])));
    c.save();c.lineCap='round';c.lineJoin='round';
    // Lay the edges before the cores. Junctions then read as one continuous
    // road surface rather than a series of strokes ending at the kerb.
    function pen(i,color,px){
      c.lineWidth=px/s;c.strokeStyle=color;c.stroke(layers[i]);
    }
    // A shallow cut in the model lets the verge catch light at road scale.
    for(let i=1;i<6;i++)pen(i,'#221f1580',width[i]+4);
    c.setLineDash([4/s,2.7/s]);pen(0,'#e4cca1',width[0]);c.setLineDash([]);
    for(let i=1;i<6;i++)pen(i,'#0b1515ea',width[i]+.95);
    for(let i=1;i<6;i++)pen(i,i===5?'#e6d7b8':i<=1?'#bdb49f':'#d4caba',width[i]-.32);
    c.restore();
  };
}

// Measure the final contiguous approach, before the court or parking spur.
// The two approach roads sometimes meet. At Orchard the fastest route
// crosses from one to the other, so neither whole-road length is correct.
export function approachProfile(paths,place,route){
  const entry=place.id+'/main',exit=place.id+'/exit',lane='arrival:'+place.id;
  const legs=route?.legs||[];
  const approach=({arc})=>[entry,exit,lane].includes(arc.section.id);
  const end=legs.findLastIndex(approach);
  let x,z,a,b,metres=0;
  if(end>=0){
    let start=end;
    while(start>0&&approach(legs[start-1]))start--;
    const first=legs[start].from;
    x=first.x;z=first.z;a=first.y;b=legs[end].to.y;
    for(let i=start;i<=end;i++)metres+=Math.abs(legs[i].to.s-legs[i].from.s);
  }else{
    const path=paths.find(({r})=>r.id===entry||r.id===lane);
    if(!path)return;
    const {points:p,r}=path,last=(r.count-1)*8;
    x=p[0];z=p[2];a=p[1];b=p[last+1];metres=p[last+3];
  }
  const length=metres>=1000?(metres/1000).toFixed(2)+' km':Math.round(metres)+' m';
  return {x,z,caption:length+'  ·  '+Math.round(a)+' → '+Math.round(b)+' m'};
}

// Choose label space beside the approach rather than covering the bends
// that the driver zoomed in to read. Use the projected road to avoid hiding a switchback.
function stopStreets(paths,view,place){
  const marks=[];
  // Local captions can land on a neighbouring road as well as their own
  // approach. Limit the search to the space a label can actually occupy.
  const dx=290/view.scale,dz=115/(view.scale*view.tilt)+450;
  for(const {r,points:p,bounds} of paths){
    const own=r.parent===place.id||r.id==='arrival:'+place.id;
    if(!own&&(!view.local||!bounds||bounds[0]>place.x+dx||bounds[2]<place.x-dx||
      bounds[1]>place.z+dz||bounds[3]<place.z-dz))continue;
    for(let i=r.start*8,n=i+r.count*8;i<n;i+=8){
      if(Math.abs(p[i]-place.x)>dx||Math.abs(p[i+2]-place.z)>dz)continue;
      const [x,y]=project(view,p[i],p[i+2]);
      if(x>0&&x<view.width&&y>0&&y<view.height)marks.push([x,y]);
    }
  }
  return marks;
}

// Only public destinations get a mark. A parking symbol belongs exactly
// where the car can stop. Lettering is offset without moving that point.
export function labelStops(c,view,places,{hover,focus,route,position,paths,buildings=[]}){
  const hits=[],small=view.height<460||view.width<840;
  const [cx,cy]=project(view,position.x,position.z);
  const occupied=[...buildings,[cx-50,cy-48,cx+50,cy+15],[view.width-66,0,view.width,204]];
  const visible=[];
  for(const p of places){
    const [x,y]=project(view,p.x,p.z);
    if(x<0||x>view.width||y<0||y>view.height)continue;
    const active=route&&Math.hypot(p.x-route.x,p.z-route.z)<2;
    const hot=active||(hover||focus)===p.id;
    visible.push({p,x,y,active,hot});
    occupied.push([x-12,y-12,x+12,y+12]);
    hits.push({x,y,a:14,d:14,place:p});
  }
  c.save();
  let turnoff;
  const header=visible.find(q=>q.p.id===(hover||focus))||visible.find(q=>q.active);
  for(const {p,x,y,hot,active} of visible.sort((a,b)=>+b.hot-+a.hot)){
    const ink=hot?'#ffdfa2':'#fbf3df';
    const r=small?7.5:9;
    c.fillStyle='#182021';c.strokeStyle=ink;c.lineWidth=1.8;
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();c.stroke();
    c.fillStyle=ink;c.font='bold '+(small?10:12)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(p.bay?'P':'•',x,y+.6);
    const name=p.name,sub=(active||hot||view.scale>.36)&&p.bay?
      p.bay+'  ·  '+Math.round(p.y)+' m':null;
    if(header?.p===p&&p.approach){
      const titleFont='italic '+(small?14:18)+'px Georgia,serif';
      const captionFont=(small?14:15)+'px Georgia,serif';
      const profile=view.height>=220&&approachProfile(paths,p,active?route:null);
      const caption=profile?'Approach  '+profile.caption:'';
      const top=small?37:43,limit=Math.max(60,view.width-100);
      if(profile)turnoff=project(view,profile.x,profile.z);
      c.save();c.textAlign='left';c.textBaseline='top';
      c.font=titleFont;
      const titleWidth=c.measureText(p.approach).width;
      c.font=captionFont;
      const span=Math.min(limit,Math.max(titleWidth,c.measureText(caption).width));
      const height=profile?top+(small?15:18):small?25:31;
      c.fillStyle='#101717e8';c.strokeStyle='#c4b48873';c.lineWidth=.9;
      c.fillRect(9,9,span+20,height);c.strokeRect(9,9,span+20,height);
      c.fillStyle='#e7dcc6';
      if(profile)c.fillText(caption,19,top,limit);
      c.font=titleFont;c.fillText(p.approach,19,16,limit);
      occupied.push([0,0,span+34,height+14]);
      c.restore();
    }
    const main='bold '+(small?14:17)+'px Georgia,serif';
    const extra='italic '+(small?13:14)+'px Georgia,serif';
    c.font=main;
    let w=c.measureText(name).width;
    if(sub){c.font=extra;w=Math.max(w,c.measureText(sub).width);}
    const h=(small?18:22)+(sub?17:0);
    const marks=hot?stopStreets(paths,view,p):[];
    const slots=[[-w/2,-h-22],[-w/2,22],[23,-h/2],[-w-23,-h/2],[-w-18,17],[18,17],[-w-18,-h-17],[18,-h-17]];
    if(marks.length)slots.push([44,-h/2],[-w-44,-h/2],[-w/2,-h-44],[-w/2,44]);
    let score=Infinity,chosen;
    for(const [dx,dy] of slots){
      const a=x+dx,b=y+dy;
      if(a<6||a+w>view.width-6||b<8||b+h>view.height-6)continue;
      if(occupied.some(([x0,y0,x1,y1])=>a<x1&&a+w>x0&&b<y1&&b+h>y0))continue;
      let cost=0;
      for(const [u,v] of marks)if(a-5<u&&a+w+5>u&&b-5<v&&b+h+5>v)cost++;
      if(cost<score){score=cost;chosen={a,b};}
      if(!score)break;
    }
    if(chosen){
      const {a,b}=chosen;
      occupied.push([a-3,b-2,a+w+3,b+h+2]);
      c.lineWidth=4;c.strokeStyle='#101615e0';c.fillStyle=ink;c.lineJoin='round';
      const label=(s,style,v)=>{
        c.font=style;c.strokeText(s,a+w/2,v);c.fillText(s,a+w/2,v);
      };
      label(name,main,b+(small?9:11));
      if(sub)label(sub,extra,b+h-7);
      hits.push({x:a+w/2,y:b+h/2,a:w/2,d:h/2,place:p,caption:true});
    }
  }
  // One ring marks the first measured station. Draw it after the place
  // captions so a short spur never costs the player a parking label.
  if(turnoff){
    const [x,y]=turnoff;
    const clear=(a,b,w,h)=>a>5&&a+w<view.width-5&&b>6&&b+h<view.height-6&&
      !occupied.some(([x0,y0,x1,y1])=>a<x1&&a+w>x0&&b<y1&&b+h>y0);
    if(clear(x-6,y-6,12,12)){
      c.fillStyle='#101615e0';c.strokeStyle='#ffdb94';c.lineWidth=2;
      c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();c.stroke();
      c.font='italic '+(small?12:14)+'px Georgia,serif';
      const label='Approach begins',w=c.measureText(label).width;
      c.textBaseline='middle';c.textAlign='left';c.lineJoin='round';
      for(const [u,v] of [[10,-12],[-10-w,-12],[10,12],[-10-w,12]]){
        if(!clear(x+u-3,y+v-10,w+6,20))continue;
        c.strokeStyle='#101615e0';c.lineWidth=4;c.fillStyle='#ffe4ae';
        c.strokeText(label,x+u,y+v);c.fillText(label,x+u,y+v);break;
      }
    }
  }
  c.restore();
  return hits;
}
