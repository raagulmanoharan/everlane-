import Alea from 'alea';
import {extendResidentialBlock} from './residential-blocks.js';
import {isFogTown} from './settlement-style.js';
import {planHousing,housingColliders} from './housing-plan.js';
import {buildingHeight} from './building-height.js';

/** A compact civic center, opposing frontage and thinning domestic edges. */
export function createSettlementLots(village, seed, roadCenter, roadHeight) {
  if (!village || !Number.isFinite(village.z)) return [];
  const villageId = String(village.id ?? `village:${village.index ?? village.z}`);
  const random = Alea('everwild-settlement-v2', String(seed), villageId, String(village.seed ?? 0));
  const fogTown=isFogTown(village,seed);
  const skyline=Alea('settlement-skyline-v1',String(seed),villageId);
  const anchorIndex=fogTown?[2,3,5,6,7][Math.floor(skyline()*5)]:-1;
  const count = fogTown?16:10 + Math.floor(random() * 3);
  const firstSide = random() > .5 ? 1 : -1;
  const form = fogTown?'market_square':['green','market_square','forecourt'][Math.floor(random()*3)];
  const spacing=.94+random()*.12;
  // Hall and shop share a public space; an opposing pair makes a street room.
  // Outer plots are staggered, rather than alternating evenly along the highway.
  const slots=fogTown?[[-15,1,'hall'],[17,1,'shop'],[-13,-1,'cottage'],[15,-1,'cottage'],[-49,1,'cottage'],[43,1,'cottage'],[-39,-1,'cottage'],[41,-1,'cottage'],[-75,1,'cottage'],[69,1,'barn'],[-65,-1,'cottage'],[67,-1,'cottage'],[-101,1,'cottage'],[95,1,'cottage'],[-91,-1,'cottage'],[93,-1,'cottage']]:[[-15,1,'hall'],[17,1,'shop'],[-13,-1,'cottage'],[15,-1,'cottage'],[-49,1,'cottage'],[51,1,'cottage'],[-50,-1,'cottage'],[53,-1,'cottage'],[-86,1,'cottage'],[88,-1,'barn'],[-87,-1,'cottage'],[89,1,'cottage']];
  const lots = [];
  for (let i = 0; i < count; i++) {
    const [along,orientation,type]=slots[i],q=along/100;
    const routeZ=village.z+along*spacing+(random()-.5)*3;
    const side=orientation*firstSide;
    const floors = fogTown?(type==='hall'?2:2+(random()>.45?1:0)):type === 'shop' || type === 'cottage' && Math.abs(q)<.8 && random()>.36 ? 2 : 1;
    const width = fogTown?13+random()*2.5:type === 'hall' ? 10.2 + random() * 1.0 : type === 'shop' ? 11.4 + random() * 1.3 : type === 'barn' ? 11 + random() * 1.5 : 7.6 + random() * 3;
    const depth = type === 'hall' ? 7.6 : type === 'shop' ? 7.2 : type === 'barn' ? 8.1 : 5.8 + random() * 1.5;
    let height = fogTown?floors*2.6+.5:type === 'hall' ? 4.15 : type === 'shop' ? 5.4 : type === 'barn' ? 3.8 : floors === 2 ? 5.15 : 2.85;
    const offset = fogTown&&type!=='hall'?13.3+random()*.6:type === 'hall' ? 30+(form==='forecourt'?2:0) : type === 'shop' ? 18.2 : 15.8+random()*3.8+Math.abs(q)*2.5;
    const slope = (roadCenter(routeZ + 1) - roadCenter(routeZ - 1)) / 2;
    const nx = side / Math.hypot(1, slope), nz = -side * slope / Math.hypot(1, slope);
    const id = `${villageId}:lot:${i}`;
    const variant = Math.floor(random() * 3), decay = .35 + random() * .55;
    const lot = {
      id, index: id, villageId, settlement: true, type, routeZ, roadX: roadCenter(routeZ), side,
      angle: Math.atan2(nx, nz), nx, nz,
      x: roadCenter(routeZ) + nx * offset, y: roadHeight(routeZ) + .12, z: routeZ + nz * offset,
      width, depth, height, floors, rooms: 1, offset,
      near: 8.2, far: offset + depth / 2 + 2, lotHalfWidth: width / 2 + (variant === 2 && type === 'cottage' ? 2.45 : 1.55),
      variant, decay, fogTown, signVariant:Math.floor(random()*18), district:fogTown?'old_service_town':'village', villageForm:form, facadeTone:Math.floor(random()*5), roofRise: type === 'barn' ? 2.0 : 1.3 + random() * .65,
      litWindows: (type === 'shop' || type === 'hall') && random() > .55,
      accessHalfWidth: type === 'hall' ? 4.2 : type === 'shop' ? 3.8 : type === 'barn' ? 3.3 : 2.8,
      colliders: [],
    };
    lot.centerDistance=along;lot.skylineAnchor=i===anchorIndex;
    if(lot.skylineAnchor)lot.housingKind='apartments';
    if(fogTown){
      Object.assign(lot,buildingHeight(lot,seed,'town'));height=lot.height;
      // Deeper urban blocks grow behind the existing street frontage. Access,
      // roadside clearance and the seeded parcel spacing stay unchanged.
      const extraDepth=lot.skylineAnchor?5:0;
      lot.depth+=extraDepth;lot.offset+=extraDepth/2;
      lot.x+=nx*extraDepth/2;lot.z+=nz*extraDepth/2;lot.far+=extraDepth;
    }
    const solid = (x, y, z, w, h, d) => lot.colliders.push({ center: [x, y, z], halfExtents: [w / 2, h / 2, d / 2] });
    solid(0, (height - .25) / 2, 0, width, height + .25, lot.depth);
    // A raised doorstep has physical presence without closing the forecourt.
    if(!fogTown)solid(0, .03, -depth / 2 - .40, 1.35, .18, .85);
    else solid(0,.10,0,width+.2,.2,lot.depth+.2);
    if (type === 'hall'&&!fogTown) for (const x of [-1.3, 1.3]) solid(x, 1.25, -depth / 2 - .9, .18, 2.5, .18);
    // Dense centres retain some mixed-use frontage; residential parcels share
    // one recipe for their visible solids, collisions and landscaping footprint.
    if(type==='cottage'&&(!fogTown||i%4!==0)){
      lot.housing=planHousing(lot,seed);lot.floors=lot.housing.floors;lot.height=lot.housing.height;lot.floorHeight=lot.housing.floorHeight;
      lot.far=lot.offset+lot.housing.back+.7;lot.colliders=housingColliders(lot.housing);
    }
    if(type==='hall')lot.commons={id:`${villageId}:commons`,z:routeZ,side,near:7.15,far:offset-depth/2-1.4,halfLength:12.2,form};
    lots.push(lot);
  }
  return extendResidentialBlock(lots,village,seed,roadCenter,roadHeight);
}
