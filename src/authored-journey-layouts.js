// Main approach control points use local X/Z. E is the road entry, B the
// front of the site, R the approach run, and C the destination forecourt.
// Secondary roads and structures are assembled by authored-journeys.js.
export const JOURNEY_LAYOUTS=Object.freeze({
  keeper_pier:{
    main:({E,B,R})=>[[0,E],[0,E+32],[-115,E+R*.42],[-240,B-35],[-300,10],[-285,58],[-245,38],[-225,-65],[-150,-88],[-70,-88],[0,-88],[0,-65]],
    pocket:['view',.37,-62,14,'Upper harbour outlook'],
  },
  north_observatory:{
    main:({E,B,C})=>[[-600,E],[-600,E+32],[-100,B-58],[0,B-20],[0,C.z]],crest:3,
    pocket:['view',.55,52,0,'Meridian instrument station'],
  },
  last_mile_overlook:{
    main:({E,B,C})=>[[0,E],[0,E+28],[-70,E+70],[-115,B-35],[-80,-72],[0,C.z]],
    pocket:['view',.55,-38,12,'Lower survey alignment'],
  },
  reservoir_steps:{
    main:({E,B,C})=>[[0,E],[0,E+30],[110,E+65],[140,B-28],[100,-78],[0,-78],[-12,C.z]],
    pocket:['view',.55,58,-22,'Pump inspection apron'],
  },
  orchard_screen:{main:({E,R})=>[[0,E],[0,E+30],[145,E+R*.45],[155,-55],[145,115],[96,115],[96,50],[96,-76],[0,-76]]},
  departure_court:{main:({E,B,R})=>[[0,E],[0,E+35],[-90,E+R*.32],[-90,B-80],[35,B-80],[35,-82],[0,-65],[0,10]]},
  relay_garden:{
    main:({E,B,R,C})=>[[0,E],[0,E+35],[-155,E+R*.22],[95,E+R*.38],[-145,E+R*.61],[80,B-65],[35,B-25],[0,C.z]],
    pocket:['view',.36,45,-28,'Feeder transformer'],
  },
  blue_hour_lido:{main:({E})=>[[0,E],[0,E+25],[70,E+50],[78,-105],[65,-58],[0,-52]]},
  echo_underpass:{main:({E,B,R})=>[[0,E],[0,E+40],[-90,E+R*.33],[-100,B-62],[0,B-28],[0,-78],[0,90]]},
  winter_conservatory:{main:({E,B,C})=>[[0,E],[0,E+30],[-130,E+65],[-150,B-40],[-126,-65],[-85,-75],[0,C.z]]},
});
