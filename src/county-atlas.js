import {buildRoadGrid,gridKey as key} from './county-road-grid.js';
import {SAW_CREEK} from './saw-creek.js';
import {REACH,PORTAL_EAST,PORTAL_WEST} from './west-reach.js';
import {hillGround} from './crosstown.js';
import { decodePavement } from "./county-pavement.js";
import { coastDistance, coastHeight } from "./county-coast.js";
import { COUNTY, insideCounty } from "./county-config.js";
import { createDistrictIndex } from "./county-districts.js";
import { createCountyStreamingIndex } from "./county-streaming-index.js";
import { createRiverField } from "./county-rivers.js";
import { junctionApron, containsRoadPolygon } from "./junction-apron.js";
import { roadHeightOn, pavementTriangles } from "./road-paving.js";
import { ruralJunctions, fanCutFilter, paveTurn } from './rural-junctions.js';
import {greywaterChart,greywaterGrade,indexGreywater} from './greywater.js';
import {indexRoadWoods} from './road-woods.js';
import {countyProfileWeight, countyCrossSectionRise, profileCountyPavement} from './county-road-profile.js';
import {createPassRelief} from './upland-passes.js';
import {createCountyTerrainDetail, gradedRoadBank, COUNTY_GRADING_RADIUS,COUNTY_ROAD_SUPPORT_MARGIN} from './county-terrain-detail.js';
import {countyRailSideRequired,COUNTY_RAIL_PROBES,COUNTY_RAIL_RUNOUT} from './county-rail-safety.js';
import {roadCurvature} from './road-guardrails.js';
import {createCountyHighlands,extendCountyEdgeSlope} from './county-highlands.js';
import {createCountyBadlandRelief,COUNTY_BADLANDS} from './county-badlands.js';
import {createCountyLandforms,regionalCuttingWeight} from './county-landforms.js';
import {createRiverOfHillsTerrain} from './river-of-hills.js';
import {createMeasuredTerrain} from './measured-terrain.js';
import {createOrderedBoundsIndex} from './ordered-bounds-index.js';
import {decodeCountyFloatsAsync} from './county-float-codec.js';
export const COUNTY_QUERY_INDEX_BUDGET=Object.freeze({buckets:128,bytes:2*1024*1024});
const JUNCTION_RUNOUT=48; // six typical eight-metre approach panels
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const terrainCubic=(a,b,c,d,t)=>clamp(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))),Math.min(b,c),Math.max(b,c));
// Vite provides smaller, bit-identical encodings of selected buffers.
const transferPaths = typeof __COUNTY_DELIVERY__ === 'undefined' ? null : __COUNTY_DELIVERY__;
const phoneManifestURL = typeof __PHONE_MANIFEST__ === 'undefined' ? null : __PHONE_MANIFEST__;
const phonePavementURL = typeof __PHONE_PAVEMENT__ === 'undefined' ? null : __PHONE_PAVEMENT__;

import {departure} from './atlas-prefetch.js';

// Download the outlying roads after the first frame. Retrying a failed
// request never publishes partial pages or duplicates concurrent transfers.
async function fetchDeparture(fetcher){
  const [response,{openDeparture}]=await Promise.all([
    fetcher(departure.start),import('./phone-pavement.js'),
  ]);
  if(!response.ok)throw Error('Opening roads unavailable');
  const packet=await response.arrayBuffer();
  return length=>{
    const reader=openDeparture(packet,length);
    let pending;
    reader.stream={
      x:departure.x,z:departure.z,
      get ready(){return !reader.complete;},
      load(){
        if(!reader.complete)return Promise.resolve();
        return pending??=fetcher(departure.tail,{priority:'low'}).then(async response=>{
          if(!response.ok)throw Error('County roads unavailable');
          reader.complete(await response.arrayBuffer());
        }).finally(()=>{pending=null;});
      },
    };
    return reader;
  };
}

// Built mobile clients use compressed paging. Source checkouts and
// callers supplying alternate releases retain the original file reader.
async function readPhoneManifest(fetcher,split=false) {
  const [response, {openPhoneManifest}] = await Promise.all([
    fetcher(split?departure.districts:phoneManifestURL), import('./phone-manifest.js'),
  ]);
  if (!response.ok) throw Error("County map unavailable");
  return openPhoneManifest(await response.arrayBuffer(),split);
}

async function fetchPhonePavement(fetcher) {
  const [response, {openPhonePavement}] = await Promise.all([
    fetcher(phonePavementURL), import('./phone-pavement.js'),
  ]);
  if (!response.ok) throw Error("County map unavailable");
  const bytes=await response.arrayBuffer();
  return length=>openPhonePavement(bytes,length);
}

// Bound the temporary decoded road and legacy paving buffers on mobile.
export async function readCountyParts(names, length, read, mobile) {
  if (names.length === 1) return read(names[0], true);
  const batchSize = mobile && Number.isSafeInteger(length) ? 2 : names.length;
  let dest, offset = 0;
  for (let start = 0; start < names.length; start += batchSize) {
    const parts = await Promise.all(names.slice(start, start + batchSize).map(name => read(name, true)));
    // Older manifests without counts keep the original unbounded read path.
    dest ??= new Float32Array(length ?? parts.reduce((n, part) => n + part.length, 0));
    for (const part of parts) {
      dest.set(part, offset);
      offset += part.length;
    }
  }
  if (dest && offset !== dest.length) throw Error('Incomplete county buffer');
  return dest ?? new Float32Array();
}

export async function loadCountyAtlas(fetcher = fetch, delivery = transferPaths, {mobile = false} = {}) {
  const root = COUNTY.assetRoot;
  const read = async (name, binary = false) => {
    const url = (binary && delivery?.[name]) || `${root}/${name}`;
    const r = await fetcher(url);
    if (!r.ok) throw Error(`County map unavailable: ${name} (${r.status})`);
    if (url.endsWith(".gz")) {
      const bytes = new Uint8Array(await r.arrayBuffer());
      // Static hosts may already send Content-Encoding: gzip; fetch then
      // returns decoded bytes. Accept both that and an ordinary gzip file.
      const body = bytes[0] === 0x1f && bytes[1] === 0x8b
        ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")))
        : new Response(bytes);
      // Let the browser parse the manifest directly. Avoid retaining both
      // a 66 MB expanded byte buffer and a JS copy of the entire text.
      if (!binary) return body.json();
      const data = await body.arrayBuffer();
      return decodeCountyFloatsAsync(data,{packed:url.endsWith('.df32.gz')});
    }
    return binary ? new Float32Array(await r.arrayBuffer()) : r.json();
  };
  // The pavement archive is content-addressed at build time. Fetch
  // compressed pages alongside the manifest, then check the release length
  // before exposing any floats. The two-road decode limit is unchanged.
  const [county, trunk, sites, regions,openPavement] = await Promise.all([
    departure?.districts && delivery===transferPaths
      ? readPhoneManifest(fetcher,true).catch(()=>readPhoneManifest(fetcher))
      : mobile && phoneManifestURL && delivery === transferPaths
      ? readPhoneManifest(fetcher)
      : read("manifest.json.gz").then(manifest=>({manifest})),
    read("trunk.bin", true),
    read("sites.json"),
    read("regions.json"),
    departure && delivery === transferPaths
      ? fetchDeparture(fetcher).catch(()=>fetchPhonePavement(fetcher))
      : mobile && phonePavementURL && delivery === transferPaths && fetchPhonePavement(fetcher),
  ]);
  const {manifest,parcelAt,roadGrid}=county;
  const [points, pavement, measuredTerrain, terrain] = await Promise.all([
    readCountyParts(manifest.buffers.roads, manifest.pointFloats, read, mobile),
    openPavement
      ? openPavement(manifest.pavementFloats)
      : readCountyParts(manifest.buffers.pavement, manifest.pavementFloats, read, mobile),
    Promise.all((manifest.measuredTerrain?.layers||[]).map(layer=>read(layer.file,true))),
    read(manifest.buffers.terrain||'terrain.bin',true),
  ]);
  const atlas=createCountyAtlas({
    manifest, parcelAt, roadGrid,
    points,
    trunk,
    terrain,
    sites,
    regions,
    pavement,
    measuredTerrain,
  });
  atlas.roadStream=pavement.stream;
  if(county.complete){
    // Use the same travel guard as pavement. Either leg may finish
    // independently. On failure only the missing archive is retried.
    const road=pavement.stream;
    let pending;
    atlas.roadStream={
      x:departure.x,z:departure.z,
      get ready(){return !county.complete&&(!road||road.ready);},
      load(){
        if(county.complete&&!pending){
          pending=fetcher(departure.outer,{priority:'low'}).then(async response=>{
            if(!response.ok)throw Error('County districts unavailable');
            county.complete(await response.arrayBuffer());
          }).finally(()=>{pending=null;});
        }
        return Promise.all([pending,road?.load()]);
      }
    };
  }
  return atlas;
}

/** Immutable compact geography; mutable caches hold only nearby render cells.
 * The 128 m spatial index stores segment IDs, never meshes or collider bodies. */
export function createCountyAtlas({
  manifest, parcelAt, roadGrid,
  points,
  trunk,
  terrain,
  sites,
  regions,
  pavement,
  measuredTerrain,
}) {
  if (
    manifest.id !== COUNTY.id ||
    manifest.version !== COUNTY.version ||
    points.length !== manifest.pointFloats ||
    trunk.length !== manifest.trunkFloats ||
    terrain.length !== manifest.terrainFloats ||
    pavement?.length !== manifest.pavementFloats
  )
    throw Error("County atlas version or buffer mismatch");
  const districts = createDistrictIndex(manifest,parcelAt),
    riverField = createRiverField(manifest.rivers),
    streaming = createCountyStreamingIndex(manifest),
    highlands=createCountyHighlands(manifest.seedNumber,manifest.bounds),
    badlands=createCountyBadlandRelief(manifest.seedNumber,badlandRoadClearance),
    landforms=createCountyLandforms(manifest.seedNumber,badlandRoadClearance),
    riverHills=createRiverOfHillsTerrain(manifest.riverOfHills),
    measuredLand=createMeasuredTerrain(manifest.measuredTerrain,measuredTerrain);
  const stride = 8,
    roads = new Map(manifest.roads.map((r) => [r.id, r])),
    shoreOffsets=greywaterChart(roads).offsets,
    passes=createPassRelief(roads,points,manifest.seedNumber),
    terrainDetail=createCountyTerrainDetail(manifest.seedNumber,passes.relief),
    cellCache = new Map(),
    sampleCache = new Map(),
    b = COUNTY.bounds;
  // One byte per fixed atlas sample, not a growing per-drive cache. Bits 0/1
  // are side hazards and bit 2 marks a completed classification. Reuse this
  // between raw recognition cells, detailed pavement and Jolt cell decodes.
  const railHazards=new Uint8Array(points.length/stride),railStats={segments:0,terrainProbes:0,waterProbes:0,bytes:railHazards.byteLength};
  const terrainStep=manifest.terrainStep||128,
    terrainColumns=Math.round((b.maxX-b.minX)/terrainStep)+1,
    terrainRows=Math.round((b.maxZ-b.minZ)/terrainStep)+1;
  const terrainSample=(x,z)=>terrain[clamp(z,0,terrainRows-1)*terrainColumns+clamp(x,0,terrainColumns-1)];
  const terrainRow=(ix,iz,tx)=>terrainCubic(terrainSample(ix-1,iz),terrainSample(ix,iz),terrainSample(ix+1,iz),terrainSample(ix+2,iz),tx);
  const roadIndex = new (manifest.roads.length > 65535 ? Uint32Array : Uint16Array)(
      points.length / stride,
    );
  const degree = new Map();
  const crossings=new Map();
  for(const [,primary,secondary] of manifest.levelCrossings||[]){
    for(const [id,from,to] of [primary,secondary])crossings.set(roads.get(id),{from,to,main:roads.get(primary[0])});
  }
  const junctionById = new Map(
    (manifest.junctions || []).map((j) => [j.id, j]),
  );
  const splitJunctions=ruralJunctions(manifest), keepCut=fanCutFilter(splitJunctions);
  // The trunk is sampled separately from the other roads. Retain its few
  // signed connections during the existing pass, including both terminals.
  const trunkIds = new Set(), trunkNodes = [];
  for (const e of manifest.graph)
    for (const id of [e.from, e.to]) {
      degree.set(id, (degree.get(id) || 0) + 1);
      if (e.road === 'trunk') trunkIds.add(id);
    }
  // Curve control points are not junctions: keep their road markings intact.
  const junctionNodes = manifest.nodes.filter(n => {
    if (trunkIds.has(n.id)) trunkNodes.push(n);
    return (degree.get(n.id) || 0) >= 3;
  });
  trunkNodes.sort((a,b) => a.z - b.z);
  const {grid,apronGrid}=roadGrid??buildRoadGrid(manifest.roads,points,junctionById);
  for(let ri=0;ri<manifest.roads.length;ri++){
    const r=manifest.roads[ri];
    roadIndex.fill(ri,r.start,r.start+r.count-1);
  }
  const gradingGrid = new Map();
  for (const j of manifest.junctions || []) {
    for (
      let x = Math.floor((j.x - j.radius) / 1024);
      x <= Math.floor((j.x + j.radius) / 1024);
      x++
    )
      for (
        let z = Math.floor((j.z - j.radius) / 1024);
        z <= Math.floor((j.z + j.radius) / 1024);
        z++
      ) {
        const k = key(x, z);
        if (!gradingGrid.has(k)) gradingGrid.set(k, []);
        gradingGrid.get(k).push(j);
      }
  }
  const queryIndexes=new Map();let queryIndexBytes=0,queryIndexBuilds=0;
  function indexedSegmentSource(k){
    const items=grid.get(k)||[];
    if(items.length<=16)return items;
    let index=queryIndexes.get(k);
    if(index){queryIndexes.delete(k);queryIndexes.set(k,index);}
    else{
      if(items.length*44>COUNTY_QUERY_INDEX_BUDGET.bytes)return items;
      index=createOrderedBoundsIndex(items,i=>{
        const a=i*stride,c=a+stride,road=manifest.roads[roadIndex[i]],j=points[a+6]&32?junctionById.get(road.junction):null,
          minX=Math.min(points[a],points[c],j?.x??points[a]),maxX=Math.max(points[a],points[c],j?.x??points[a]),
          minZ=Math.min(points[a+2],points[c+2],j?.z??points[a+2]),maxZ=Math.max(points[a+2],points[c+2],j?.z??points[a+2]),
          pad=road.width/2+.6+(maxX-minX+maxZ-minZ+road.width)*.00002;
        return [minX-pad,maxX+pad,minZ-pad,maxZ+pad];
      });queryIndexBuilds++;
      // Pathological buckets retain the original linear path, not a large
      // persistent allocation. Ordinary neighbouring queries reuse this index.
      if(index.bytes>COUNTY_QUERY_INDEX_BUDGET.bytes)return items;
      while(queryIndexes.size>=COUNTY_QUERY_INDEX_BUDGET.buckets||queryIndexBytes+index.bytes>COUNTY_QUERY_INDEX_BUDGET.bytes){
        const oldest=queryIndexes.keys().next().value;queryIndexBytes-=queryIndexes.get(oldest).bytes;queryIndexes.delete(oldest);
      }
      queryIndexes.set(k,index);queryIndexBytes+=index.bytes;
    }
    return index;
  }
  function indexedSegments(k,x,z,range=0){
    const source=indexedSegmentSource(k);return Array.isArray(source)?source:source.query(x,z,range);
  }
  function segments(x, z, radius = 72, membership = false, extra = 0) {
    const out = new Set();
    for (
      let ix = Math.floor((x - radius) / 128);
      ix <= Math.floor((x + radius) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - radius) / 128);
        iz <= Math.floor((z + radius) / 128);
        iz++
      )
        for (const i of membership?indexedSegments(key(ix,iz),x,z,extra):grid.get(key(ix, iz)) || []) out.add(i);
    return out;
  }
  function profile(r,s){
    const pad=crossings.get(r);
    const fade=pad?smooth(0,28,Math.max(pad.from-s,s-pad.to)):1;
    return fade*countyProfileWeight(r,s);
  }
  function project(i, x, z) {
    const a = i * stride,
      c = a + stride,
      dx = points[c] - points[a],
      dz = points[c + 2] - points[a + 2],
      run = Math.hypot(dx, dz) || 1,
      t = clamp(
        ((x - points[a]) * dx + (z - points[a + 2]) * dz) / (run * run),
      ),
      qx = mix(points[a], points[c], t),
      qz = mix(points[a + 2], points[c + 2], t),
      y = mix(points[a + 1], points[c + 1], t),
      r = manifest.roads[roadIndex[i]],
      deck = !!(points[a + 6] & 4),
      s = mix(points[a + 3], points[c + 3], t),
      lateral = ((x - qx) * dz - (z - qz) * dx) / run,
      profileWeight = mix(profile(r,points[a+3]),profile(r,points[c+3]),t),
      crown = countyCrossSectionRise(r.width,r.surface,lateral/(r.width*.5),profileWeight);
    return {
      index: i,
      edge: r.id,
      id: r.id,
      road: r,
      distance: Math.hypot(x - qx, z - qz),
      x: qx,
      z: qz,
      worldX: qx,
      worldZ: qz,
      y,
      surfaceY: y + 0.055 + crown,
      underY: y + 0.055 - 1.2,
      width: r.width,
      tx: dx / run,
      tz: dz / run,
      s,
      lateral,
      profileWeight,
      surface: r.surface || 'asphalt',
      structure: deck ? "deck" : "ground",
      deckThickness: 1.2,
    };
  }
  function nearest(x, z, { ground = false, radius = 72 } = {}) {
    let best = -1,
      distance = radius * radius;
    const range={padding:radius+1e-7};
    const consider=i=>{
      const a = i * stride,
        c = a + stride;
      if (ground && points[a + 6] & 4) return;
      const boxX=Math.max(0,Math.min(points[a],points[c])-x,x-Math.max(points[a],points[c])),
        boxZ=Math.max(0,Math.min(points[a+2],points[c+2])-z,z-Math.max(points[a+2],points[c+2]));
      if(boxX*boxX+boxZ*boxZ>distance+1e-9)return;
      const dx = points[c] - points[a],
        dz = points[c + 2] - points[a + 2],
        t = clamp(
          ((x - points[a]) * dx + (z - points[a + 2]) * dz) /
            (dx * dx + dz * dz || 1),
        ),
        qx = x - points[a] - dx * t,
        qz = z - points[a + 2] - dz * t,
        d = qx * qx + qz * qz;
      if (d < distance) {
        distance = d;
        best = i;
        range.padding=Math.sqrt(distance)+1e-7;
      }
    };
    for (
      let ix = Math.floor((x - radius) / 128);
      ix <= Math.floor((x + radius) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - radius) / 128);
        iz <= Math.floor((z + radius) / 128);
        iz++
      )
        {const source=indexedSegmentSource(key(ix,iz));if(Array.isArray(source)){for(const i of source)consider(i);}else source.visit(x,z,range,consider);}
    return best < 0 ? null : project(best, x, z);
  }
  function candidates(x, z, margin=.6, includeOldFans=false) {
    const found = new Map();
    // The cached index already includes the normal 60 cm pavement margin.
    // Shoulder and setback queries need the extra width in BOTH filters.
    for (const i of segments(x, z, 24, true, Math.max(0,margin-.6))) {
      // A coarse 128 m bucket contains many unrelated junction fans. Reject
      // their conservative envelope before projection/triangular height work.
      // Include the apron origin and its barycentric edge tolerance.
      const k=i*stride,road=manifest.roads[roadIndex[i]],j=points[k+6]&32?junctionById.get(road.junction):null,
        minX=Math.min(points[k],points[k+stride],j?.x??points[k]),maxX=Math.max(points[k],points[k+stride],j?.x??points[k]),
        minZ=Math.min(points[k+2],points[k+stride+2],j?.z??points[k+2]),maxZ=Math.max(points[k+2],points[k+stride+2],j?.z??points[k+2]),
        padding=road.width/2+margin+(maxX-minX+maxZ-minZ+road.width)*.00002;
      if(x<minX-padding||x>maxX+padding||z<minZ-padding||z>maxZ+padding)continue;
      // Membership is much cheaper than the complete crowned surface record.
      // Keep project() unchanged for accepted segments, including its exact
      // arithmetic/fields, but never build descriptors for rejected roads.
      const a = i * stride, c = a + stride,
        dx = points[c] - points[a], dz = points[c + 2] - points[a + 2],
        run = Math.hypot(dx, dz) || 1,
        t = clamp(((x - points[a]) * dx + (z - points[a + 2]) * dz) / (run * run)),
        qx = mix(points[a], points[c], t), qz = mix(points[a + 2], points[c + 2], t),
        distance = Math.hypot(x - qx, z - qz);
      let apronY = null;
      if (distance > road.width / 2 + margin) {
        if (!(points[i * stride + 6] & 32) || (!includeOldFans && splitJunctions.has(road.junction))) continue;
        apronY = roadHeightOn(apronSurface(i), [x, 0, z]);
        if (apronY === null) continue;
      }
      const q = project(i, x, z);
      if (apronY !== null) {
        q.surfaceY = apronY;
        q.y = apronY - 0.055;
        q.worldX = x;
        q.worldZ = z;
        q.distance = 0;
      }
      const old = found.get(q.edge);
      if (!old || q.distance < old.distance) found.set(q.edge, q);
    }
    return [...found.values()].sort((a, b) => a.distance - b.distance);
  }
  // A bounded segment query, rather than one result per road. Consumers cache
  // these IDs per small cell and project locally for dense grass queries.
  function surfacesNear(x,z,radius=32){
    const out=[];
    for(const i of segments(x,z,radius+16)){
      const q=project(i,x,z);
      if(q.distance<=radius+q.width/2)out.push(q);
    }
    return out;
  }

  const surveyed=new Set(manifest.peninsula?.changed);
  for(const link of manifest.peninsula?.links||[])surveyed.add(link.id);
  function sideHazards(i){
    if(railHazards[i]&4)return railHazards[i]&3;
    const r=manifest.roads[roadIndex[i]],k=i*stride,end=r.start+r.count-1,deck=!!(points[k+6]&4);
    let mask=0;
    if(deck)mask=3;
    else if(!r.urban){
      const point=n=>({x:points[n*stride],y:points[n*stride+1],z:points[n*stride+2]});
      const a=point(i),b=point(i+1),curvature=Math.max(roadCurvature(point(Math.max(r.start,i-1)),a,b),roadCurvature(a,b,point(Math.min(end,i+2))));
      if(countyRailSideRequired({curvature})){
        if(surveyed.has(r.id)){
          // A bend alone warrants a rail on the outside. Keep the inside
          // clear unless the drop or the water probes below also require it.
          const cross=points[k+4]*points[k+stride+5]-points[k+5]*points[k+stride+4];
          mask=cross>0?1:2;
        }else mask=3;
      }
      if(mask!==3){
        const tx=points[k+4]+points[k+stride+4],tz=points[k+5]+points[k+stride+5],length=Math.hypot(tx,tz)||1;
        const cx=(a.x+b.x)*.5,cz=(a.z+b.z)*.5,y=(a.y+b.y)*.5;
        for(let side=0;side<2;side++){
          if(mask&(1<<side))continue;
          const sign=side?-1:1,nx=tz/length*sign,nz=-tx/length*sign,drops=[];let water=false;
          // Shore fills stand above natural terrain and the shared water
          // level, even where the coarse elevation grid reads flat.
          if((r.id==='peninsula-sound'&&nx<0)||
             (r.id==='peninsula-crescent'&&cz<-45000&&cx<8620&&nz>0)){
            mask|=1<<side;continue;
          }
          for(const distance of COUNTY_RAIL_PROBES){
            const x=cx+nx*(r.width*.5+distance),z=cz+nz*(r.width*.5+distance);
            drops.push(y-terrainAt(x,z));railStats.terrainProbes++;
            if(!water){water=waterLevelAt(x,z)!==null;railStats.waterProbes++;}
          }
          if(countyRailSideRequired({dropNear:drops[0],dropFar:drops[1],water}))mask|=1<<side;
        }
      }
    }
    railStats.segments++;railHazards[i]=mask|4;return mask;
  }
  function cellRails(i,r,flags){
    // Both portal verges have continuous protection, including approach panels.
    if(r.id===REACH&&i-r.start>=PORTAL_WEST-2&&i-r.start<PORTAL_EAST+2)return [true,true];
    let mask=0;const station=points[i*stride+3],end=r.start+r.count-2;
    // The photographed historic desert road has open gravel verges, not a
    // continuous highway barrier. Keep ordinary protection at county joins.
    if(r.id===manifest.riverOfHills?.roadId&&r.railPolicy==='historic-open-verge'&&station>76&&station<r.length-76)return [false,false];
    // Short coherent runouts protect the approach to a hazard, rather than
    // alternating isolated eight-metre panels at a threshold crossing.
    for(let j=Math.max(r.start,i-3);j<=Math.min(end,i+3);j++)
      if(Math.abs(points[j*stride+3]-station)<=COUNTY_RAIL_RUNOUT)mask|=sideHazards(j);
    // Existing pavement ownership wins: never close an actual junction mouth.
    return [!!(mask&1)&&!(flags&8),!!(mask&2)&&!(flags&16)];
  }
  function apronSurface(i) {
    // Height/clearance queries need only the original planar apron, not its
    // render pavement, crown, rails or material data. Share the existing cache
    // cap; indices above the float-buffer length cannot collide with cell keys.
    const cacheKey = points.length + i,
      cached = cellCache.get(cacheKey);
    if (cached) return cached;
    const r = manifest.roads[roadIndex[i]], half = r.width / 2;
    const value = {points: junctionApron(lanePoints(i,half), junctionById.get(r.junction))};
    // Repeated queries must not churn the render-cell LRU on every grass or
    // terrain sample. New records still evict within the same 4096-entry cap.
    if (cellCache.size >= 4096) cellCache.delete(cellCache.keys().next().value);
    cellCache.set(cacheKey, value);
    return value;
  }
  function edgePoint(n, side, half) {
    const k = n * stride;
    return [points[k]+points[k+5]*half*side,points[k+1]+.055,points[k+2]-points[k+4]*half*side];
  }
  function lanePoints(i, half){
    return [edgePoint(i,1,half),edgePoint(i,-1,half),edgePoint(i+1,1,half),edgePoint(i+1,-1,half)];
  }
  function cell(i,profiled=true) {
    const cacheKey=profiled?i:~i;
    if (cellCache.has(cacheKey)) {
      const c = cellCache.get(cacheKey);
      cellCache.delete(cacheKey);
      cellCache.set(cacheKey, c);
      return c;
    }
    const a = i * stride,
      c = a + stride,
      r = manifest.roads[roadIndex[i]],
      half = r.width / 2;
    const flags = points[a + 6],
      v = {
        id: `county:${i}`,
        index: i - r.start,
        edge: r.id,
        edgeId: r.id,
        fromS: points[a + 3],
        toS: points[c + 3],
        station: (points[a + 3] + points[c + 3]) / 2,
        width: r.width,
        role: r.kind,
        laneLayout: r.laneLayout,
        crosstown:r.crosstown,
        centerMarking: r.centerMarking,
        accessTransition: r.accessTransition,
        roadLength: r.length,
        // Count real exits, not ordinary curve splices or tile boundaries.
        junctionApproach: r.connections?.some(({node,s}) =>
          (degree.get(node) || 0) >= 3 && s >= points[a+3]-JUNCTION_RUNOUT && s <= points[c+3]+JUNCTION_RUNOUT),
        junctionArm: r.connections?.some(({node})=>junctionById.has(node)),
        edgePaint: [!(points[a + 6] & 8), !(points[a + 6] & 16)],
        surface: r.surface || "asphalt",
        targetSpeed: r.speed,
        points: lanePoints(i,half),
        centers: [
          [points[a], points[a + 1] + 0.055, points[a + 2]],
          [points[c], points[c + 1] + 0.055, points[c + 2]],
        ],
        center: {
          x: (points[a] + points[c]) / 2,
          y: (points[a + 1] + points[c + 1]) / 2 + 0.055,
          z: (points[a + 2] + points[c + 2]) / 2,
        },
        rails: cellRails(i,r,flags),
        structure: flags & 4 ? "deck" : "ground",
        deckThickness: 1.2,
        county: true,
        profileWeight: [profile(r,points[a+3]),profile(r,points[c+3])],
      };
    if ((flags&32) && splitJunctions.has(r.junction)) {
      const fan = junctionApron(v.points, junctionById.get(r.junction));
      v.splitInside = fan[0][0]===fan[2][0] && fan[0][2]===fan[2][2] ? 0 : 1;
    } else if (flags & 32) {
      v.profileWeight=[0,0];
      v.markingPoints = v.points;
      v.points = junctionApron(v.points, junctionById.get(r.junction));
    }
    if (r.accessTransition) {
      const soil = (s) => {
        const t = Math.min(60, r.length * 0.45),
          start = Math.min(18, t * 0.3);
        return r.accessTransition.from === "asphalt"
          ? smooth(start, t, s)
          : 1 - smooth(r.length - t, r.length - start, s);
      };
      v.finish = [
        [soil(v.fromS), 1],
        [soil(v.toS), 1],
      ];
    }
    const rawOffset=manifest.pavementOffsets?.[i];
    const offset=rawOffset===-1 ? undefined : rawOffset;
    // Each appended batch has its own local cutter dictionary.
    const origin=offset>=manifest.peninsula?.pavingOrigin
      ? manifest.peninsula.pavingOrigin : manifest.crosstown?.origin;
    const cuts = v.splitInside!==undefined ? null :
      decodePavement(pavement,offset,offset>=origin ? origin : 0);
    const pad=crossings.get(r);
    if(pad && v.toS>=pad.from-5 && v.fromS<=pad.to+5){
      v.crossing=true;
      if(pad.main!==r)paveTurn(v,segments(v.center.x,v.center.z,22,true,15),index=>
        manifest.roads[roadIndex[index]]===pad.main?{points:lanePoints(index,pad.main.width/2)}:null);
    }else if (v.splitInside !== undefined) {
      const {x,y,z}=v.center;
      paveTurn(v,segments(x,z,22,true,15),index=>{
        const other=manifest.roads[roadIndex[index]],k=index*stride;
        if(other===r || (other.kind==='fork'&&splitJunctions.has(other.junction)&&index>i))return null;
        if(Math.abs(points[k+1]-y)>2||Math.abs(points[k]-x)>24||Math.abs(points[k+2]-z)>24)return null;
        return {points:lanePoints(index,other.width/2)};
      });
    } else if (cuts) {
      v.pavement = cuts.faces;
      v.pavementCuts = cuts.cutters;
      if(cuts.cutters.some(c=>!keepCut(c))){
        v.pavementCuts=cuts.cutters.filter(keepCut);
        v.pavement=pavementTriangles(v);
      }
    }
    if(profiled)v.pavement=profileCountyPavement(v,v.pavement||[v.points]);
    if (cellCache.size >= 4096) cellCache.delete(cellCache.keys().next().value);
    cellCache.set(cacheKey, v);
    return v;
  }
  function* cellItemsNear(x, z, radius = 80, owned = false, {decksOnly=false,profiled=true,groundRoadId=null}={}) {
    for (const i of segments(x, z, radius + 16)) {
      const a = i * stride,
        c = a + stride,
        mx = (points[a] + points[c]) / 2,
        mz = (points[a + 2] + points[c + 2]) / 2;
      if(decksOnly&&!(points[a+6]&4)&&manifest.roads[roadIndex[i]].id!==groundRoadId)continue;
      if (
        owned
          ? Math.floor((mx + 32) / 64) !== Math.round(x / 64) ||
            Math.floor((mz + 32) / 64) !== Math.round(z / 64)
          : !(points[a + 6] & 32) &&
            (Math.abs(mx - x) > radius + 12 || Math.abs(mz - z) > radius + 12)
      )
        continue;
      yield cell(i,profiled);
    }
  }
  function cellsNear(x,z,radius=80,owned=false,options){
    return [...cellItemsNear(x,z,radius,owned,options)];
  }
  // Read only the decoded cells owned by one named baked road. Material chart
  // preparation consumes this iterator cooperatively; it never scans the map.
  function* cellItemsForRoad(id,{profiled=true}={}){
    const road=roads.get(id);if(!road)return;
    for(let i=road.start;i<road.start+road.count-1;i++)yield cell(i,profiled);
  }
  function trunkAt(z) {
    const u = clamp(
        (z - COUNTY.trunk.minZ) / COUNTY.trunk.step,
        0,
        trunk.length / 3 - 1,
      ),
      i = Math.min(trunk.length / 3 - 2, Math.floor(u)),
      t = u - i;
    return {
      x: mix(trunk[i * 3], trunk[(i + 1) * 3], t),
      y: mix(trunk[i * 3 + 1], trunk[(i + 1) * 3 + 1], t),
      halfWidth: mix(trunk[i * 3 + 2], trunk[(i + 1) * 3 + 2], t),
    };
  }
  function badlandRoadClearance(x,z,radius){
    let clearance=radius;
    // Raw spatial segments avoid cell decoding (which also classifies rail
    // hazards via terrainAt). No recursion, allocation or growing cache.
    for(let ix=Math.floor((x-radius)/128);ix<=Math.floor((x+radius)/128);ix++)
      for(let iz=Math.floor((z-radius)/128);iz<=Math.floor((z+radius)/128);iz++)
        for(const i of grid.get(key(ix,iz))||[]){
          const a=i*stride,c=a+stride,dx=points[c]-points[a],dz=points[c+2]-points[a+2],
            t=clamp(((x-points[a])*dx+(z-points[a+2])*dz)/(dx*dx+dz*dz||1)),
            distance=Math.hypot(x-points[a]-dx*t,z-points[a+2]-dz*t)-manifest.roads[roadIndex[i]].width*.5;
          clearance=Math.min(clearance,distance);
          if(clearance<=COUNTY_BADLANDS.roadMargin)return clearance;
        }
    // Conservatively retain the complete engineered junction pad, including
    // fan corners beyond either individual road ribbon and their soil bed.
    for(let ix=Math.floor((x-radius)/1024);ix<=Math.floor((x+radius)/1024);ix++)
      for(let iz=Math.floor((z-radius)/1024);iz<=Math.floor((z+radius)/1024);iz++)
        for(const j of gradingGrid.get(key(ix,iz))||[])
          clearance=Math.min(clearance,Math.hypot(x-j.x,z-j.z)-j.radius);
    return clearance;
  }
  function regionalCuttingRoad(x,z){
    const road=roads.get('regional-80');if(!road)return null;
    let best=-1,distance=320*320;
    for(let ix=Math.floor((x-320)/128);ix<=Math.floor((x+320)/128);ix++)
      for(let iz=Math.floor((z-320)/128);iz<=Math.floor((z+320)/128);iz++)
        for(const i of grid.get(key(ix,iz))||[]){
          if(i<road.start||i>=road.start+road.count-1||points[i*stride+6]&4)continue;
          const a=i*stride,c=a+stride,dx=points[c]-points[a],dz=points[c+2]-points[a+2],
            t=clamp(((x-points[a])*dx+(z-points[a+2])*dz)/(dx*dx+dz*dz||1)),
            qx=x-points[a]-dx*t,qz=z-points[a+2]-dz*t,d=qx*qx+qz*qz;
          if(d<distance){distance=d;best=i;}
        }
    return best<0?null:project(best,x,z);
  }
  function terrainAt(x, z) {
    if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ){
      // Continue the complete rendered edge (including its erosion and massif
      // profile), not just the base row. Bounded one-sided samples preserve
      // normals as well as height; they are guaranteed to be inside the atlas.
      const edgeX=clamp(x,b.minX,b.maxX),edgeZ=clamp(z,b.minZ,b.maxZ),sx=Math.sign(x-edgeX),sz=Math.sign(z-edgeZ),epsilon=.01,distance=Math.hypot(x-edgeX,z-edgeZ);
      const edge=terrainAt(edgeX,edgeZ),dx=sx?(edge-terrainAt(edgeX-sx*128,edgeZ))/(sx*128):0,dz=sz?(edge-terrainAt(edgeX,edgeZ-sz*128))/(sz*128):0;
      // Fine rock relief has a short continuation; extending its derivative
      // for kilometres would magnify small grooves into noisy vertical fins.
      const fineDx=distance<256&&sx?(edge-terrainAt(edgeX-sx*epsilon,edgeZ))/(sx*epsilon):dx,
        fineDz=distance<256&&sz?(edge-terrainAt(edgeX,edgeZ-sz*epsilon))/(sz*epsilon):dz;
      return highlands(x,z,extendCountyEdgeSlope(x,z,edge,dx,dz,b,fineDx,fineDz),true);
    }
    const step = terrainStep,
      nx = terrainColumns,
      nz = terrainRows,
      u = clamp((x - b.minX) / step, 0, nx - 1),
      v = clamp((z - b.minZ) / step, 0, nz - 1),
      ix = Math.min(nx - 2, Math.floor(u)),
      iz = Math.min(nz - 2, Math.floor(v));
    const tx=u-ix,tz=v-iz;
    // Bicubic interpolation removes the 64/128 m planar grid from the near
    // terrain. Clamp each row to its enclosing samples to avoid spline spikes
    // at engineered shorelines and city pads.
    const height=terrainCubic(terrainRow(ix,iz-1,tx),terrainRow(ix,iz,tx),terrainRow(ix,iz+1,tx),terrainRow(ix,iz+2,tx),tz),
      // Interpolate shared node gradients. A per-cell bilinear gradient jumps
      // at the atlas lattice and would make slope-driven erosion jump with it.
      dx=mix(mix(terrainSample(ix+1,iz)-terrainSample(ix-1,iz),terrainSample(ix+2,iz)-terrainSample(ix,iz),tx),mix(terrainSample(ix+1,iz+1)-terrainSample(ix-1,iz+1),terrainSample(ix+2,iz+1)-terrainSample(ix,iz+1),tx),tz)/(2*step),
      dz=mix(mix(terrainSample(ix,iz+1)-terrainSample(ix,iz-1),terrainSample(ix+1,iz+1)-terrainSample(ix+1,iz-1),tx),mix(terrainSample(ix,iz+2)-terrainSample(ix,iz),terrainSample(ix+1,iz+2)-terrainSample(ix+1,iz),tx),tz)/(2*step);
    const slope=Math.hypot(dx,dz);
    return (manifest.crosstown?hillGround(x,z):0)+riverHills(x,z,measuredLand(x,z,highlands(x,z,height+terrainDetail(x,z,height,slope)+badlands(x,z,height,slope)+landforms(x,z,height))));
  }
  function grade(x, z, base, distant=false) {
    if (manifest.coast && coastDistance(x, z) < 0)
      return coastHeight(x, z, base);
    for (const station of manifest.interchanges || []) {
      const t = trunkAt(z),
        weight =
          (1 - smooth(450, 1500, Math.abs(x - t.x))) *
          (1 - smooth(900, 1600, Math.abs(z - station)));
      base = mix(base, t.y, weight);
    }
    for (const j of gradingGrid.get(
      key(Math.floor(x / 1024), Math.floor(z / 1024)),
    ) || []) {
      if (Math.abs(x - j.x) > j.radius || Math.abs(z - j.z) > j.radius)
        continue;
      base = mix(
        base,
        j.y,
        1 - smooth(j.radius * 0.5, j.radius, Math.hypot(x - j.x, z - j.z)),
      );
    }
    for (const l of manifest.lakes) {
      const r = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
      base = mix(
        base,
        l.level + Math.max(-18, (r - 1) * 35),
        1 - smooth(1.1, 1.35, r),
      );
    }
    base = riverField.height(x, z, base);
    const q = nearest(x, z, { ground: true, radius: COUNTY_GRADING_RADIUS });
    let h = base;
    if (q) {
      h=gradedRoadBank(base,q.y,q.distance,q.width,{surface:q.road.surface,x,z,seed:manifest.seedNumber});
    }
    if(q&&z < -43000 && z > -44000 && x < -30000){
      const start=shoreOffsets.get(q.edge);
      if(start!==undefined)h=greywaterGrade(h,q,start);
    }
    let cutting=regionalCuttingWeight(x,z);
    if(cutting>0){
      // Reuse the ordinary nearest result in the inner corridor. Only the
      // diagnosed outer cutting needs another bounded raw-grid lookup.
      const cut=q?.road.id==='regional-80'?q:regionalCuttingRoad(x,z);
      if(cut&&base-cut.y>12){
        cutting*=smooth(12,30,base-cut.y);
        // An intersecting road always keeps its complete support bed. This
        // protection reaches unity at the existing query boundary, so no
        // discontinuity appears when the other road leaves the result set.
        if(q&&q.road.id!=='regional-80')cutting*=smooth(q.width*.5+COUNTY_ROAD_SUPPORT_MARGIN,COUNTY_GRADING_RADIUS,q.distance);
        const wider=gradedRoadBank(base,cut.y,cut.distance,cut.width,{surface:cut.road.surface,x,z,seed:manifest.seedNumber,maxRadius:320,cutRatio:cut.lateral<0?3.2:2.5});
        h=mix(h,Math.min(h,wider),cutting);
      }
    }
    const trunk = trunkAt(z),
      offset = Math.abs(x - trunk.x);
    if (
      z >= COUNTY.trunk.minZ &&
      z <= COUNTY.trunk.maxZ &&
      offset < trunk.halfWidth + 6 &&
      !manifest.bridges.some((b) => z >= b.start && z <= b.end)
    )
      h = mix(
        h,
        trunk.y,
        1 - smooth(trunk.halfWidth + 1, trunk.halfWidth + 6, offset),
      );
    const lot = districts.influence(x, z);
    if (lot)
      h = mix(
        h,
        lot.height,
        lot.weight *
          (q ? smooth(q.width / 2 + 1, q.width / 2 + 4, q.distance) : 1),
      );
    // Filled junction corners extend beyond the individual turning centreline.
    // Keep lot/terrain feathering below the same triangular driving surface.
    if (!q || q.distance > q.width / 2)
      for (const i of apronGrid.get(
        key(Math.floor(x / 128), Math.floor(z / 128)),
      ) || []) {
        const y = roadHeightOn(apronSurface(i), [x, 0, z]);
        if (y !== null) {
          h = y - 0.055;
          break;
        }
      }
    // Bridge clearance is applied last: nearby building foundation feathering
    // must never raise the earth back through a deck or its underside.
    const deck = nearest(x, z, { radius: 24 });
    if (deck?.structure === "deck" && deck.distance < deck.width / 2 + 8)
      h = mix(
        h,
        Math.min(h, deck.underY - 0.8),
        1 - smooth(deck.width / 2 + 2, deck.width / 2 + 8, deck.distance),
      );
    // The low-detail mesh spans 16 m per side. A single high corner can
    // otherwise cover an entire proxy lane until the detailed owner loads.
    // Limit only terrain above the road bed, feathering beyond the diagonal.
    if(distant&&q){
      const edge=q.distance-q.width*.5,diagonal=16*Math.SQRT2;
      let bed=q.y-.09-.024*Math.max(0,q.distance-1);
      // A grid corner between two roads can belong to the higher one.
      // Check the lower alignment too, without flattening adjacent hills,
      // ramp ends, or the space beneath grade-separated bridge decks.
      if(!q.road.urban && edge<diagonal){
        for(const i of segments(x,z,24,true,diagonal)){
          const a=i*stride,b=a+stride;
          if(manifest.roads[roadIndex[i]]===q.road || (points[a+6]&4) || Math.min(points[a+1],points[b+1])>=bed)continue;
          const dx=points[b]-points[a],dz=points[b+2]-points[a+2];
          const t=((x-points[a])*dx+(z-points[a+2])*dz)/(dx*dx+dz*dz||1);
          if(t<0||t>1)continue;
          const d=Math.hypot(x-points[a]-t*dx,z-points[a+2]-t*dz);
          if(d<diagonal)bed=Math.min(bed,mix(points[a+1],points[b+1],t)-.09+.1*Math.max(0,d-14));
        }
      }
      h=mix(Math.min(h,bed),h,smooth(diagonal,diagonal+15,edge));
    }
    return h;
  }
  // Access intervals share the immutable atlas lifetime. Merge overlaps per
  // side so a single predecessor query also covers nested entrances.
  const entrances = new Map();
  for (const {side, minZ, maxZ} of manifest.access) {
    if (!entrances.has(side)) entrances.set(side, []);
    entrances.get(side).push({minZ, maxZ});
  }
  for (const spans of entrances.values()) {
    spans.sort((a, b) => a.minZ - b.minZ);
    let count = 0;
    for (const span of spans) {
      const prev = spans[count - 1];
      if (prev && span.minZ <= prev.maxZ) prev.maxZ = Math.max(prev.maxZ, span.maxZ);
      else spans[count++] = span;
    }
    spans.length = count;
  }
  function access(side, z) {
    const spans = entrances.get(side);
    if (!spans) return false;
    let lo = 0, hi = spans.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (spans[mid].minZ <= z) lo = mid + 1;
      else hi = mid;
    }
    return lo > 0 && z <= spans[lo - 1].maxZ;
  }
  function excludes(x, z, margin = 0) {
    const q = nearest(x, z, { radius: 32 + margin });
    if (q && q.distance < q.width / 2 + margin) return true;
    for (
      let ix = Math.floor((x - margin) / 128);
      ix <= Math.floor((x + margin) / 128);
      ix++
    )
      for (
        let iz = Math.floor((z - margin) / 128);
        iz <= Math.floor((z + margin) / 128);
        iz++
      )
        for (const i of apronGrid.get(key(ix, iz)) || [])
          // The same immutable apron points; a clearance query needs no render
          // pavement, rail classification or repeated render-cache promotion.
          if (containsRoadPolygon(apronSurface(i).points, x, z, margin)) return true;
    return false;
  }
  function waterLevelAt(x, z) {
    if (manifest.coast && coastDistance(x, z) < 0) return manifest.coast.level;
    if (!insideCounty(x, z)) return 0;
    for (const l of manifest.lakes)
      if (Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1) return l.level;
    const river = riverField.at(x, z);
    if (river) return river.level;
    return null;
  }
  // Grass samples introduce thousands of unique z coordinates per tile.
  // A fresh Map.keys() iterator on every eviction skips an increasing number
  // of deleted entries. Track the same FIFO order in fixed storage instead.
  const regionOrder = new Float64Array(1024);
  let regionCursor=0;
  const regionKeys = new WeakMap();
  function regionAt(z) {
    const cached=sampleCache.get(z);
    if(cached)return cached;
    const u = clamp(
        (z - regions.minZ) / regions.step,
        0,
        regions.samples.length - 1,
      ),
      i = Math.min(regions.samples.length - 2, Math.floor(u)),
      t = u - i,
      a = regions.samples[i],
      c = regions.samples[i + 1],
      r = { ...(t < 0.5 ? a : c), weights: {} };
    let keys = regionKeys.get(a);
    if (!keys) {
      keys = {numeric:Object.keys(a).filter(k=>typeof a[k]==="number" && !["index","coreIndex","seed","z"].includes(k)),weights:Object.keys(a.weights)};
      regionKeys.set(a,keys);
    }
    for (const k of keys.numeric) r[k] = mix(a[k], c[k], t);
    for (const k of keys.weights)
      r.weights[k] = mix(a.weights[k], c.weights[k], t);
    if(sampleCache.size===regionOrder.length)sampleCache.delete(regionOrder[regionCursor]);
    regionOrder[regionCursor]=z;
    regionCursor=(regionCursor+1)%regionOrder.length;
    sampleCache.set(z, r);
    return r;
  }
  let cableSpan=true;
  function* supportItemsNear(x, z, radius = 80, groundAt = terrainAt) {
    for (const i of segments(x, z, radius)) {
      const a = i * stride;
      if (
        !(points[a + 6] & 4) ||
        Math.floor(points[a + 3] / 32) ===
          Math.floor(points[a + stride + 3] / 32)
      )
        continue;
      const c = cell(i,false),
        p = c.center;
      // The central tidal channel hangs from two portal bents. Keep the
      // approach bents, including the ones hidden by the abutment slope.
      // Rendering, distant silhouettes and Jolt use this same iterator.
      if(cableSpan&&c.edge===SAW_CREEK.road&&c.index>=SAW_CREEK.towerA&&c.index<SAW_CREEK.towerB)continue;
      if (Math.abs(p.x - trunkAt(p.z).x) < trunkAt(p.z).halfWidth + 4) continue;
      // The lower street must stay driveable as well as the bridge deck.
      // Leave the crossing span clear; adjacent regularly spaced piers carry it.
      const lower = nearest(p.x, p.z, { ground: true, radius: 18 });
      if (lower && lower.distance < lower.width / 2 + 4) continue;
      const ground = groundAt(p.x, p.z),
        top = p.y - 1.2,
        h = top - ground;
      if (h > 1.4) {
        const capHeight = Math.min(1.2, 0.65 + h * 0.016),
          depth = Math.max(0.9, Math.min(1.9, h * 0.045)),
          rotationY = Math.atan2(points[a + 4], points[a + 5]),
          halfWidth=Math.max(0.7,Math.min(1.6,h*.035)),co=Math.cos(rotationY),si=Math.sin(rotationY);
        // A flat pier foot cannot stop at the centre ground sample on a sloped
        // riverbed. Seat the whole rotated footprint below its lowest corner.
        // Five bounded terrain queries per yielded pier; cap, girder contact,
        // column width and draw count retain their original geometry.
        let foundation=ground;
        for(const dx of [-halfWidth,halfWidth])for(const dz of [-depth,depth])foundation=Math.min(foundation,groundAt(p.x+co*dx+si*dz,p.z-si*dx+co*dz));
        foundation-=.35;
        const columnHeight=top-foundation;
        yield {
          id: `${c.id}:pier`,
          x: p.x,
          y: foundation + columnHeight / 2,
          z: p.z,
          height: columnHeight,
          groundY:ground,
          foundationY:foundation,
          width: c.width,
          halfExtents: [
            halfWidth,
            columnHeight / 2,
            depth,
          ],
          rotationY,
          cap: {
            id: `${c.id}:crosshead`,
            x: p.x,
            y: top - capHeight / 2 - 0.14,
            z: p.z,
            halfExtents: [
              Math.max(3.5, c.width - 0.9) / 2,
              capHeight / 2,
              depth * 1.1,
            ],
            rotationY,
          },
        };
      }
    }
  }
  function supportsNear(x,z,radius=80,groundAt=terrainAt){
    return [...supportItemsNear(x,z,radius,groundAt)];
  }
  return {
    manifest,
    sites,
    roads,
    districts,
    streaming,
    riverField,
    junctionNodes,
    trunkNodes,
    splitJunctions,
    get greywater(){return this.greywaterTiles??=indexGreywater(roads,points);},
    roadWoods:manifest.peninsula ? indexRoadWoods(manifest,points,splitJunctions) : null,
    points,
    trunkAt,
    terrainAt,
    passHabitat:passes.habitat,
    nearest,
    candidates,
    surfacesNear,
    cellsNear,
    cellItemsNear,
    cellItemsForRoad,
    // Look up the neighbouring panel even across a streaming tile boundary.
    roadCell(road,index){
      const r=roads.get(road);
      return r && index>=0 && index<r.count-1 ? cell(r.start+index) : null;
    },
    grade,
    access,
    excludes,
    waterLevelAt,
    regionAt,
    // If the remote steelwork fails to load on approach, keep the
    // original piers under the open channel as tiles are built.
    useCreekPiers(){cableSpan=false;},
    supportsNear,
    supportItemsNear,
    inside: insideCounty,
    trunkActive: (z) => z >= COUNTY.trunk.minZ && z <= COUNTY.trunk.maxZ,
    get cacheSize() {
      return cellCache.size;
    },
    get railSafety(){return {...railStats};},
    get queryIndexState(){return {buckets:queryIndexes.size,bytes:queryIndexBytes,builds:queryIndexBuilds,maximumBuckets:COUNTY_QUERY_INDEX_BUDGET.buckets,maximumBytes:COUNTY_QUERY_INDEX_BUDGET.bytes};},
    clear() {
      cellCache.clear();
      roadGrid?.grid.clear();roadGrid?.apronGrid.clear();
      sampleCache.clear();regionCursor=0;
      queryIndexes.clear();queryIndexBytes=0;
    },
  };
}
