import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {journeyRoadCells,sampleJourney} from '../src/authored-journeys.js';

// Flyovers now carry a real destination road, rather than a sinusoidal loop
// that rejoins the same highway. Inspect its complete designed surface.
const results=[];
for(const seed of [1,2,42,12345,-379914100]){
  const world=Object.assign(Object.create(World.prototype),{seed,size:64});
  const plan=world.authored().plan('north_observatory'),cells=journeyRoadCells(plan);
  assert(plan.journey.junctions.length>=2,'destination road needs separate entry/exit highway connections');
  let maximumGrade=0,minimumUndersideClearance=Infinity,overRoad=0;
  const byEdge=new Map();
  for(const cell of cells){
    const previous=byEdge.get(cell.edge);
    if(previous){
      assert.equal(previous.toS,cell.fromS,'no missing station between road cells');
      assert.deepEqual(previous.points[2],cell.points[0],'left boundaries must share exact chunk-independent stations');
      assert.deepEqual(previous.points[3],cell.points[1],'right boundaries must share exact chunk-independent stations');
    }
    byEdge.set(cell.edge,cell);
    for(const [i,j]of [[0,2],[1,3]]){
      const a=cell.points[i],b=cell.points[j],run=Math.hypot(b[0]-a[0],b[2]-a[2]);
      const grade=Math.abs(b[1]-a[1])/(run||1);
      maximumGrade=Math.max(maximumGrade,grade);
      assert(grade<=.0801,`outer road boundary exceeds 8% grade: ${seed}/${cell.id} ${(grade*100).toFixed(2)}%`);
    }
    if(cell.structure!=='deck')continue;
    const {x,z}=cell.center;
    // A crossing must clear the lower road to the *underside*, not merely put
    // the driving surface some arbitrary height above its centreline.
    const undersideSamples=[...cell.points.map(([x,y,z])=>({x,y:y-cell.deckThickness,z})),{x,y:cell.underY,z}];
    for(const sample of undersideSamples)if(Math.abs(sample.x-world.roadCenter(sample.z))<world.roadHalfWidth(sample.z)){
      const clearance=sample.y-(world.roadHeight(sample.z)+.055);
      minimumUndersideClearance=Math.min(minimumUndersideClearance,clearance);overRoad++;
      assert(clearance>=6.5-.05,`bridge underside blocks lower road: ${seed}/${cell.id} ${clearance.toFixed(2)}m`);
    }
  }
  assert(overRoad>0,'destination connector must cross an independently drivable road');
  assert(Number.isFinite(minimumUndersideClearance));
  // Every actual entry/exit is a continuous surface at the highway edge.
  for(const junction of plan.journey.junctions){
    assert(world.buildingAccess(junction.side,junction.routeZ),'road boundary must open at the real destination junction');
    const edge=plan.journey.edges.find(e=>e.id===junction.edge);
    assert(edge,'junction must identify a road, so signs cannot point to a decorative ramp');
    const endpoint=[edge.points[0],edge.points.at(-1)].find(q=>{
      const x=plan.x+q.x*plan.c+q.z*plan.s,z=plan.z-q.x*plan.s+q.z*plan.c;
      return Math.hypot(x-junction.x,z-junction.z)<.2;
    });
    assert(endpoint&&Math.abs(endpoint.y-junction.y)<.15,'junction has a height/position gap');
  }
  const main=plan.journey.edges.find(e=>e.id==='main'),a=sampleJourney(plan,'main',0),b=sampleJourney(plan,'main',Math.min(1,24/main.length));
  assert(Math.hypot(b.x-a.x,b.z-a.z)>20,'exit lane needs a gradual departure, not a zero-length driveway');
  results.push({seed,site:plan.id,cells:cells.length,maximumGrade,minimumUndersideClearance,highwayConnections:plan.journey.junctions.length});
}
console.log(JSON.stringify({passed:true,results},null,2));
