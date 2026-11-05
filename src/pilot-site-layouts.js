// Opt-in authoring revision. The active atlas stays unchanged until a complete
// candidate is explicitly selected. All discovery addresses/IDs are inherited.
export function applyPilotSiteLayout(plan,revision){
 if(revision!=='north-reception-v1'||plan.id!=='north_observatory')throw Error('Unknown pilot site revision');
 const old=plan.campus;
 return {...plan,pilotRevision:revision,
  approach:{...plan.approach,arrival:'Follow the research road to reception. Visitor parking is right of the shared court; the instrumentation hall is an optional service circuit.',photo:'Stop beside reception to frame the dome and hall. Continue to the east outbound road.'},
  campus:{...old,through:[[0,-96],[0,-72],[98,-72]],photo:{x:30,z:-54,name:'Reception court'},serviceThrough:[[0,-96],[0,-72],...old.through.slice(1,-1),[98,-106]]},
  foundations:[...plan.foundations,{x:0,z:-43,width:40,depth:28},{x:30,z:-54,width:24,depth:17},{x:24,z:-43,width:14,depth:8},{x:-42,z:-32,width:56,depth:6}],
  arrivalVolumes:[...plan.arrivalVolumes,{x:30,z:-54,width:24,depth:17},{x:24,z:-43,width:14,depth:8}],
 };
}
