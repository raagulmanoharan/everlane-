import { COUNTY } from "./county-config.js";
import { coastlinePoints } from "./county-coast.js";
import {traceHeadlandRoads} from './headland-routes.js';
import {HIGH_PASS} from './upland-passes.js';
import {AVENUE,avenueAt} from './crosstown.js';
import {mapPin,distanceLabel,routeGuide} from './route-guidance.js';
import {createRoutePlanner, traceRoute,roadLabel} from "./county-route-planner.js";
import "./county-map.css";

export function createCountyMap({ world, host, position, discovered, heading=()=>0 }) {
  const atlas = world.county,
    b = COUNTY.bounds,
    root = document.createElement("details");
  root.className = "county-map";
  root.innerHTML = `<summary>County map</summary><p>Mere County · ${(b.maxX - b.minX) / 1000} × ${(b.maxZ - b.minZ) / 1000} km</p><div class="county-map-controls"><button type="button" data-map="out" aria-label="Zoom out">−</button><button type="button" data-map="in" aria-label="Zoom in">+</button><button type="button" data-map="home">Whole county</button><button type="button" data-map="car">Your location</button><button type="button" data-map="clear" hidden>Clear route</button></div><p class="route-status" role="status"></p><canvas width="920" height="1000" tabindex="0" aria-label="County map. Scroll to zoom, drag or use arrow keys to pan. Click a road or press Enter to plan a drive to the centre." role="img"></canvas><p>Click a road or press Enter at map centre to plan a drive · Scroll to zoom · Drag to explore</p><p class="county-map-key">Gold: highway · White: local roads · Dashed: dirt tracks · Orange: roadworks</p>`;
  host.append(root);
  const canvas = root.querySelector("canvas"),
    c = canvas.getContext("2d"),
    cx = (b.minX + b.maxX) / 2,
    cz = (b.minZ + b.maxZ) / 2,
    base = Math.min(850 / (b.maxX - b.minX), 930 / (b.maxZ - b.minZ));
  let zoom = 1,
    centerX = cx,
    centerZ = cz,
    drag = null;
  const status = root.querySelector(".route-status");
  const clear = root.querySelector('[data-map="clear"]');
  let planner = null, destination = null, route = null, line = null;
  let proposal, guide, job, missed=0, lastQuery=-Infinity;
  const cue=document.createElement('output');
  cue.className='county-turn';cue.hidden=true;
  document.body.append(cue);
  function setRoute(target,result){
    proposal=null;destination=target;route=result;
    job=null;missed=0;guide=result?routeGuide(result):null;
    cue.hidden=true;clear.hidden=!target;
    line=null;
    if(result){
      line=new Path2D();
      traceRoute(line,result);
      status.textContent=distanceLabel(route.metres)+' to '+route.name;
    }else status.textContent='';
    draw();
  }
  function routeTo(target){
    if(!target)return setRoute(null,null);
    prepareGeometry();
    planner??=createRoutePlanner(atlas,paths);
    let hit=target;
    if(!target.section){
      const candidate=mapPin(planner,atlas,target,base*zoom);
      if(candidate.error){proposal=null;status.textContent=candidate.error;draw();return;}
      hit=candidate.hit;
      if(candidate.confirm&&!(proposal&&proposal.section===hit.section&&Math.abs(proposal.s-hit.s)<12)){
        proposal=hit;
        status.textContent=hit.section.name+' · '+Math.round(hit.offset)+' m away. Select again to confirm.';
        draw();return;
      }
    }
    const result=planner(position,hit);
    if(!result){proposal=null;status.textContent='No continuous route. Try another road.';draw();return;}
    setRoute(hit,result);
  }
  function update(hidden){
    if(!guide)return;
    cue.hidden=hidden;
    if(hidden)return;
    if(job){
      // Cooperatively resume Dijkstra without a full graph walk in a frame.
      const end=performance.now()+1;
      do{
        const step=job.next();
        if(step.done){
          if(step.value)setRoute(destination,step.value);
          else{job=null;missed=-15;cue.textContent='Return to the road';}
          break;
        }
      }while(performance.now()<end);
      return;
    }
    const now=performance.now();
    if(now-lastQuery<200)return;
    lastQuery=now;
    const next=guide(position);
    if(next.arrived){setRoute(null,null);return;}
    if(next.lost){
      if(++missed>=5){job=planner.search({...position},destination,90);cue.textContent='Finding another route…';}
      return;
    }
    missed=0;
    const text=next.arrow+'  '+distanceLabel(next.metres)+'   '+next.name;
    if(text!==cue.textContent)cue.textContent=text;
  }
  const project = (x, z) => [
    460 + (x - centerX) * base * zoom,
    500 - (z - centerZ) * base * zoom,
  ];
  let paths,land,trunk,relief,passMap,pass;
  const layers=new Map(),footprint=new Path2D();
  function shade(name){
    const img=new Image();
    img.onload=draw;img.src='/assets/crosstown/'+name+'.png';return img;
  }
  function prepareGeometry(){
    if(paths)return;
    const i=atlas.roads.get(HIGH_PASS.road);
    if(i){
      const k=(i.start+HIGH_PASS.index)*8;
      pass={x:atlas.points[k],z:atlas.points[k+2],h:atlas.points[k+1]};
    }
    paths=atlas.manifest.roads.map(r=>{
      const bounds=[Infinity,Infinity,-Infinity,-Infinity];
      for(let i=0;i<r.count;i++){
        const a=(r.start+i)*8,x=atlas.points[a],z=atlas.points[a+2];
        bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);
        bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);
      }
      if(r.urban&&!r.junction){
        const start=r.start*8,end=(r.start+r.count-1)*8;
        footprint.moveTo(atlas.points[start],-atlas.points[start+2]);
        footprint.lineTo(atlas.points[end],-atlas.points[end+2]);
      }
      return {r,bounds};
    });
    land=landShape();relief=shade('county');
    trunk=new Path2D();
    for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=64)
      z===COUNTY.trunk.minZ?trunk.moveTo(world.roadCenter(z),-z):trunk.lineTo(world.roadCenter(z),-z);
  }
  function roads(scale){
    const level=zoom<3?0:zoom<11?1:2;
    if(!layers.has(level)){
      const layer=Array.from({length:6},()=>new Path2D());
      for(const {r} of paths){
        if(r.junction||r.kind==='fork')continue;
        if(r.urban&&level<2&&r.kind!=='avenue'&&r.kind!=='highway')continue;
        if(r.urban&&!level&&r.kind!=='highway'&&r.kind!=='avenue')continue;
        if(!level&&r.kind==='avenue'&&!r.crosstown&&r.width<12)continue;
        const dirt=r.surface&&r.surface!=='asphalt';
        const path=layer[r.parent===AVENUE&&r.crosstown?5:r.kind==='highway'?4:r.kind==='avenue'?3:r.urban?0:dirt?1:2];
        // Survey vertices stay intact in the planner. At overview scale
        // a single segment represents dozens of subpixel samples.
        const step=level===2?2:level===1?5:12;
        for(let i=0;;i=Math.min(i+step,r.count-1)){
          const k=(r.start+i)*8;
          path[i?'lineTo':'moveTo'](atlas.points[k],-atlas.points[k+2]);
          if(i===r.count-1)break;
        }
      }
      if(level>0)for(const site of world.authored().all())traceHeadlandRoads(layer[2],site);
      layers.set(level,layer);
    }
    const colors=['#818983','#8e997c','#aeb9af','#dfd7be','#e9b970','#f3b979'];
    const widths=[Math.max(1.4,7.2*scale),.95,Math.max(level?1.65:1,scale*6),level?Math.max(2.1,scale*12):.8,3,level?5:2];
    for(const [i,path] of layers.get(level).entries()){
      c.strokeStyle=colors[i];c.lineWidth=widths[i]/scale;
      c.setLineDash(i===1?[4/scale,4/scale]:[]);
      c.stroke(path);
    }
  }
  function landShape() {
    const path = new Path2D();
    path.moveTo(b.maxX, -b.maxZ);
    for (const [x, z] of coastlinePoints(b.minZ, b.maxZ, 128))
      path.lineTo(x, -z);
    path.lineTo(b.maxX, -b.minZ);
    path.closePath();
    return path;
  }
  const label = (text, x, z, color = "#d0d1c2", size = 15) => {
    const p = project(x, z);
    if (p[0] < 20 || p[0] > 900 || p[1] < 20 || p[1] > 980) return;
    c.font = `${size}px sans-serif`;
    c.textAlign = "center";
    c.lineWidth = 4;
    c.strokeStyle = "#182326";
    c.strokeText(text, ...p);
    c.fillStyle = color;
    c.fillText(text, ...p);
  };
  function draw() {
    // The map lives in the pause menu. Do not allocate half a million path
    // vertices during game startup, or repaint it while the player drives.
    if (!root.open||document.body.dataset.uiState==='playing') return;
    prepareGeometry();
    const scale = base * zoom;
    c.fillStyle = "#122733";
    c.fillRect(0, 0, 920, 1000);
    c.save();
    c.translate(460 - centerX * scale, 500 + centerZ * scale);
    c.scale(scale, scale);
    c.fillStyle='#334639';c.fill(land);
    if(relief.naturalWidth)c.drawImage(relief,b.minX,-b.maxZ,b.maxX-b.minX,b.maxZ-b.minZ);
    if(pass&&zoom>6&&Math.abs(centerX-pass.x)<2560+460/scale&&Math.abs(centerZ-pass.z)<2560+500/scale){
      passMap??=shade('high-pass');
      if(passMap.naturalWidth)c.drawImage(passMap,pass.x-2560,-pass.z-2560,5120,5120);
    }
    for (const l of atlas.manifest.lakes) {
      c.fillStyle = "#193442";
      c.beginPath();
      c.ellipse(l.x, -l.z, l.rx, l.rz, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = "#6a7770";
    c.lineWidth = 1 / scale;
    c.stroke(land);
    c.strokeStyle = "#193442";
    c.lineCap = "round";
    for (const river of atlas.manifest.rivers || [])
      for (let i = 1; i < river.points.length; i++) {
        const a = river.points[i - 1],
          b = river.points[i];
        c.lineWidth = (a.width + b.width) / 2;
        c.beginPath();
        c.moveTo(a.x, -a.z);
        c.lineTo(b.x, -b.z);
        c.stroke();
      }
    c.lineJoin = "round";
    c.lineCap = "round";
    if(zoom<11){
      c.lineWidth=zoom<3?179:77;c.strokeStyle='#49544d';c.stroke(footprint);
    }else{
      c.fillStyle='#545e57';
      for(const lot of atlas.districts.within(centerX,centerZ,690/scale)){
        c.save();c.translate(lot.x,-lot.z);c.rotate(lot.angle);
        c.fillRect(-lot.width/2,-lot.depth/2,lot.width,lot.depth);c.restore();
      }
    }
    roads(scale);
    c.setLineDash([]);
    c.strokeStyle = "#b9c9be";
    c.lineWidth = 1.8 / scale;
    c.stroke(trunk);
    if (line) {
      c.strokeStyle = "#213638";
      c.lineWidth = 8 / scale;
      c.stroke(line);
      c.strokeStyle = "#92e6d4";
      c.lineWidth = 4 / scale;
      c.stroke(line);
    }
    c.restore();
    label("GREYWATER SEA", -37500, -31000, "#809da9", 18);
    for (const d of atlas.manifest.districts || [])
      label(
        d.name,
        d.x,
        d.z + d.rz * 0.2,
        "#d4d3bd",
        ["city", "village"].includes(d.kind) ? 17 : 14,
      );
    if(atlas.manifest.peninsula&&zoom>=2){
      label('Crescent Water',7090,-44860,'#b1d5e0',15);
      label('The Narrows',-32050,-10400,'#b1d5e0',15);
      if(zoom>=6){
        label('Eel Sound',-31760,-9250,'#b1d5e0',14);
        label('Saw Creek',-30300,-11020,'#b1d5e0',14);
        label('Otter Reach',7630,-45810,'#b1d5e0',14);
      }
    }
    for (const w of atlas.manifest.roadworks || []) {
      const p = w.path[Math.floor(w.path.length / 2)],
        [x, y] = project(p.x, p.z);
      c.fillStyle = "#d49a5c";
      c.beginPath();
      c.moveTo(x, y - 5);
      c.lineTo(x + 4, y + 4);
      c.lineTo(x - 4, y + 4);
      c.fill();
    }
    for (const id of discovered()) {
      const p = world.authored().plan(id);
      if (!p) continue;
      const [x, y] = project(p.x, p.z);
      c.fillStyle = "#e3c795";
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
      label(p.mapCode, p.x, p.z - 600 / zoom);
    }
    if(pass)label(zoom<6?'High Pass':'High Pass · '+Math.round(pass.h)+' m',pass.x,pass.z+24/scale,'#ffcb89',18);
    const hill=atlas.manifest.crosstown;
    if(hill&&zoom>=3){
      const a=avenueAt(atlas,505);
      label('Crosstown Hill',a.x,a.z+23/scale,'#ffd398',18);
      if(zoom>11){
        const used=new Set(),occupied=[];
        const textAt=(name,x,z,turn)=>{
          const [u,v]=project(x,z);
          if(u<71||u>849||v<78||v>863||occupied.some(([i,j,vertical])=>Math.abs(u-i)<(turn&&vertical?62:160)&&Math.abs(v-j)<126))return;
          c.save();c.translate(u,v);if(turn)c.rotate(-Math.PI/2);
          c.textAlign='center';c.font='bold 15px sans-serif';c.lineWidth=4;c.strokeStyle='#283335';c.fillStyle='#e6ddc4';
          c.strokeText(name,0,0);c.fillText(name,0,0);c.restore();occupied.push([u,v,turn]);
        };
        for(const p of hill.centres){
          if(p.side>0)continue;
          textAt(p.street,p.x+16/scale,p.z-118/scale,true);
        }
        label('Loading yard',hill.works.x,hill.works.z-48-40/scale,'#c4d9ce',14);
        label('Water tower',hill.pump.x,hill.pump.z+28+19/scale,'#c4d9ce',14);
        for(const {r,bounds:q} of paths){
          if(!r.urban||r.crosstown||r.junction||used.has(r.parent)||r.length<90)continue;
          const x=(q[0]+q[2])/2,z=(q[1]+q[3])/2;
          if(Math.abs(x-centerX)*scale>390||Math.abs(z-centerZ)*scale>370||Math.abs(z+21400)<190&&Math.abs(x+7800)<780)continue;
          used.add(r.parent);
          textAt(roadLabel(r),x,z+10/scale,q[3]-q[1]>q[2]-q[0]);
        }
      }
    }
    if(proposal){
      const p=project(proposal.x,proposal.z);
      c.strokeStyle='#ffe3ab';c.lineWidth=3;c.beginPath();c.arc(...p,11,0,Math.PI*2);c.stroke();
    }
    if (route) {
      const [x, y] = project(route.x, route.z);
      c.fillStyle = "#92e6d4";
      c.strokeStyle = "#142329";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    const [x, y] = project(position.x, position.z);
    c.fillStyle = "#fff5d7";
    c.strokeStyle = "#b38c50";
    c.lineWidth = 2;
    c.beginPath();
    c.save();c.translate(x,y);c.rotate(heading());
    c.moveTo(0,-13);c.lineTo(-8,10);c.lineTo(0,6);c.lineTo(8,10);c.closePath();
    c.fill();c.stroke();c.restore();
    c.fillStyle = "#142329";
    c.fillRect(0, 960, 920, 40);
    c.fillStyle = "#c2c7bd";
    c.font = "16px sans-serif";
    c.textAlign = "left";
    c.fillText("N ↑", 24, 985);
    const km = zoom < 2 ? 10 : zoom < 5 ? 5 : zoom < 12 ? 2 : zoom<25?1:zoom<45?.5:.25,
      bar = km * 1000 * scale;
    c.fillRect(890 - bar, 977, bar, 2);
    c.textAlign = "right";
    c.fillText(km>=1?`${km} km`:`${km*1000} m`, 890, 971);
  }
  function changeZoom(next, px = 460, py = 500) {
    const old = base * zoom,
      x = centerX + (px - 460) / old,
      z = centerZ - (py - 500) / old;
    zoom = Math.max(1, Math.min(60, next));
    centerX = x - (px - 460) / (base * zoom);
    centerZ = z + (py - 500) / (base * zoom);
    draw();
  }
  function coords(e) {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 920) / r.width,
      ((e.clientY - r.top) * 1000) / r.height,
    ];
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      changeZoom(zoom * Math.exp(-e.deltaY * 0.0015), ...coords(e));
    },
    { passive: false },
  );
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag = {point:coords(e), x:e.clientX, y:e.clientY, moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = coords(e);
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    centerX -= (p[0] - drag.point[0]) / (base * zoom);
    centerZ += (p[1] - drag.point[1]) / (base * zoom);
    drag.point = p;
    draw();
  });
  canvas.addEventListener("pointerup", e => {
    if (drag && !drag.moved) {
      const [x,y] = coords(e);
      if (y < 960) routeTo({x:centerX + (x-460)/(base*zoom), z:centerZ - (y-500)/(base*zoom)});
    }
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      routeTo({x:centerX, z:centerZ});
    } else if (["+", "=", "-"].includes(e.key)) {
      e.preventDefault();
      changeZoom(zoom * (e.key === "-" ? 0.7 : 1.4));
    } else if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      centerX +=
        (({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0) * 90) / (base * zoom);
      centerZ +=
        (({ ArrowUp: 1, ArrowDown: -1 }[e.key] || 0) * 90) / (base * zoom);
      draw();
    }
  });
  root.querySelector(".county-map-controls").addEventListener("click", (e) => {
    const action = e.target.dataset.map;
    if (action === "clear") routeTo(null);
    if (action === "in") changeZoom(zoom * 1.7);
    if (action === "out") changeZoom(zoom / 1.7);
    if (action === "home") {
      zoom = 1;
      centerX = cx;
      centerZ = cz;
      draw();
    }
    if (action === "car") {
      centerX = position.x;
      centerZ = position.z;
      zoom = 24;
      draw();
    }
  });
  root.addEventListener("toggle", () => {
    if (root.open) routeTo(destination);
  });
  const observer = new MutationObserver(() => {
    // A details element retains its open state behind the game. Do not run a
    // graph search or redraw the chart on the frame that resumes driving.
    if (root.open && document.body.dataset.uiState === "paused") routeTo(destination);
  });
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-ui-state"],
  });
  return {
    draw,update,
    dispose() {
      observer.disconnect();
      cue.remove();root.remove();
    },
  };
}
