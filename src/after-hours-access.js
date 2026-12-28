// Keep the short service drives on the existing level shelves. Index them
// alongside the through lanes so pavement, grass, barriers, tyre contacts and
// recovery agree. They have no map destinations or collection triggers.
const yards={
  orchard_screen:  [0,-76,72,8],
  blue_hour_lido:  [16,-53.7,-24,10],
  departure_court: [0,-24,24,12],
  winter_conservatory: [0,-72,-26,12],
  north_observatory:   [0,-103,-38,8],
  relay_garden:        [0,-72.3,-45,9],
  keeper_pier:     [-23,-65,-39,10],
};

export function addYardDrive(plan){
 const yard=yards[plan.id];
 if(!yard||plan.journey.edges.some(edge=>edge.id==='yard'))return false;
 const [x,z,end,width]=yard,length=end-z,count=Math.ceil(length/2);
 const points=Array.from({length:count+1},(_,i)=>{
  const s=length*i/count;
  return {x,y:plan.y,z:z+s,s,structure:'ground'};
 });
 plan.journey.edges.push({id:'yard',role:'return-apron',surface:'asphalt',structure:'ground',
  width,length,points,targetSpeed:3});
 return true;
}
