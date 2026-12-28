import {nearestJourney, sampleJourney} from './authored-journeys.js';

// Stations are metres from the turn off the county road. These are short views
// across the verge, leaving gaps for the driver to look into the landscape.
// Only reuse the road kit's merged material batches and its existing tree pool.
export function inlandApproach(p, structures) {
  const style = approaches[p.id];
  if (!style) return;
  const length = p.journey.edges[0].length;
  const boxes = [], trees = [];
  function at(s, offset) {
    const q = sampleJourney(p, 'main', s / length);
    return {x:q.x + q.tz*offset, z:q.z - q.tx*offset, angle:Math.atan2(q.tx,q.tz)};
  }
  function piece(q, y, w, h, d, material, across = 0, along = 0) {
    const {angle} = q, c = Math.cos(angle), s = Math.sin(angle);
    const x = q.x + across*c + along*s, z = q.z - across*s + along*c;
    boxes.push({x,z,y,w,h,d,material,angle,solid:false});
  }
  function plant(s, offset, scale) {
    const {x,z} = at(s, offset);
    const lane = nearestJourney(p,x,z);
    if (!lane || lane.distance > lane.width/2 + 5) trees.push({x,z,scale,conifers:false});
  }
  style({at,piece,plant,structures});
  return {boxes,trees};
}

function forest({at,piece}) {
  // Timber is extracted here, but the old growth closes in again around
  // the next bend. Split bearers, short mill packs and dark steel bands.
  for (const [s,offset,courses] of [[163,-8.7,3],[215,8.6,5],[221,8.8,3],[454,-9,4]]) {
    const q = at(s,offset);
    for (const z of [-1.5,1.5]) {
      piece(q,0,2.05,.46,.26,'wood',0,z);
      piece(q,.23+courses*.135,1.7,courses*.27+.04,.09,'metal',0,z);
    }
    for (let i=0;i<courses;i++) piece(q,.365+i*.27,1.66,.266,4.8-i*.12,'wood',0,.08*(i%2));
  }
  // Forestry compartment stakes, with a short painted crown.
  for (const [s,offset] of [[130,6.7],[185,-6.6],[206,6.7],[237,6.7],[257,6.6],[430,-6.5],[469,-6.6]]) {
    const q = at(s,offset);
    piece(q,.56,.23,1.56,.23,'wood');
    piece(q,1.12,.24,.2,.24,'blue');
  }
}

function hill({at,piece}) {
  // Stepped fragments of a former field boundary. The missing stretches
  // are deliberate, keeping the long cross-valley views open on the climb.
  for (const [s,offset,n] of [[186,7.7,6],[312,-7.6,9],[347,-7.7,7],[582,7.8,8]]) {
    for (let i=0;i<n;i++) {
      const q = at(s+i*3,offset);
      const top = .79 + .055*((i*5)%4);
      piece(q,(top-.28)/2,.69,top+.28,3.08,'concrete');
      piece(q,top+.045,.8,.14,3.05,'metal');
    }
    for (const i of [0,n-1]) {
      const q = at(s+i*3,offset);
      piece(q,.54,.95,1.52,.96,'brick');
      piece(q,1.35,1.08,.16,1.08,'concrete');
    }
  }
}

function garden({at,plant,piece,structures}) {
  // Match each cap exactly to a retained pier of the old walled garden.
  // Frosted lanterns use the shared luminous finish, with no light objects.
  const piers = structures.filter(b => b.solid && b.h===3.6 && b.w===1);
  for (const [i,q] of piers.entries()) {
    piece(q,3.63,1.25,.19,1.25,'concrete');
    piece(q,3.8,1.06,.17,1.06,'metal');
    if (i%3===0) {
      piece(q,3.97,.52,.2,.52,'dark');
      piece(q,4.35,.4,.6,.4,'lamp');
      piece(q,4.69,.66,.11,.66,'dark');
    }
  }
  // A short avenue on the opposite side, giving way to the nursery beds.
  for (const s of [164,184,204,354,375,396,417,438,476]) plant(s,-10.3,.72+(s%4)*.045);
}

function street({piece,structures}) {
  // Extend only retained apartment facades. Sashes, fanlights and canopies
  // face the street, following the tight changes of direction in the S-bend.
  const blocks = structures.filter(b => b.solid && b.material==='brick' && b.w>8);
  for (const [i,q] of blocks.entries()) {
    const sill = -q.d/2, trim = i%3===1?'wood':'blue';
    piece(q,3.62,q.w+.12,.24,.38,'concrete',0,sill-.12);
    piece(q,2.76,1.48,.24,.06,'glass',0,sill-.32);
    piece(q,3.03,3.1,.22,.14,trim,0,sill-1.63);
    for (const x of [-1.31,1.31]) piece(q,1.58,.16,3,.16,'metal',x,sill-1.42);
    const bay = (i%2===0?-q.w/2+2:q.w/2-2.4);
    piece(q,3.37,3.37,.21,1.25,trim,bay,sill-.57);
    piece(q,3.15,3.37,.32,.14,trim,bay,sill-1.15);
    const x = -q.w/2+2+3.2*(i%3);
    if (i===2 || i===3 || i===6) piece(q,5.7,1.28,1.5,.08,'lamp',x,sill-.28);
    piece(q,5.7,.09,1.66,.1,'metal',x,sill-.33);
    piece(q,5.98,1.39,.09,.1,'metal',x,sill-.33);
  }
}

function crossing({at,piece}) {
  // Paired survey posts close in as the road rises to the cutting. Keep
  // the active roadway and the engineering structures at the portal clear.
  for (const [s,offset] of [[156,9.3],[180,8.8],[204,8.3],[228,7.8],[252,7.3],[276,6.8],[384,7],[404,7],[424,7]]) {
    for (const side of [-1,1]) {
      const q = at(s,side*offset);
      piece(q,.27,.72,1.05,.76,'concrete');
      piece(q,1.39,.21,1.38,.21,'metal');
      piece(q,2.14,.4,.7,.32,'dark');
      piece(q,2.24,.27,.17,.34,'lamp');
    }
  }
}

function orchard({at,piece,plant}) {
  // Pick up the final two rows before a gap for harvest. End the trellises
  // well before the fork so the first sign can be read from either lane.
  for (const side of [-1,1]) {
    for (const s of [343,367,391,415]) plant(s,side*12,.57+(s%7)*.038);
    for (const s of [334,358,382,406]) plant(s,side*22,.69);
    for (const start of side===1?[313,382]:[342]) {
      for (let i=0;i<=6;i++) {
        const q = at(start+5*i,side*8.4);
        piece(q,.73,.19,1.96,.19,'wood');
        if(i<6) for (const y of [.66,1.35]) piece(at(start+5*i+2.5,side*8.4),y,.13,.16,5.05,'wood');
      }
    }
  }
  for (const [s,offset] of [[365,8.5],[367,8.5],[397,-8.6]]) {
    const q = at(s,offset);
    piece(q,.36,1.6,1.04,1.48,'wood');
    for (const y of [.16,.8]) piece(q,y,1.68,.14,1.57,'metal');
    piece(q,.88,1.38,.04,1.27,'dark');
  }
}

const approaches = {
  hollow_grove:forest, sad_hill:hill, winter_conservatory:garden,
  departure_court:street, echo_underpass:crossing, orchard_screen:orchard,
};
