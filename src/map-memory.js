import {northing,project,unproject} from './map-projection.js';
import {firstOverlap,traceStations} from './county-route-planner.js';
import {COUNTY} from './county-config.js';

// The highway's stations are signed world z rather than path distance.
function traceHighway(pen,world,lo,hi,step){
  pen.moveTo(world.roadCenter(lo),-lo,world.roadHeight(lo));
  for(let z=(Math.floor(lo/step)+1)*step;z<hi;z+=step){
    pen.lineTo(world.roadCenter(z),-z,world.roadHeight(z));
  }
  pen.lineTo(world.roadCenter(hi),-hi,world.roadHeight(hi));
}

// Cache only the local survey. The knowledge intervals can change frequently
// while driving, but the spatial query only changes every 120 m. Keep separate
// runs of the same road separate when a long loop doubles back through here.
export function createLocalMemory(world,paths,knowledge,reach){
  const atlas=world.county;
  let centreX,centreZ;
  const runs=[];
  function locate(x,z){
    centreX=x;centreZ=z;runs.length=0;
    let run;
    for(const {edge,index} of atlas.surfacesNear(x,z,reach).sort((a,b)=>a.index-b.index)){
      const i=index*8;
      if(run?.id===edge&&run.end===i)run.end=i+8;
      else{
        run={id:edge,points:atlas.points,start:i,end:i+8};
        runs.push(run);
      }
    }
    for(const {r,points,bounds:[x0,z0,x1,z1]} of paths){
      if(x0>x+reach||x1<x-reach||z0>z+reach||z1<z-reach)continue;
      runs.push({id:r.id,points,start:0,end:points.length-8});
    }
    runs.push({id:'trunk',min:Math.max(z-reach,COUNTY.trunk.minZ),
      max:Math.min(z+reach,COUNTY.trunk.maxZ)});
    for(const run of runs){
      run.cache=[];
      if(run.points){
        run.min=run.points[run.start+3];
        run.max=run.points[run.end+3];
      }
    }
  }
  return function trace(x,z,stroke){
    if(x!==centreX||z!==centreZ)locate(x,z);
    for(const {id,points,start,end,min,max,cache} of runs){
      let used=0,lastEnd;
      const ranges=knowledge.ranges(id);
      for(let i=firstOverlap(ranges,min);i<ranges.length;i++){
        const [lo,hi,weight]=ranges[i];
        if(lo>=max)break;
        const a=Math.max(min,lo),b=Math.min(max,hi);
        if(!(weight>0)||b<=a)continue;
        // Retain unaffected strokes. In particular, fading a hint only
        // changes its opacity and never needs new path geometry.
        if(cache[used]?.a!==a||cache[used].b!==b){
          const pen=stroke();
          if(id==='trunk')traceHighway(pen,world,a,b,COUNTY.trunk.step);
          else traceStations(pen,points,start,end,a,b);
          cache[used]={a,b,pen};
        }
        // A new discovery moves the seam between driven and preview ink
        // through the car. Highlight the whole connected stretch, keeping
        // its individual weights and stopping at every unseen gap.
        cache[used++].pen.end(weight,lastEnd===a);
        lastEnd=b;
      }
      cache.length=used;
    }
  };
}

// Interpolate each row, transposing for the second pass. The atlas uses
// the same clamped cubic between its own height samples. A missing value
// represents water and must never become a contour spanning the shore.
function interpolateRows(values,cols,rows){
  const out=new Float32Array((cols*3+1)*(rows+1));
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const source=j*(cols+1)+i,target=i*3*(rows+1)+j;
    const b=values[source],c=values[source+1];
    out[target]=b;
    if(i===cols)continue;
    const a=i&&Number.isFinite(values[source-1])?values[source-1]:b;
    const d=i+1<cols&&Number.isFinite(values[source+2])?values[source+2]:c;
    for(let k=1;k<3;k++){
      const t=k/3;
      const h=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
      out[target+k*(rows+1)]=Math.min(Math.max(b,c),Math.max(Math.min(b,c),h));
    }
  }
  return out;
}

// The overview plate is too coarse at the first bend. Trace local contours
// from the playable height field, under the same wash as the relief. Bound
// the work to 825 soundings on a changed local view, none at regional scale.
function localContours(atlas,view,story){
  const {scale,width,height}=view;
  if(scale<(story ? .042 : .28)||!atlas.terrainAt)return;
  const nx=32,ny=24;
  const grid=new Float32Array((nx+1)*(ny+1));
  let low=Infinity,high=-Infinity;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const {x,z}=unproject(view,i*width/nx,j*height/ny);
    const h=atlas.waterLevelAt(x,z)===null?atlas.terrainAt(x,z):NaN;
    grid[j*(nx+1)+i]=h;
    if(Number.isFinite(h)){low=Math.min(low,h);high=Math.max(high,h);}
  }
  const cols=3*nx,rows=3*ny,dx=width/cols,dy=height/rows;
  const samples=interpolateRows(interpolateRows(grid,nx,ny),ny,cols);
  const step=Math.max(5,5*Math.round((high-low)/120));
  const fine=new Path2D(),major=new Path2D();
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*(cols+1)+i,x=i*dx,y=j*dy;
    const a=samples[k],b=samples[k+1],c=samples[k+cols+2],d=samples[k+cols+1];
    const begin=Math.floor(Math.min(a,b,c,d)/step)+1,end=Math.floor(Math.max(a,b,c,d)/step);
    for(let n=begin;n<=end;n++){
      const h=n*step,path=n%4?fine:major;
      let pair=false;
      function cross(u,v){
        if(pair)path.lineTo(u,v);else path.moveTo(u,v);
        pair=!pair;
      }
      if((a<h)!==(b<h))cross(x+dx*(h-a)/(b-a),y);
      if((b<h)!==(c<h))cross(x+dx,y+dy*(h-b)/(c-b));
      if((c<h)!==(d<h))cross(x+dx*(h-d)/(c-d),y+dy);
      if((d<h)!==(a<h))cross(x,y+dy*(h-a)/(d-a));
    }
  }
  return {fine,major,strength:Math.min(1,scale/.14)};
}

// Ink is built only while the map is open, from remembered station ranges.
// A 1/4-size alpha matte lets the real relief show through around the roads.
// No marks, models or untravelled road names are baked into that texture.
export function createMemoryChart(world,paths,knowledge){
  const atlas=world.county,approaches=new Map(paths.map(path=>[path.r.id,path]));
  const mask=document.createElement('canvas');
  let ink,revision,bounds,frame,opacity,occupiedRoads;
  function prepare(view,places){
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    function include(x,z){
      const h=northing(view,x,z);
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minZ=Math.min(minZ,h);maxZ=Math.max(maxZ,h);
      return -h;
    }
    ink=new Map();
    // At regional scale the survey is often several stations per pixel.
    // Decimate only inside each known run, keeping both exact end points.
    // The broad, quarter-size relief wash needs far fewer vertices.
    let stroke,ax,ay,bx,by,ex,ey,started=false;
    const pen={
      moveTo(x,y){
        started=true;
        ax=bx=ex=x;ay=by=ey=include(x,-y);
        stroke.road.moveTo(x,ey);stroke.wash.moveTo(x,ey);
      },
      lineTo(x,y){
        ex=x;ey=include(x,-y);
        const step=Math.max(maxX-minX,maxZ-minZ)/2400;
        if((ax-x)**2+(ay-ey)**2>=step*step)stroke.road.lineTo(ax=x,ay=ey);
        if((bx-x)**2+(by-ey)**2>=step*step*64)stroke.wash.lineTo(bx=x,by=ey);
      },
      end(){
        if(!started)return;
        started=false;
        if(ax!==ex||ay!==ey)stroke.road.lineTo(ex,ey);
        if(bx!==ex||by!==ey)stroke.wash.lineTo(ex,ey);
      }
    };
    for(const [id,ranges] of knowledge.roads()){
      const approach=approaches.get(id),r=approach?.r||atlas.roads.get(id);
      for(const [a,b,weight] of ranges){
        if(!(weight>0)||b<=a)continue;
        if(!ink.has(weight))ink.set(weight,{weight,road:new Path2D(),wash:new Path2D()});
        stroke=ink.get(weight);
        if(id==='trunk'){
          traceHighway(pen,world,a,b,24);
        }else if(r){
          traceStations(pen,approach?.points||atlas.points,r.start*8,(r.start+r.count-1)*8,a,b);
        }
        pen.end();
      }
    }
    for(const p of places)include(p.x,p.z);
    if(knowledge.sourceOpacity>0)for(const p of knowledge.hints())include(p.x,p.z);
    bounds={minX,maxX,minZ,maxZ};
    revision=knowledge.revision;opacity=knowledge.sourceOpacity;frame=null;
  }
  function layout(view,position,places){
    const next=knowledge.sourceOpacity;
    let fading=false;
    if(!ink||revision!==knowledge.revision)prepare(view,places);
    else if(opacity!==next){
      // At full strength personal and recalled previews can share a stroke.
      // At zero the bounds may shrink. Between those endpoints the ranges
      // are already separated, so only the source-only strength can change.
      const preview=knowledge.previewWeight;
      if(preview>0&&opacity>0&&opacity<1&&next>0&&next<1){
        for(const layer of ink.values())if(layer.weight<preview)layer.weight=preview*next;
        opacity=next;fading=true;
      }else prepare(view,places);
    }
    const {width,height}=view;
    const same=frame&&frame.width===width&&frame.height===height&&frame.px===position.x&&frame.pz===position.z;
    if(same&&!fading){
      Object.assign(view,frame.camera);return;
    }
    const x=position.x,z=northing(view,x,position.z);
    const left=Math.min(x,bounds.minX),right=Math.max(x,bounds.maxX);
    const top=Math.max(z,bounds.maxZ),bottom=Math.min(z,bounds.minZ);
    const w=Math.max(1600,(right-left)*1.22),h=Math.max(1140,(top-bottom)*1.28);
    const foot=places.length&&!knowledge.storyMap?Math.min(58,height*.14):0;
    const scale=Math.min(width/w,(height-foot)/(h*.59));
    const tilt=Math.min(.88,(height-foot)/(h*scale));
    const camera={scale,tilt,x:(left+right)/2,z:(top+bottom)/2-foot/(2*scale*tilt)};
    Object.assign(view,camera);
    if(!same)frame={width,height,camera,px:x,pz:position.z,contours:localContours(atlas,view,knowledge.storyMap)};
    const mw=Math.ceil(width/4),mh=Math.ceil(height/4);
    if(mask.width!==mw)mask.width=mw;
    if(mask.height!==mh)mask.height=mh;
    const m=mask.getContext('2d',{willReadFrequently:true});
    const radius=Math.min(height*.30,Math.max(42,scale*920));
    m.setTransform(mw/width,0,0,mh/height,0,0);m.clearRect(0,0,width,height);
    m.globalAlpha=1;m.lineCap=m.lineJoin='round';
    m.save();
    m.translate(width*.5,height*.5);m.scale(scale,scale*tilt);m.translate(-view.x,view.z);
    // Reuse this small canvas to test caption positions. Sample the road
    // ink once when the framing changes, never on hover or focus changes.
    if(!same)occupiedRoads=null;
    if(!same&&(places.length||opacity>0&&knowledge.hints().length)){
      m.lineWidth=5/scale;
      for(const {road} of ink.values())m.stroke(road);
      occupiedRoads=m.getImageData(0,0,mask.width,mask.height).data;
      m.save();m.resetTransform();m.clearRect(0,0,mask.width,mask.height);m.restore();
    }
    // A single soft stroke per distinct strength, regardless of trip length.
    m.filter='blur('+radius*.11+'px)';
    m.lineWidth=2*radius/scale;
    for(const {weight,wash} of ink.values()){m.globalAlpha=Math.min(1,weight*1.35);m.stroke(wash);}
    m.restore();
    function wash(p,amount){
      const [u,v]=project(view,p.x,p.z),r=radius*2;
      const fade=m.createRadialGradient(u,v,0,u,v,r);
      fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
      m.fillStyle=fade;m.globalAlpha=amount;m.fillRect(u-r,v-r,r*2,r*2);
    }
    wash(position,1);
    for(const place of places)wash(place,.55*(!knowledge.storyMap||place.personal||knowledge.visited(place.id)?1:opacity));
    if(opacity>0)for(const region of knowledge.hints())wash(region,.66*opacity);
  }
  function draw(c,view,transform,route,lineScale){
    const {width,height,scale}=view;
    c.save();
    if(frame.contours){
      c.globalAlpha=frame.contours.strength;
      c.lineCap='round';c.lineWidth=.9;c.strokeStyle='#d2d6aa38';c.stroke(frame.contours.fine);
      c.lineWidth=1.1;c.strokeStyle='#d2d6aa59';c.stroke(frame.contours.major);
      c.globalAlpha=1;
    }
    c.globalCompositeOperation='destination-in';
    c.drawImage(mask,0,0,width,height);
    c.globalCompositeOperation='destination-over';
    const fog=c.createLinearGradient(0,0,width*.25,height);
    fog.addColorStop(0,'#263638');fog.addColorStop(.64,'#202d2f');fog.addColorStop(1,'#162328');
    c.fillStyle=fog;c.fillRect(0,0,width,height);
    c.globalCompositeOperation='source-over';
    transform();
    for(const {weight,road:path} of ink.values()){
      const width=(weight>.8?1.65:1.22)+Math.min(1.1,scale*3);
      c.globalAlpha=weight*(route?.6:1);
      c.strokeStyle='#11201eaf';c.lineWidth=(width+2.3)/lineScale;c.stroke(path);
      c.strokeStyle='#f3e7c9';c.lineWidth=width/lineScale;c.stroke(path);
    }
    c.restore();
  }
  function captions(c,view,position,places,selected,hits){
    const {width,height}=view,small=width<990||height<440;
    const [px,py]=project(view,position.x,position.z);
    const occupied=[[px-52,py-47,px+52,py+40]];
    if(!knowledge.storyMap)occupied.push([0,height-(small?58:80),small?360:470,height]);
    if(!small)occupied.push([width-150,height-108,width,height]);
    for(const p of places){
      if(!p.personal&&!knowledge.visited(p.id))continue;
      const [u,v]=project(view,p.x,p.z);
      occupied.push([u-5,v-5,u+5,v+5]);
    }
    const safe=(x,y,w)=>x-w>4&&x+w<width-4&&y>12&&y<height-14&&
      occupied.every(([l,t,r,b])=>x+w<l||x-w>r||y+13<t||y-13>b);
    function placeLabel(a,candidates){
      let best,score=Infinity;
      const sx=mask.width/width,sy=mask.height/height;
      for(const [x,y] of candidates){
        if(!safe(x,y,a))continue;
        let overlap=0;
        const left=Math.floor((x-a)*sx),right=(x+a)*sx,bottom=(y+10)*sy;
        for(let j=Math.floor((y-10)*sy);j<bottom;j++)
          for(let i=left;i<right;i++)overlap+=occupiedRoads[(j*mask.width+i)*4+3];
        if(overlap<score){score=overlap;best=[x,y];}
        if(!overlap)break;
      }
      if(best)occupied.push([best[0]-a,best[1]-13,best[0]+a,best[1]+13]);
      return best;
    }
    c.save();c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';
    c.font='500 '+(small?15:19)+'px EverwildDisplay, Georgia, serif';
    // Reserve the car and the selected caption first. No dots for an
    // unvisited place, and its type alone never grants route permission.
    // One overheard fragment at a time. The nearest story place speaks
    // first. Inspecting another name never calls the route planner.
    let echo=null,bestEcho=3200;
    // Hover changes the phrase, never the placement of the type beneath it.
    const order=knowledge.storyMap?places:[...places].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
    for(const p of order){
      const [u,v]=project(view,p.x,p.z),hot=p.id===selected;
      const visited=p.personal||knowledge.visited(p.id),a=c.measureText(p.name).width*.5+5;
      if(knowledge.storyMap&&!visited&&!opacity)continue;
      if(visited&&!knowledge.storyMap){
        hits.push({place:p,x:u,y:v,a:16,d:16});
        c.fillStyle=hot?'#fac776':'#eee4cb';c.strokeStyle='#1b2423';c.lineWidth=1.6;
        c.beginPath();c.arc(u,v,hot?4.2:3.3,0,Math.PI*2);c.fill();c.stroke();
      }
      const side=u<width/2?-1:1;
      const choices=[[u+side*(a+12),v],[u-side*(a+12),v],[u,v-21],[u,v+21],
        [u+side*(a+12),v-17],[u+side*(a+12),v+17],[u,v-31],[u,v+31]];
      if(visited&&view.scale>.07){
        const gap=small?33:52;
        choices.push([u+side*(a+gap),v],[u-side*(a+gap),v]);
      }
      // The driver's badge can otherwise suppress the field as soon as
      // someone parks. Leave room either side for a short remembered line.
      if(knowledge.storyMap){
        for(const d of [side,-side]){
          const x=u+d*(a+14);
          for(const dy of [-33,33,-58,58])choices.push([x,v+dy]);
          choices.push([u+d*(a+59),v]);
        }
      }
      if((hot&&!knowledge.storyMap)||Math.hypot(px-u,py-v)<55)choices.push([u,v+57],[u,v-61]);
      const label=placeLabel(a,choices);
      if(!label)continue;
      const [x,y]=label;
      const dx=Math.sign(x-u)*Math.max(0,Math.abs(x-u)-a),dy=y-v;
      const gap=Math.hypot(dx,dy);
      if(visited&&gap>32&&!knowledge.storyMap){
        c.strokeStyle='#efdfb980';c.lineWidth=1;c.beginPath();
        c.moveTo(u+dx*7/gap,v+dy*7/gap);c.lineTo(u+dx*(1-10/gap),v+dy*(1-10/gap));c.stroke();
      }
      if(knowledge.storyMap&&!visited)c.globalAlpha=opacity;
      c.strokeStyle='#152220ce';c.lineWidth=3.7;c.strokeText(p.name,x,y);
      c.fillStyle=hot?'#ffe2ad':visited?'#f6edd7':'#d9dbce';
      c.fillText(p.name,x,y);
      if(knowledge.storyMap){
        c.globalAlpha=1;
        if(p.echo){
          hits.push({place:p,x,y,a,d:14});
          // The paper itself suggests interaction. No persistent prompt
          // or marker, and only names with something to recall are tagged.
          c.fillStyle='#efd6a6';c.globalAlpha=.42*opacity;
          c.fillRect(x-a+5,y+(small?9:11),2*a-10,1);
          c.globalAlpha=1;
          const distance=hot?-1:Math.hypot(position.x-p.x,position.z-p.z);
          if(distance<bestEcho){echo={x,y,text:p.echo,personal:p.personal,name:p.name,visited};bestEcho=distance;}
        }
      }
      else if(visited)hits.push({place:p,x,y,a,d:14});
    }
    if(echo&&opacity>0){
      // The closest phrase and an explicitly inspected phrase have
      // the same accent, even in the tightly spaced upland settlement.
      c.globalAlpha=echo.visited?1:opacity;
      c.fillStyle='#ffe2ad';c.fillText(echo.name,echo.x,echo.y);
      c.globalAlpha=1;
      c.font='italic '+(small?13:16)+'px Georgia, serif';
      const a=c.measureText(echo.text).width*.5+5;
      const x=Math.max(a+6,Math.min(width-a-6,echo.x));
      const label=placeLabel(a,[[x,echo.y+28],[x,echo.y-28],
        [x+32,echo.y+28],[x-32,echo.y+28],[x+32,echo.y-28],[x-32,echo.y-28]]);
      if(label){
        // Hold the driver's own returning thought for longer than the
        // borrowed lettering. All interview words still go at blackout.
        c.globalAlpha=(echo.personal?Math.min(1,opacity*4):opacity)*.94;
        c.lineWidth=3;c.strokeStyle='#132120df';c.strokeText(echo.text,...label);
        c.fillStyle='#e9d6a9';c.fillText(echo.text,...label);
        c.globalAlpha=1;
      }
    }
    // A recalled district has no exact pin or hit box. Let its lettering
    // thin from one side with the relief, leaving personal names intact.
    if(opacity>0){
      c.font='500 '+(small?14:18)+'px EverwildDisplay, Georgia, serif';
      for(const {x,z,label} of knowledge.hints()){
        if(!label)continue;
        const [u,v]=project(view,x,z);
        const a=c.measureText(label).width*.5+5;
        const cx=Math.min(width-a-8,Math.max(a+8,u));
        const options=[[cx,v-28],[cx,v+28],[cx,v-46],[cx,v+46]];
        if(knowledge.storyMap){
          // The car can be level with the trees when the line ends. Fit
          // the house to the left of the lane even with a quote above town.
          options.unshift([u-a-22,v-31],[u-a-22,v-59],[u-a-52,v-31],
            [u-a-57,v-61],[u-a-65,v+32],[u-a-62,v+61]);
          options.push([u+a+60,v-31],[u+a+60,v+31]);
        }
        const at=placeLabel(a,options);
        if(!at)continue;
        const fade=c.createLinearGradient(at[0]-a,at[1],at[0]+a,at[1]);
        fade.addColorStop(Math.max(0,opacity*1.35-.35),'#ece6d5');
        fade.addColorStop(Math.min(1,opacity*1.35),'#ece6d500');
        c.fillStyle=fade;c.globalAlpha=opacity*.85;
        c.fillText(label,...at);
      }
    }
    c.restore();
  }
  return {layout,draw,captions};
}
