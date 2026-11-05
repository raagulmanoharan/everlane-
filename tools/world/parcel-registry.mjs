// Offline identity migration: preserve complete existing records, including their
// legacy numeric seeds. New authored parcels use address-local random streams.
import Alea from 'alea';
import {createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest('hex');
export function parcelAddress(lot){
 if(!lot.countyDistrict||!lot.countyRoad||!Number.isFinite(lot.station)||![-1,1].includes(lot.side))throw Error('Parcel needs district, road, finite station and side');
 return JSON.stringify([lot.countyDistrict,lot.countyRoad,Math.round(lot.station*1000),lot.side]);
}
export function migrateParcels(manifest){
 const ids=new Set(),addresses=new Set();
 const parcels=manifest.districtLots.map(lot=>{
  const address=parcelAddress(lot);
  if(ids.has(lot.id)||addresses.has(address))throw Error('Ambiguous legacy parcel identity: '+lot.id);
  ids.add(lot.id);addresses.add(address);
  return {address,originalId:lot.id,originalIndex:lot.index,lot:structuredClone(lot)};
 });
 return {version:1,parcels};
}
export function createAuthoredParcel(template,placement){
 const lot={...structuredClone(template),...placement},address=parcelAddress(lot),key=digest(address);
 const facade=Alea(address,'facade-v1'),dressing=Alea(address,'dressing-v1');
 lot.id=`parcel-v2:${lot.countyDistrict}:${key.slice(0,24)}`;
 lot.index=2000000000+parseInt(key.slice(0,11),16);
 lot.variant=Math.floor(facade()*3);lot.facadeTone=Math.floor(facade()*5);
 lot.decay=.5+dressing()*.4;lot.signVariant=Math.floor(dressing()*18);
 return lot;
}
export function applyParcelEdits(registry,{remove=[],replace=[],add=[]}={}){
 if(registry.version!==1)throw Error('Unknown parcel registry version');
 const original=new Map(registry.parcels.map(r=>[r.originalId,r]));
 for(const id of remove)if(!original.has(id))throw Error('Unknown removed parcel: '+id);
 const replacements=new Map();
 for(const lot of replace){
  const old=original.get(lot.id);
  if(!old||replacements.has(lot.id)||remove.includes(lot.id)||lot.index!==old.originalIndex)throw Error('Replacement must retain an existing unique identity and numeric seed');
  replacements.set(lot.id,lot);
 }
 const removed=new Set(remove),lots=registry.parcels.filter(r=>!removed.has(r.originalId)).map(r=>structuredClone(replacements.get(r.originalId)||r.lot));
 for(const lot of add)lots.push(structuredClone(lot));
 const ids=new Set(),addresses=new Set(),indices=new Set();
 for(const lot of lots){
  const address=parcelAddress(lot);
  if(ids.has(lot.id)||addresses.has(address)||indices.has(lot.index))throw Error('Duplicate parcel identity/address/appearance seed');
  ids.add(lot.id);addresses.add(address);indices.add(lot.index);
 }
 return lots;
}
