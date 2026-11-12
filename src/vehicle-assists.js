// Slip-based assists adapted for the existing Jolt car from Patch's MIT car
// system (96d732c). Provenance/notices: public/licenses/Patch-Car-NOTICES.txt.
// Jolt still owns every tyre/contact impulse. No pose or velocity overrides.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function createVehicleAssists({enabled=true}={}){
 const state={enabled,tractionCut:0,brakeScales:[1,1,1,1],absActive:false,tractionActive:false};
 return {state,reset(){state.tractionCut=0;state.brakeScales.fill(1);state.absActive=state.tractionActive=false;},
  update(dt,input,wheels){
   const step=clamp(dt,0,.05),drifting=input.handbrake>.05;
   let excess=0,groundedDriven=0;
   for(let i=0;i<4;i++){
    const w=wheels[i],pace=Math.abs(w.rolling),spin=Math.abs(w.spin);
    // Follow the wheel's steering/contact plane. An inside wheel in a bend
    // naturally travels less far than the centre of the car.
    const slip=(spin-pace)/Math.max(4.5,pace,spin*.5);
    let pressure=1;
    if(enabled&&!drifting&&w.contact&&input.brake>.01&&pace>3)pressure=clamp(1-Math.max(0,-slip-.16)*2.2,.18,1);
    const previous=state.brakeScales[i];
    state.brakeScales[i]=!w.contact||drifting||input.brake<=.01||pace<=3?1:previous+(pressure-previous)*(1-Math.exp(-step*(pressure<previous?45:14)));
    if(i>=2&&w.contact){groundedDriven++;if(enabled&&!drifting&&Math.abs(input.throttle)>.05)excess=Math.max(excess,clamp((slip-.32)/.75));}
   }
   if(!enabled||drifting||!groundedDriven||Math.abs(input.throttle)<=.05)state.tractionCut=0;
   else state.tractionCut+=(excess*.35-state.tractionCut)*(1-Math.exp(-step*(excess*.35>state.tractionCut?22:8)));
   state.absActive=state.brakeScales.some(v=>v<.95);state.tractionActive=state.tractionCut>.03;
   return state;
  },
 };
}
