// Slip-based assists adapted for the existing Jolt car from Patch's MIT car
// system (96d732c). Provenance/notices: public/licenses/Patch-Car-NOTICES.txt.
// Jolt still owns every tyre/contact impulse. No pose or velocity overrides.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function createVehicleAssists({enabled=true,touring=false,sport=false}={}){
 const lastSlip=[0,0,0,0];
 const state={enabled,tractionCut:0,brakeScales:[1,1,1,1],absActive:false,tractionActive:false};
 return {state,reset(){lastSlip.fill(0);state.tractionCut=0;state.brakeScales.fill(1);state.absActive=state.tractionActive=false;},
  update(dt,input,wheels){
   const step=clamp(dt,0,.05),drifting=input.handbrake>.05;
   let excess=0,groundedDriven=0;
   for(let i=0;i<4;i++){
    const w=wheels[i],pace=Math.abs(w.rolling),spin=Math.abs(w.spin);
    // Follow the wheel's steering/contact plane. An inside wheel in a bend
    // naturally travels less far than the centre of the car.
    const slip=(spin-pace)/Math.max(4.5,pace,spin*.5);
    const braking=enabled&&!drifting&&w.contact&&input.brake>.01&&pace>3;
    const previous=state.brakeScales[i];
    if(touring&&braking){
      // Follow the shoulder of the longitudinal curve on each wheel.
      // Hold pressure at target slip instead of repeatedly restoring
      // full torque. Respond early to a wheel decelerating into lock.
      const loss=clamp(-slip),rate=(loss-lastSlip[i])/Math.max(step,1/240);
      const change=(.128-loss)*12-rate*.75;
      state.brakeScales[i]=clamp(previous+step*clamp(change,-12,2.5),.18,1);
      lastSlip[i]=loss;
    }else{
      lastSlip[i]=0;
      const pressure=clamp(1-Math.max(0,-slip-.16)*2.2,.18,1);
      state.brakeScales[i]=!braking?1:previous+(pressure-previous)*(1-Math.exp(-step*(pressure<previous?45:14)));
    }
    if(i>=2&&w.contact){
      groundedDriven++;
      if(enabled&&!drifting&&Math.abs(input.throttle)>.05){
        // Water and loose ground lower the friction ceiling. Catch
        // sustained spin earlier there, retaining the dry launch.
        const low=touring?clamp((1-(w.grip??1))/.16):0;
        excess=Math.max(excess,clamp((slip-(.32-.14*low))/(.75-.33*low)));
      }
    }
   }
   if(!enabled||drifting||!groundedDriven||Math.abs(input.throttle)<=.05)state.tractionCut=0;
   else{
     const target=excess*(sport?.54:.35);
     const lowGrip=touring&&Math.min(wheels[2].grip??1,wheels[3].grip??1)<.98;
     const attack=sport||lowGrip?26:22;
     state.tractionCut+=(target-state.tractionCut)*(1-Math.exp(-step*(target>state.tractionCut?attack:8)));
   }
   state.absActive=state.brakeScales.some(v=>v<.95);state.tractionActive=state.tractionCut>.03;
   return state;
  },
 };
}
