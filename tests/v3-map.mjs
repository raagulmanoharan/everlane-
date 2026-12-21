import assert from 'node:assert/strict';
import {createDrivingMap,createMapChart} from '../src/map-chart.js';
import {mapRoads} from '../src/map-roads.js';
import {project,unproject} from '../src/map-projection.js';

// Record the paths actually sent to the canvas. Two parallel roads lie on
// different levels, and an engineered approach is outside the atlas index.
const images=[];
let paths=0,queries=0,enumerations=0;
globalThis.devicePixelRatio=1;
globalThis.Path2D=class {
  runs=[];
  constructor(){paths++;}
  moveTo(x,y){this.runs.push([[x,-y]]);}
  lineTo(x,y){this.runs.at(-1).push([x,-y]);}
  addPath(p){this.runs.push(...p.runs);}
};
globalThis.Image=class {set src(v){images.push(v);}};
function canvas(){
  const noop=()=>{},gradient=()=>({addColorStop:noop});
  const strokes=[],fills=[];
  const ctx={
    clearRect:noop,fillRect:noop,save:noop,restore:noop,translate:noop,scale:noop,
    rotate:noop,beginPath:noop,arc:noop,moveTo:noop,lineTo:noop,closePath:noop,
    fill(){fills.push(this.fillStyle);},drawImage:noop,setTransform:noop,
    createRadialGradient:gradient,createLinearGradient:gradient,
    stroke(p){if(p)strokes.push({runs:p.runs,alpha:this.globalAlpha,color:this.strokeStyle});}
  };
  return {strokes,fills,getContext:()=>ctx};
}
globalThis.document={createElement:canvas};
const samples=(x,y)=>[0,50,100].flatMap(z=>[x,y,z,z,0,0,0,0]);
const deck={id:'deck',start:0,count:3},lower={id:'lower',start:3,count:3};
const atlas={
  manifest:{get roads(){assert.fail('Scanning the entire county');}},
  points:new Float32Array([...samples(0,20),...samples(2,-10)]),
  roads:new Map([[deck.id,deck],[lower.id,lower]]),
  surfacesNear(x,z,reach){
    queries++;assert(reach<400);
    return [{edge:'deck',index:1},{edge:'lower',index:3},{edge:'deck',index:0}];
  }
};
const world={county:atlas,roadCenter:()=>-40,roadHeight:()=>8};
const approaches=mapRoads(atlas,[],true);
approaches.push({r:{id:'site/main',start:0,count:3},
  points:new Float64Array(samples(30,20)),bounds:[30,0,30,100]});
const remembered=new Map([
  ['deck',[[6,24,1],[37,69,.68]]],
  ['site/main',[[8,39,1]]],
  ['trunk',[[-18,-7,1]]]
]);
const knowledge={
  revision:0,sourceOpacity:1,previewWeight:.68,hints:()=>[],level:()=>0,
  ranges:id=>remembered.get(id)??[],
  roads(){enumerations++;return remembered;}
};
const mini=canvas(),chart=canvas(),position={x:0,y:20,z:12};
const drawMini=createDrivingMap(mini,world,approaches,knowledge);
const paintMini=(now=0)=>{
  mini.strokes.length=0;
  drawMini(position,0,null,now);
};
paintMini();
assert.deepEqual(images,[],'The minimap must not preload relief');
assert.equal(queries,1);
assert.equal(enumerations,0,'The minimap must not walk accumulated history');
const drawChart=createMapChart(world,approaches,()=>{},knowledge);
assert(!images.some(n=>n.includes('landmarks')),'The full landmark plate would reveal hidden sites');
const view={width:1280,height:760,angle:0,regional:true};
const paintChart=()=>{
  chart.strokes.length=0;
  assert.deepEqual(drawChart(chart,view,{position,places:[],heading:null}),[]);
};
paintChart();
function extents(canvas){
  const runs=new Set();
  for(const {runs:lines,alpha} of canvas.strokes){
    for(const line of lines)runs.add([line[0][0],line[0][1],line.at(-1)[1],alpha].join('/'));
  }
  return [...runs].sort();
}
assert.deepEqual(extents(chart),['0/6/24/1','0/37/69/0.68','30/8/39/1','-40/-18/-7/1'].sort());
assert.deepEqual(extents(mini),extents(chart),'No parallel road, connecting chord or unobserved endpoint');
const firstView={...view},initialPaths=paths;
paintChart();paintMini(300);
assert.equal(mini.strokes.length,0,'Stationary minimap should not repaint');
assert.equal(enumerations,1);
assert.equal(paths,initialPaths);
assert.deepEqual(view,firstView);

remembered.get('deck')[1]=[37,81,.68];knowledge.revision++;
paintMini(400);
assert.equal(paths,initialPaths+1,'Rebuild just the extended stroke');
assert.equal(queries,1,'Reuse the spatial lookup');
paintChart();
assert.deepEqual(extents(mini),extents(chart));
const beforeFade=paths;
remembered.get('deck')[1][2]=.34;knowledge.sourceOpacity=.5;
paintMini(500);
assert.equal(paths,beforeFade,'Fading changes opacity without creating new paths');
paintChart();
assert.deepEqual(extents(mini),extents(chart));
assert(extents(mini).includes('0/37/81/0.34'));
const fadePaths=paths,fadeReads=enumerations;
knowledge.sourceOpacity=.25;
remembered.get('deck')[1][2]=.17;
paintMini(550);paintChart();
assert.deepEqual(extents(mini),extents(chart));
assert(extents(mini).includes('0/37/81/0.17'));
assert.equal(paths,fadePaths,'Intermediate fading reuses both map and minimap strokes');
assert.equal(enumerations,fadeReads,'No history walk for an intermediate fade');
remembered.get('deck').pop();knowledge.sourceOpacity=0;
paintMini(600);paintChart();
assert.deepEqual(extents(mini),extents(chart));
assert.deepEqual(extents(chart),['0/6/24/1','30/8/39/1','-40/-18/-7/1'].sort());

// A stale unrestricted route and a full catalogue must be rejected at
// the rendering boundary, before either can expand the viewport or draw.
const priorView={...view},priorInk=extents(chart);
const unrestricted={x:6000,z:6000,legs:[{arc:{section:{points:atlas.points,start:24,end:40}},
  from:{x:2,y:-10,z:0,s:0},to:{x:2,y:-10,z:100,s:100}}]};
chart.strokes.length=0;
const unknown={id:'hidden',name:'Hidden',site:true,x:6000,z:6000};
assert.deepEqual(drawChart(chart,view,{position,places:[unknown],heading:null,route:unrestricted}),[]);
assert.deepEqual(view,priorView);
assert.deepEqual(extents(chart),priorInk);
mini.strokes.length=0;
drawMini(position,0,unrestricted,700);
assert.equal(mini.strokes.length,0,'An unrelated route cannot trigger a redraw');

let samplesRead=0;
atlas.waterLevelAt=x=>x<-150?0:null;
atlas.terrainAt=(x,z)=>{samplesRead++;return x*.03+z*.08;};
view.width=1270;paintChart();
const contours=chart.strokes.filter(s=>s.color.startsWith('#d2d6aa'));
assert(contours.some(s=>s.runs.length>0));
assert(samplesRead>0&&samplesRead<=825);
const sampled=samplesRead;
paintChart();
assert.equal(samplesRead,sampled,'Only sample terrain once per local view');

// A later drive must fit the expanded known extent, including on a narrow
// display, without changing the car or the projected target under a tap.
position.x=6100;position.z=3400;
paintMini(700);paintChart();
assert.equal(queries,2);
assert(view.scale<firstView.scale);
assert.equal(samplesRead,sampled,'No terrain polling on regional views');
for(const [width,height] of [[1440,837],[844,344]]){
  Object.assign(view,{width,height});paintChart();
  for(const {x,z} of [position,{x:0,z:12},{x:-40,z:-18},{x:30,z:39}]){
    const [u,v]=project(view,x,z);
    assert(u>0&&v>0&&u<width&&v<height);
    const hit=unproject(view,u,v);
    assert(Math.hypot(x-hit.x,z-hit.z)<1e-6);
  }
}
// A 60 km fragmented highway history should only read the few dozen
// intervals around the driver. The local map uses the signed z stations.
let inspected=0;
const intervals=new Proxy(Array.from({length:6000},(_,i)=>[-60000+i*10,-59999+i*10,1]),{
  get(list,key){if(typeof key==='string'&&Number.isInteger(Number(key)))inspected++;return list[key];}
});
remembered.set('trunk',intervals);knowledge.revision++;
position.x=-40;position.z=-100;
paintMini(1000);
assert(extents(mini).includes('-40/-100/-99/1'));
assert(inspected<100,'The minimap should skip distant road intervals');

// The car repeatedly crosses the moving driven/preview boundary between
// discovery samples. Both sides must stay lit, stopping at a real gap.
remembered.clear();
position.x=0;
for(const [i,z] of [20,20.6,21.3,22,22.6,23.3].entries()){
  const seam=i<3?21:23;
  if(i%3===0){
    remembered.set('deck',[[5,seam,1],[seam,70,.68],[75,95,1]]);
    knowledge.revision++;
  }
  position.z=z;paintMini(1100+i*50);
  const bright=mini.strokes.filter(s=>s.color==='rgba(249,250,245,.78)');
  assert.deepEqual(extents({strokes:bright}),['0/5/'+seam+'/1','0/'+seam+'/70/0.68'].sort());
}
const hint={x:0,z:380};
const selected={knowledge,legs:[{arc:{section:{id:'deck',points:atlas.points,start:0,end:16}},
  from:{s:23},to:{s:70}}]};
const hintAt=(now,hint,route=null)=>{
  mini.fills.length=mini.strokes.length=0;
  drawMini(position,0,route,now,null,hint);
  return mini.fills.includes('#ffcc7e');
};
const pathCount=paths;
assert(hintAt(1400,hint),'An approaching offer should nudge a stationary player');
assert(!hintAt(1500,{...hint})&&!mini.strokes.length,'A steady hint should not force repaints');
assert(!hintAt(1510,null)&&mini.strokes.length,'Withdraw the hint without waiting for motion');
assert(!hintAt(1520,{x:0,z:0}),'No guidance back to a missed offer');
assert.equal(paths,pathCount,'The hint should never build a route or road');
assert(!hintAt(1530,hint,selected),'The player’s route takes precedence');
assert(mini.strokes.some(s=>s.color==='rgba(255,248,224,.88)'));
assert(hintAt(1540,hint),'Clearing the route can restore the bearing');

globalThis.devicePixelRatio=3;
const phone=canvas(),phonePaint=createMapChart(world,approaches,()=>{},knowledge,true);
for(const [width,height] of [[844,342],[932,382],[1366,960]]){
  phonePaint(phone,{width,height,angle:0},{position,places:[],heading:null});
  assert(phone.width*phone.height<=2_700_000);
  if(width===844)assert.deepEqual([phone.width,phone.height],[2532,1026]);
}
console.log('Map and minimap clipping, fading, framing, spoiler guards and cache reuse passed.');
