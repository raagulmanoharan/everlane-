import {crossStreetTerrace} from './county-building-massing.js';

// Reuse the building kit. The entire block shares a construction period and
// level of vacancy, including stretches split into several junction arcs.
// Near shells and the distant skyline must agree on the dominant wall.
const wharf={wall:1,closed:.62,sign:.12,shutters:true};
const mills={wall:3,closed:.51,sign:.23,shutters:true};
const market={wall:0,closed:.30,sign:.81,shutters:true};
const flats={wall:2,closed:.09,sign:.06};
const row={wall:0,closed:.17,sign:.13};
const offices={wall:2,closed:.21,sign:.36};
const local={wall:null,closed:.22,sign:1};

// Transitions follow the actual frontage survey. The old eastern shopping
// street ends before the power corridor. No housing extends onto the fill.
const corridors={
  'cross-2-4':[[510,offices],[920,market],[1350,row],[1840,mills],
    [2290,flats],[2700,market],[3250,offices],[3590,wharf],[4030,row],[Infinity,mills]],
  'regional-163/part-0-2':[[350,flats],[705,market],[1170,row],[1520,offices],
    [1870,mills],[2260,flats],[Infinity,row]],
  'regional-163':[[390,mills],[885,row],[1270,flats],[1740,market],[Infinity,mills]],
  'coast-feeder-68':[[550,wharf],[890,mills],[1240,market],[1690,row],[2100,flats],
    [2460,wharf],[2890,offices],[3350,market],[3910,mills],[4320,row],[Infinity,flats]],
  'belt--8-3/part-7-2':[[485,flats],[980,row],[1400,market],[1850,offices],
    [2510,mills],[2950,wharf],[3480,market],[3810,row],[4240,flats],[Infinity,mills]]
};
// Workers' housing faced the mill gates. Later commercial infill followed
// a different property boundary, seldom exactly opposite the old one.
const opposite=new Map([[wharf,row],[mills,flats],[market,offices],
  [flats,market],[row,mills],[offices,wharf]]);
export function frontage(lot){
  if(!lot.fogTown||lot.crosstown||lot.pilotRole||lot.pilotCentre)return local;
  const street=corridors[lot.countyRoad];
  if(street){
    const other=lot.side>0;
    const s=lot.station+(other?119:0);
    for(const [end,period] of street)if(s<end)return other?opposite.get(period):period;
  }
  const {x,z}=lot;
  switch(lot.countyDistrict){
    case 'greyhaven':
      // Quay sheds grade into the ring of shops and uphill tenements.
      if(x<-32750||z<-37100)return wharf;
      if(Math.abs(Math.hypot(x+32019,z+35500)-1120)<215)return market;
      return z>-34700?(x<-31000?mills:row):flats;
    case 'mere-city':
      if(x<-10800&&z<-21900)return x<-12560?mills:x<-12110?row:x<-11730?market:x<-11310?flats:wharf;
      if(z<-23040&&x>-7400)return z<-25060?mills:z<-24660?row:z<-24200?flats:z<-23880?market:offices;
      if(z>-18850&&x<-9700)return z>-16690?row:z>-17310?offices:flats;
      if(lot.height>24)return offices;
      return lot.architectureFamily==='terrace'?row:market;
    case 'dunwich':
      if(z<-55700)return mills;
      if(x<7700)return row;
      if(x<8360)return market;
      return z>-54200?flats:x<8800?offices:x<9210?mills:row;
    default:return local;
  }
}

export function frontageWall(kit,lot,period=frontage(lot)){
  const finish=kit.storyWall?.(lot);if(finish)return finish;
  if(crossStreetTerrace(lot)){
    if(lot.facadeTone===1&&kit.townWalls[2])return kit.townWalls[2];
    if(lot.facadeTone===3&&kit.townWalls[1])return kit.townWalls[1];
  }
  // Small repairs on individual parcels interrupt long runs of one finish.
  const tone=period.wall===null||lot.facadeTone===4?(lot.facadeTone||0):period.wall;
  return period.wall===3&&tone===3&&kit.brick?kit.brick:kit.townWalls[tone%kit.townWalls.length];
}
