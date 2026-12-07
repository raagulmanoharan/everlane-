import {COUNTY_ASSET_ROOT} from '../src/county-release.js';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {siteReceivingRoad} from '../src/site-receiving-road.js';

const root=process.env.COUNTY_ATLAS_ROOT||fileURLToPath(new URL('../public'+COUNTY_ASSET_ROOT,import.meta.url));
const atlas=await loadCountyAtlas(async url=>new Response(await readFile(resolve(root,basename(url)))));
const world={county:atlas,roadCenter:z=>atlas.trunkAt(z).x,roadHalfWidth:z=>atlas.trunkAt(z).halfWidth,roadHeight:z=>atlas.trunkAt(z).y};
let passes=0,faceCount=0,exitCount=0;
assert.equal(atlas.sites.length,12,'exercise all original published places');
for(const p of atlas.sites){
  const j=p.journey,port=j.junctions.find(x=>x.edge==='main'),receiver=siteReceivingRoad(world,p);
  j.edgeIndex=new Map(j.edges.map(e=>[e.id,e]));
  const signs=journeyWayfinding(world,p),incoming=signs.filter(s=>s.role==='entrance'),returnMouths=signs.filter(s=>s.role==='return-mouth');
  assert.equal(incoming.length,3,p.id);
  assert.equal(returnMouths.length,1,p.id);
  const exits=signs.filter(s=>s.role==='way-out');
  assert.equal(exits.length,2,p.id);
  assert(exits.every(s=>s.edge==='exit'&&s.faces[0].subtitle==='WAY OUT'&&s.faces[1].subtitle==='SITE ACCESS'),p.id);
  exitCount+=exits.length;
  for(const sign of [...incoming,...returnMouths]){
    assert.equal(sign.target.edge,'main',p.id);
    for(const travel of [-1,1]){
      // The physical front is the side seen from a 45 m prior sample on the
      // receiving pavement. Back normal is the exact opposite in board().
      const eyeZ=sign.z-travel*45,eyeX=receiver.roadCenter(eyeZ);
      const dot=(eyeX-sign.x)*Math.sin(sign.heading)+(eyeZ-sign.z)*Math.cos(sign.heading);
      const face=sign.faces[dot>0?0:1];
      assert.equal(dot>0,travel===-1,`${p.id}/${sign.id}/${travel}: physical sign face`);
      const ahead=(port.routeZ-sign.z)*travel>0,advance=Math.abs(port.routeZ-sign.z)>20;
      const turn=port.side*travel<0?'RIGHT':'LEFT';
      if(!ahead){
        assert.equal(face.subtitle,'MAIN ENTRANCE BEHIND',sign.id);
        assert.equal(face.arrow,'↓',sign.id);
      }else if(sign.role==='return-mouth'){
        assert.equal(face.title,'RETURN ACCESS',sign.id);
        assert.match(face.subtitle,/ AHEAD$/,sign.id);
        assert.equal(face.arrow,'↑',sign.id);
      }else if(advance){
        assert.match(face.subtitle,/^MAIN ENTRANCE .* AHEAD$/,sign.id);
        assert.equal(face.footer,`TURN ${turn} AT ${p.mapCode}`,sign.id);
        assert.equal(face.arrow,'↑',sign.id);
      }else{
        assert.equal(face.subtitle,'MAIN ENTRANCE',sign.id);
        assert.equal(face.arrow,turn==='RIGHT'?'→':'←',sign.id);
      }
      faceCount++;
    }
  }
  passes++;
}
console.log(`PASS ${passes} original atlas sites; ${faceCount} physically selected highway sign faces; ${exitCount} local way-out signs; no change in guide counts or primary destination.`);
