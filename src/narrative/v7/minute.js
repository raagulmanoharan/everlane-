// Seconds from 57:30. Distance, tangent and all lighting are a function
// of the saved playhead. A restore halfway through a tunnel is a seek,
// never a second trip through the switch at the tunnel mouth.
export function ease(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
export function distance(t){
  const u=Math.min(1,Math.max(0,(t-74)/16));
  // Integrate the soft release of the throttle in the second tunnel.
  return 12*t-8.65*(16*u*u*u*(1-.5*u)+Math.max(0,t-90));
}
export const mouth=distance(90);
export function lane(m){
  const d=m-mouth;
  const early=10*Math.sin(m/68)+14*Math.cos(m/153);
  const bend=.135*d-.00032*d*d;
  const tail=Math.max(0,d-173),beyond=Math.max(0,tail-26);
  // Give the driver a clear look across the bay on emerging from the
  // first tunnel. The second headland passes to the left of that sightline.
  const cove=29*ease(702,876,m)*(1-ease(876,mouth,m));
  return early*(1-ease(-170,0,d))+bend*ease(-170,0,d)-.016*(tail*tail-beyond*beyond)-cove;
}
export const tunnels=[[35,54],[74,90]].map(a=>a.map(distance));
export function minute(t){
  const m=distance(t);
  const shelter=tunnels.reduce((k,[a,b])=>Math.max(k,ease(a-2,a+2,m)*(1-ease(b-2,b+2,m))),0);
  return {
    m,x:lane(m),yaw:Math.atan((lane(m+.05)-lane(m-.05))*10),
    kph:(12-8.65*ease(74,90,t))*3.6,
    shelter,lamp:ease(112,112.38,t),
    black:Math.max(ease(0,1.3,t)*(1-ease(2.5,5.6,t)),ease(146.9,150,t)),
    rain:(1-.71*ease(54,69,t))*(1-shelter)
  };
}
