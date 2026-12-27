// Chart the playable lane polygons at survey scale. Kept out of Vite.
import {readAtlas} from '../world/read-atlas.mjs';
import {arrivalPlans} from '../../src/site-arrivals.js';
import {ROAD_SITE_ANCHORS} from '../../src/road-site-anchors.js';
import {townAddresses,FIELD} from '../../src/narrative/v6-route.js';
const county=readAtlas(),p=county.points;
const field=townAddresses(county).cinema;
const screen={x:field.x+FIELD.z*Math.sin(field.yaw),z:field.z+FIELD.z*Math.cos(field.yaw)};
const plans=arrivalPlans({county}).map(({id,road,stations,path,gravel})=>{
  const r=county.roads.get(road);
  const centre=index=>{
    const i=8*(r.start+index);
    return [p[i],p[i+2]];
  };
  const start=stations[0].index, end=stations.at(-1).index;
  const [x,z]=centre(start),[u,v]=centre(end),angle=Math.atan2(v-z,u-x);
  const c=Math.cos(angle),s=Math.sin(angle);
  const project=([a,b])=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s];
  const edges=stations.map(q=>({
    l:project([q.left[0],q.left[2]]),r:project([q.right[0],q.right[2]]),
    t:project([q.x,q.z]),stop:q.stop
  }));
  const main=[];
  for(let i=start-2;i<=end+2;i++)main.push(project(centre(i)));
  const landmark=ROAD_SITE_ANCHORS.find(a=>a.id===id)??screen;
  const offset=Math.max(...stations.map(q=>q.outer));
  return {id,road,width:r.width,gravel,main,edges,length:path.length,offset,
    mark:project([landmark.x,landmark.z]),north:[-s,-c]};
});
process.stdout.write(JSON.stringify(plans));

// Optional diagnostic. Keep timings off stdout so the field guide always
// receives only survey data. Excludes drawing, Jolt and browser scheduling.
if(process.argv.includes('--timings')){
  const {arrivalPaths,arrivalSurface,arrivalGrade}=await import('../../src/site-arrivals.js');
  const world={county},edges=arrivalPlans(world).flatMap(p=>p.panels);
  const q=edges.map(p=>[p.center.x,p.center.z,p.a.y-.12]);
  const samples={};
  function test(label,operation,rounds){
    let sum=0;
    for(let r=0;r<9;r++){
      const start=performance.now();
      for(let j=0;j<rounds;j++){
        const [x,z,y]=q[j%q.length];
        sum+=operation(x,z,y);
      }
      const elapsed=performance.now()-start;
      if(r>1)(samples[label]??=[]).push(elapsed*1e3/rounds);
    }
    if(!Number.isFinite(sum))throw Error('non-finite '+label);
    samples[label]=+samples[label].sort((a,b)=>a-b)[3].toFixed(3);
  }
  test('outside', (x,z,y)=>arrivalGrade(county,x+500,z,y),80000);
  test('localSurface',(x,z)=>arrivalSurface(world,x,z)?.surfaceY??0,10000);
  test('localGrade', (x,z,y)=>arrivalGrade(county,x,z,y),1000);
  console.error(JSON.stringify({node:process.version,panels:edges.length,
    triangles:edges.reduce((n,p)=>n+p.face.length-2,0),
    chartPointBytes:arrivalPaths(world).reduce((n,p)=>n+p.points.byteLength,0),
    medianMicroseconds:samples}));
}
