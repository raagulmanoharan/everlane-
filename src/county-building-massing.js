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

// The long paired terraces on the cross street include converted mill
// premises. Use the surveyed finish code for the frontage and its proxy.
// No change to party walls, roof volumes, parcels or collision.
export function crossStreetTerrace(lot){
  return lot.countyRoad==='cross-2-4'&&lot.fogTown&&lot.architectureFamily==='terrace'
    &&!lot.crosstown&&!lot.pilotRole&&!lot.pilotCentre;
}

/** Block-level material/massing stays coherent, while neighbouring premises
 * have distinct real construction systems. Stable lot order avoids the unlucky
 * all-identical random draw that flattened entire visible streets. */
export function countyBuildingElevation(lot){
  if(crossStreetTerrace(lot)){
    if(lot.facadeTone===1)return elevations['bay-front'];
    if(lot.facadeTone===2)return elevations.warehouse;
  }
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

/** Boxes use local +Z away from the street. Roofs are triangular prisms with a
 * ridge along local X, matching the existing village roof orientation. */
export function countyBuildingMassing(lot) {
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
  return {family,masses,roofs,storey,elevation:lot.fogTown?countyBuildingElevation(lot):null,frontages:masses.map((m,index)=>({index,x:m.x,z:m.z-m.d/2,width:m.w,height:m.h,baseY:m.y-m.h/2,storey}))};
}

/** Meter-scaled roof triangles, outward winding, no Three.js dependency. */
export function countyRoofTriangles(r) {
  const a=[r.x-r.w/2,r.y,r.z-r.d/2],b=[r.x+r.w/2,r.y,r.z-r.d/2],
    c=[r.x-r.w/2,r.y,r.z+r.d/2],d=[r.x+r.w/2,r.y,r.z+r.d/2],
    e=[r.x-r.w/2,r.y+r.rise,r.z],f=[r.x+r.w/2,r.y+r.rise,r.z];
  return [a,e,b,b,e,f,c,d,e,d,f,e,a,c,e,b,f,d];
}
