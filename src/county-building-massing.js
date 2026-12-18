// Pure shared silhouette contract. Near facades, far proxies and offline parcel
// colliders consume the same occupied masses; no random work occurs per frame.
const hash = (value) => {
  let h = 2166136261;
  for (const c of String(value)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
export const COUNTY_BUILDING_FAMILIES = ["masonry", "terrace", "loft", "stepped"];
export const COUNTY_MASONRY_TREATMENTS = ['warehouse','bay-front','civic'];
const elevations={
  warehouse:{name:'warehouse',bayWidth:5,windowWidth:3.4,windowHeight:1.95,wallInset:.30,paired:false},
  'bay-front':{name:'bay-front',bayWidth:4.6,windowWidth:2.25,windowHeight:1.78,wallInset:.40,paired:false},
  civic:{name:'civic',bayWidth:5.4,windowWidth:1.10,windowHeight:1.88,wallInset:.34,paired:true},
};

/** Block-level material/massing stays coherent, while neighbouring premises
 * have distinct real construction systems. Stable lot order avoids the unlucky
 * all-identical random draw that flattened entire visible streets. */
export function countyBuildingElevation(lot){
  if(countyBuildingFamily(lot)!=='masonry')return null;
  const numeric=Number(String(lot.id).split(':').at(-1));
  const ordinal=Number.isFinite(numeric)?numeric:Math.floor(hash(lot.id)*65536);
  const phase=Math.floor(hash(lot.streetBlock||lot.countyRoad||lot.countyDistrict||'county')*3);
  return elevations[COUNTY_MASONRY_TREATMENTS[(ordinal+phase)%3]];
}

export function countyElevationColumns(length,elevation,side=false){
  const requested=elevation?(side?elevation.bayWidth*.94:elevation.bayWidth):(side?3.6:3.05),
    count=Math.max(2,Math.floor(length/requested)),pitch=length/count,columns=[];
  for(let bay=0;bay<count;bay++){
    const center=-length/2+(bay+.5)*pitch;
    for(const shift of elevation?.paired?[-.76,.76]:[0])columns.push({offset:center+shift,bay});
  }
  return {count,pitch,columns};
}

export function countyBuildingFamily(lot) {
  if (COUNTY_BUILDING_FAMILIES.includes(lot.architectureFamily)) return lot.architectureFamily;
  const street = lot.countyRoad || lot.countyDistrict || lot.villageId || lot.id;
  const block = Math.floor((lot.station || 0) / 180);
  const n = hash(`${street}:${block}:architecture`);
  if (lot.height < 21 && (lot.countyDistrict === "greyhaven" || n < .20)) return "loft";
  if (n < .48) return "terrace";
  if (n > .76 && lot.height > 18) return "stepped";
  return "masonry";
}

// Greyhaven port road. Retain the parcels and rear boundaries, vary the
// street wall using the existing warehouse, terrace and shopfront kits.
const portFrontages=new Map([
  ['greyhaven:lot:1182',['masonry',2,1.4]],
  ['greyhaven:lot:1184',['loft',4,0]],
  ['greyhaven:lot:1186',['terrace',3,.8]],
  ['greyhaven:lot:1187',['masonry',2,2.4]],
  ['greyhaven:lot:1189',['loft',5,.5]],
  ['greyhaven:lot:1190',['masonry',2,3.1]],
  ['greyhaven:lot:1191',['terrace',4,0]],
  ['greyhaven:lot:1192',['loft',4,1.1]],
  ['greyhaven:lot:1193',['masonry',3,.8]],
  ['greyhaven:lot:1195',['loft',2,2.2]],
  ['greyhaven:lot:1196',['terrace',4,0]],
]);

// Resolve designs after spatial lookup. Preserve the identity of the
// original indexed parcel and share the building with Jolt and the camera.
const buildings=new WeakMap();
export function buildingForLot(lot){
  if(lot.countyRoad!=='greyhaven-radial-8/part-2-2'||lot.setback!==undefined)return lot;
  const design=portFrontages.get(lot.id);
  if(!design)return lot;
  if(buildings.has(lot))return buildings.get(lot);
  const [architectureFamily,floors,setback]=design;
  const building={...lot,architectureFamily,floors,height:lot.height+(floors-lot.floors)*lot.floorHeight,setback};
  building.colliders=buildMassing(building).masses.map(m=>({
    center:[m.x,m.y,m.z],halfExtents:[m.w/2,m.h/2,m.d/2],
  }));
  buildings.set(lot,building);
  return building;
}

export function countyBuildingMassing(lot){
  return buildMassing(buildingForLot(lot));
}

/** Boxes use local +Z away from the street. Roofs are triangular prisms with a
 * ridge along local X, matching the existing village roof orientation. */
function buildMassing(lot) {
  const w = lot.width, d = lot.depth, h = lot.height, storey = lot.floorHeight || 2.9;
  const masses = [], roofs = [], family = lot.fogTown ? countyBuildingFamily(lot) : "village";
  const box = (x, base, z, width, height, depth) => masses.push({x,y:base+height/2,z,w:width,h:height,d:depth,role:"wall"});
  const roof = (m, rise) => roofs.push({x:m.x,y:m.y+m.h/2,z:m.z,w:m.w,d:m.d,rise,role:"roof"});
  if (lot.crosstown && lot.crosstown !== 'side') {
    box(0,0,0,w,h,d);
  } else if (!lot.fogTown) {
    box(0,0,0,w,h,d); roof(masses[0],lot.roofRise || 1.7);
  } else if (family === "terrace") {
    const split = w*.5, lower = h > storey*3 ? h-storey : h;
    box(-w*.25,0,0,split,h,d);
    box(w*.25,0,0,split,lower,d);
    if(h<18) for(const m of masses) roof(m,Math.min(1.8,d*.10));
  } else if (family === "loft") {
    box(-w*.13,0,0,w*.74,h,d);
    box(w*.37,0,d*.12,w*.26,Math.max(storey*2,h-storey*2),d*.76);
  } else if (family === "stepped") {
    const podium = Math.min(storey*3,h*.36);
    box(0,0,0,w,podium,d);
    box(-w*.07,podium,d*.075,w*.78,h-podium,d*.77);
    box(w*.335,podium,d*.23,w*.20,Math.max(storey,h*.22),d*.42);
  } else {
    const podium = h>20 ? storey*2 : h;
    box(0,0,0,w,podium,d);
    if(podium<h) box(0,podium,d*.045,w*.90,h-podium,d*.90);
  }
  if(lot.setback){
    // Only recess the street face. No encroachment on the next parcel.
    for(const m of masses.concat(roofs)){m.z+=lot.setback/2;m.d-=lot.setback;}
  }
  return {family,masses,roofs,storey,elevation:lot.fogTown?countyBuildingElevation(lot):null,frontages:masses.map((m,index)=>({index,x:m.x,z:m.z-m.d/2,width:m.w,height:m.h,baseY:m.y-m.h/2,storey}))};
}

/** Meter-scaled roof triangles, outward winding, no Three.js dependency. */
export function countyRoofTriangles(r) {
  const a=[r.x-r.w/2,r.y,r.z-r.d/2],b=[r.x+r.w/2,r.y,r.z-r.d/2],
    c=[r.x-r.w/2,r.y,r.z+r.d/2],d=[r.x+r.w/2,r.y,r.z+r.d/2],
    e=[r.x-r.w/2,r.y+r.rise,r.z],f=[r.x+r.w/2,r.y+r.rise,r.z];
  return [a,e,b,b,e,f,c,d,e,d,f,e,a,c,e,b,f,d];
}
