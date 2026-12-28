import {Vector3} from 'three';
import {nearestJourney,sampleJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
import {terrainGrassSample} from './grass-cover.js';
import {shadeGreywaterSoil} from './greywater.js';
import {roadOnly,ROAD_SHOULDER} from './road-corridor.js';

// Station, signed distance from the centreline, stone radius, bracken spread.
// Positive offsets follow the surveyed normal (tz,-tx). The distance changes
// through the bend, so even a long bank reveals the road a little at a time.
// These groups use the shipped county survey. Keep their ends off the mouths,
// all pedestrian aprons and the short roads leading to the hidden viewpoints.
const banks={
  // Close the uphill cutting before the harbour lookout. Ease down to small
  // skerries on the seaward edge. Leave the view over the spit to the keeper.
  keeper_pier:[
    [249,-17,4.4,1],[325,20,5.8,1],[359,17,4.1,0],[431,-18,5.7,2],
    [602,-17,3.8,0],[695,16,3.4,0],[757,-16,4.4,0],
    [807,-15,2.8,0],[855,21,5.4,0],[891,-22,4.1,0],
    [926,-21,6.5,0],[987,15,2.6,0]
  ],
  // The raised embankment falls away on both flanks. An alternating slope
  // of small riprap gives way to damp ground below the pump inspection bay.
  reservoir_steps:[
    [246,-13,2.3,2],[284,-14,2.7,1],[323,-13,2.1,1],[354,14,2.6,0],
    [386,14,2.4,0],[414,-13,2.5,2],[487,-13,2.2,2],[533,14,2.7,1]
  ],
  // The west hairpins already have dense conifers and retaining walls.
  // Outcrops mark the saddles, thinning out at the first sight of the dome.
  north_observatory:[
    [658,19,5.5,1],[843,20,6.4,2],[977,16,4.7,1],[1127,-15,3.2,2],
    [1369,-17,5.7,1],[1740,16,4.6,1],[2047,-19,5.4,1],
    [2112,-16,4.6,1],[2291,-20,6.2,1],[2399,-19,5.3,1],
    [2481,-15,3.2,0],[2574,16,3.4,0],[2665,-15,2.3,0]
  ],
  // All tall stone on the high shoulder. Keep the 24 m valley drop and
  // the last downhill sightline across the sanctuary completely open.
  last_mile_overlook:[
    [135,-17,5.7,1],[189,-16,4.7,0],[222,-19,6,1],
    [267,-16,4.9,1],[309,-18,5.8,0],[367,-14,3.1,0]
  ],
  // A narrow, overgrown verge opposite the lido's long blue-banded wall.
  // The old lamp, caretaker's frontage and final turn stay clear.
  blue_hour_lido:[
    [147,-10,0,2],[205,-10,0,2],[247,-12,1.5,2],
    [305,-11,0,2],[351,-11,0,2],[403,-13,1.7,2],[441,-10,0,2]
  ],
  // Alternating shelves below the aerial line. The frame breaks at each
  // traverse so the mast reappears ahead at stations 430, 620 and 880.
  relay_garden:[
    [249,-16,3.8,2],[339,18,4.9,1],[390,-18,5.8,2],
    [517,-16,4.3,2],[579,18,5.4,1],[683,-17,4.2,1],
    [755,18,5.2,1],[816,-18,5.7,2],[897,15,3.3,1]
  ]
};

const charts=new WeakMap();
const tile=v=>Math.floor((v+32)/64);
const key=(cx,cz)=>cx*65536+cz;

// Index plans on first proximity. Only the deterministic candidates live
// beyond the visual tile, never grounds, meshes or collision descriptors.
function* chart(p){
  const grid=new Map(),main=p.journey.edges.find(e=>e.id==='main');
  for(const [s,d,r,spread] of banks[p.id]){
    yield;
    const a=sampleJourney(p,'main',s/main.length);
    const side=Math.sign(d),angle=p.angle+Math.atan2(a.tx,a.tz);
    function put(along,lateral,radius,rotation,fern=false){
      const q=sampleJourney(p,'main',(s+along)/main.length);
      if(q.structure!=='ground')return;
      const {x,z}=sitePoint(p,q.x+q.tz*lateral,q.z-q.tx*lateral);
      const cell=key(tile(x),tile(z));
      if(!grid.has(cell))grid.set(cell,[]);
      grid.get(cell).push({x,z,radius,rotation,fern});
    }
    if(r){
      // Shared bedding with broken ends. Small scree settles at the toe.
      for(const [u,v,k] of [[-1.57,.21,.53],[-.76,0,.84],[.32,.19,1],
                             [1.29,-.15,.61],[.81,-.64,.34],[-.47,-.71,.27]]){
        const phase=s+u*3;
        put(u*r*1.42,d+side*v*r,r*k,angle+.41*Math.sin(phase)+s*.17);
      }
    }
    for(let i=0;i<spread*9;i++){
      const phase=s+i*2.4,t=Math.sin(phase*1.8);
      const along=(i/(spread*9-1)-.5)*(spread*15+5);
      const lateral=side*(9.5+1.5*Math.cos(phase)+1.1*t);
      put(along,lateral,.83+.37*t,phase,true);
    }
  }
  charts.set(p,grid);
  return grid;
}

// SurfaceDetails supplies a filtered copy of its outcrops. Crowns can alias
// the physics cache, so always extend a fresh list. No extra draws per clump.
export function* shoreApproaches(world,group,terrain,cx,cz,outcrops,crowns){
  if(!terrain||!roadOnly(world))return;
  const ox=cx*64,oz=cz*64;
  for(const p of world.authored().near(oz,40)){
    if(!banks[p.id]||p.pilotRevision)continue;
    const bounds=p.journey.worldBounds;
    if(ox<bounds.minX-32||ox>bounds.maxX+32||oz<bounds.minZ-32||oz>bounds.maxZ+32)continue;
    const grid=charts.get(p)||(yield* chart(p));
    const list=grid.get(key(cx,cz));
    if(!list)continue;
    const ground={normal:new Vector3()},plants=[],stones=[];
    // While the ribbon atlas warms, the fallback fern scan costs 395
    // triangles per crown instead of 40. Keep either path under 3.1k.
    const fernCap=world.undergrowth?.fernMap?24:2;
    for(const root of list){
      yield;
      const {x,z,radius:r,rotation,fern}=root;
      const lane=nearestJourney(p,x,z,{worldSpace:true});
      // Include the full scanned rock, the car overhang, the shoulder and
      // the return lanes. Only low leaves may reach the verge itself.
      const gap=(fern?1.3:ROAD_SHOULDER+2.8)+r*1.42;
      if(!lane||lane.edge!=='main'||lane.distance<lane.width/2+gap||
         world.roadClearance(x,z,r*2)<gap||world.buildingInfluence(x,z))continue;
      const tide=p.headland==='keeper'&&lane.s>800&&lane.s<1010;
      if(!tide&&(world.groundcoverExcludes(x,z,1.15*r)||world.waterAt(x,z)))continue;
      terrainGrassSample(terrain,64,x-ox,z-oz,ground);
      if(fern){
        if(ground.normal.y<.79||plants.length>=fernCap)continue;
        plants.push({x,y:ground.y-.045,z,radius:r,rotation});
      }else{
        if(ground.normal.y<.49||stones.length>=10)continue;
        if(tide&&ground.y+r*.65<p.y+p.waterLayout.level)continue;
        if(group.userData.trees?.some(t=>(x-t.wx)**2+(z-t.wz)**2<(.67*r)**2))continue;
        if(outcrops.some(a=>(x-a.x)**2+(z-a.z)**2<(.52*(r+a.radius))**2))continue;
        stones.push({x,y:ground.y-.145*r,z,radius:r,rotation});
      }
    }
    if(stones.length){
      if(terrain.attributes.color)shadeGreywaterSoil(terrain,stones,ox,oz);
      outcrops.push(...stones);
    }
    if(plants.length)return crowns.concat(plants);
  }
}
