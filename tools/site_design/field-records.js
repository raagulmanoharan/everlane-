// Index and codec shared by the opt-in review, trace packer and offline tests.
// Uniform sample intervals need no per-frame timestamps.
export const hz=15;
export const sites=[
  ['high-pass','High Pass'],
  ['crescent','Crescent Water'],
  ['greyhaven_field','Greyhaven Picture Field'],
  ['sound','The Narrows'],
  ['west-reach','West Reach'],
  ['dunwich','Dunwich','street'],
  ['crosstown','Crosstown Hill','street'],
  ['keeper_pier','Mere Lantern Wharf','campus'],
  ['north_observatory','North Meridian Observatory','campus'],
  ['last_mile_overlook','Last Mile Survey Terrace','campus'],
  ['reservoir_steps','Stillwater Gauge House','campus'],
  ['orchard_screen','Orchard Picture Field','campus'],
  ['departure_court','Mere Departure Court','campus'],
  ['relay_garden','Hollow Relay Station','campus'],
  ['blue_hour_lido','Blue Hour Baths','campus'],
  ['echo_underpass','Return Crossing','campus'],
  ['winter_conservatory','Morrow Winter Garden','campus'],
  ['hollow_grove','The Old-Growth Grove','campus'],
  ['sad_hill','Sad Hill Cemetery','campus']
].map(([id,name,group='scenic'])=>({id,name,group,
  clips:group==='campus'?['approach','parking']:group==='street'?['street']:['drive']}));
export const keyFor=(site,clip)=>site.id+'-'+clip;

// World XYZ (mm), XYZW quaternion components (1e-5), signed speed (cm/s).
// Quantise before taking integer differences to avoid accumulated drift.
export const scales=[1000,1000,1000,1e5,1e5,1e5,1e5,100];
export function decodeTrace(data){
  if(!Array.isArray(data)||!data.length||data.length%scales.length||!data.every(Number.isSafeInteger))
    throw Error('Incomplete drive recording');
  const previous=scales.map(()=>0),frames=[];
  for(let i=0;i<data.length;i+=scales.length){
    const values=scales.map((scale,j)=>(previous[j]+=data[i+j])/scale);
    const quaternion=values.slice(3,7),norm=Math.hypot(...quaternion);
    if(Math.abs(norm-1)>.0001)throw Error('Invalid recorded rotation');
    frames.push({t:frames.length/hz,position:values.slice(0,3),quaternion:quaternion.map(n=>n/norm),speed:values[7]});
  }
  return frames;
}
