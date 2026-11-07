// A forgiving road sedan, not a calibrated replica of a particular real car.
// Forces remain in Jolt. These values shape tyres, springs and driver inputs.
export const HANDLING=Object.freeze({maxSpeed:36,reverseSpeed:7,maxSteer:.62,centreOfMassDrop:.18,
 frontFrequency:1.65,rearFrequency:1.52,frontDamping:.78,rearDamping:.76,
 frontAntiRoll:4300,rearAntiRoll:3400,torquePer1100kg:225,airDrag:.43,finalDrive:3.72});
// Explicit opt-in proving-road tune. Springs, tyres, mass and gravity remain
// unchanged; extra engine torque and taller final gearing produce the speed.
export const CREST_TEST_HANDLING=Object.freeze({...HANDLING,maxSpeed:65,torquePer1100kg:620,finalDrive:3.1});
export const handlingFor=config=>config?.drivingTune==='crest-test'?CREST_TEST_HANDLING:HANDLING;
export const TYRE_CURVES=Object.freeze({
 longitudinal:[[0,0],[.06,.98],[.13,1.12],[.30,.98],[.8,.84],[1,.78]],
 frontLateral:[[0,0],[4,.86],[8,1.08],[15,.96],[30,.79],[90,.65]],
 rearLateral:[[0,0],[4,.84],[7.5,1.06],[16,.88],[32,.72],[90,.60]],
 torque:[[0,.62],[.2,.77],[.45,.96],[.62,1],[.82,.93],[1,.72]],
});
const SURFACES=Object.freeze({
 asphalt:[1.08,.88,.012],concrete:[1.03,.85,.014],gravel:[.76,.64,.034],
 dirt:[.70,.51,.042],mud:[.56,.39,.065],grass:[.64,.46,.052],
 rock:[.88,.68,.025],wood:[.85,.61,.020],metal:[.74,.46,.018],snow:[.38,.28,.035],
});
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function surfaceResponse(surface,wetness=0,snow=0,out={}){
 const p=SURFACES[surface]||SURFACES.dirt,w=clamp(wetness,0,1),s=clamp(snow,0,1);
 out.grip=(p[0]+(p[1]-p[0])*w)*(1-s)+.29*s;out.rolling=p[2]+s*.018;return out;
}
export function createHandlingInput(wheelbase,profile=HANDLING){
 let steering=0,pedal=0,hand=0,stopAssist=0;
 const state={throttle:0,steering:0,brake:0,handbrake:0,directionBrake:false};
 return {
  reset(){steering=0;pedal=0;hand=0;stopAssist=0;Object.assign(state,{throttle:0,steering:0,brake:0,handbrake:0,directionBrake:false});},
  update(dt,axes,speed,slip,groundedWheels){
   const requested=axes.gas||-axes.reverse;
   state.directionBrake=requested*speed<-.25;
   const drive=state.directionBrake||axes.brake?0:requested;
   // Fast pedal release; slower tip-in avoids a binary keyboard torque spike.
   pedal+=(drive-pedal)*(1-Math.exp(-dt*(Math.abs(drive)<Math.abs(pedal)||drive*pedal<0?24:9)));
   if(state.directionBrake||axes.brake)pedal=0;
   const cap=pedal<0?profile.reverseSpeed:profile.maxSpeed;
   state.throttle=pedal*clamp((cap-Math.abs(speed))/(pedal<0?1:3),0,1);
   hand+=(axes.handbrake-hand)*(1-Math.exp(-dt*18));
   const pace=Math.abs(speed),base=Math.min(HANDLING.maxSteer,Math.atan(wheelbase*8.6/Math.max(1,pace*pace))+hand*.22);
   const sliding=clamp((Math.abs(slip)-.045)/.20,0,1)*clamp((speed-4)/5,0,1)*(groundedWheels>=2?1:0);
   const correcting=axes.steering*slip>0,authority=correcting?Math.min(HANDLING.maxSteer,base+Math.abs(slip)*.85*sliding):base;
   const assist=clamp(slip*.34,-.14,.14)*sliding;
   const target=clamp(axes.steering*authority+assist,-HANDLING.maxSteer,HANDLING.maxSteer);
   steering+=(target-steering)*(1-Math.exp(-dt*(steering*target<0?14:10)));
   state.steering=steering/HANDLING.maxSteer;state.handbrake=hand;
   // Space is also the game's stop control. A held straight-line stop with
   // throttle released adds gentle service braking; a drift tap stays rear-only.
   const assistStop=!requested&&Math.abs(axes.steering)<.12&&Math.abs(slip)<.12?hand*.42:0;
   stopAssist+=(assistStop-stopAssist)*(1-Math.exp(-dt*(assistStop>stopAssist?5:24)));
   state.brake=state.directionBrake?1:Math.max(axes.brake,stopAssist,!requested&&pace<.15?.3:0);
   return state;
  },
 };
}
