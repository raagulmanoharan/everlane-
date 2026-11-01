import Alea from 'alea';

/** Height has its own seed stream so a skyline change cannot shuffle parcels. */
export function buildingHeight(lot,seed,kind){
 const r=Alea('building-skyline-v1',String(seed),String(lot.id??lot.index),kind);
 const pick=values=>values[Math.floor(r()*values.length)],urban=!!lot.fogTown;
 const ranges={
  detached:[1,2,2,3],row_houses:urban?[2,3,3,4]:[2,2,3],
  apartments:urban?[4,5,6,7,8]:[3,4,5,6],
  courtyard_condos:urban?[3,4,5,6]:[2,3,4],
  town:lot.type==='hall'?[4,5,6]:Math.abs(lot.centerDistance??0)<60?[3,4,5,6,7]:[2,3,4,5],
  roadside_tower:[6,7,8,9,10],
 };
 const floors=lot.skylineAnchor?pick([9,10,11]):pick(ranges[kind]);
 const floorHeight=(kind==='town'||kind==='roadside_tower'?3.05:2.8)+r()*.32;
 return {floors,floorHeight,height:floors*floorHeight+.25,
  setbackFloors:floors>=7?3+Math.floor(r()*3):0,
  wingFloors:Math.max(2,floors-1-Math.floor(r()*2))};
}
