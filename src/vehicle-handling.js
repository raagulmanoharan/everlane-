// A forgiving road sedan, not a calibrated replica of a particular real car.
// Forces remain in Jolt. These values shape tyres, springs and driver inputs.
const BASELINE_ROAD=Object.freeze({maxSpeed:36,reverseSpeed:7,maxSteer:.62,centreOfMassDrop:.18,
 frontFrequency:1.65,rearFrequency:1.52,frontDamping:.78,rearDamping:.76,
 frontAntiRoll:4300,rearAntiRoll:3400,torquePer1100kg:225,airDrag:.43,finalDrive:3.72});
// A softer road spring allows the suspended body to pitch under braking.
// Jolt solves all four spring forces, axle bars and the reaction at each tyre.
export const HANDLING=Object.freeze({...BASELINE_ROAD,progressiveSteering:true,
 frontFrequency:1.47,rearFrequency:1.41,frontDamping:.70,rearDamping:.72,
 frontAntiRoll:3900,rearAntiRoll:2900,centreOfMassDrop:.14,
 wheelMass:21,rollingMassFraction:.78});
// Keep the original Touring setup for archived drives and handling comparisons.
const TOURING=Object.freeze({...HANDLING,touring:true,maxSpeed:41.5,torquePer1100kg:280,
 frontFrequency:1.26,rearFrequency:1.24,frontDamping:.51,rearDamping:.54,
 frontAntiRoll:590,rearAntiRoll:410,centreOfMassDrop:.265});
// Naturally aspirated V8 torque curve, same shell, driven axle and suspension mounts.
// Taller first gear and final drive keep the launch usable on wet pavement.
const SPORT=Object.freeze({...TOURING,sport:true,maxSpeed:56,torquePer1100kg:552,finalDrive:3.23,
 frontFrequency:1.36,rearFrequency:1.32,frontDamping:.59,rearDamping:.61,
 frontAntiRoll:1340,rearAntiRoll:890,
 ratios:[2.55,1.68,1.24,.96,.75],
 rearLateral:[[0,0],[4,.98],[8,1.1],[16,.95],[32,.87],[90,.70]],
 compound:[[0,0],[.06,1.02],[.13,1.22],[.3,1.09],[.8,.9],[1,.8]],
 torque:[[0,.64],[.2,.82],[.4,.95],[.62,1],[.83,.95],[1,.79]]});
// Explicit opt-in proving-road tune. Springs, tyres, mass and gravity remain
// unchanged; extra engine torque and taller final gearing produce the speed.
export const CREST_TEST_HANDLING=Object.freeze({...BASELINE_ROAD,maxSpeed:65,torquePer1100kg:620,finalDrive:3.1});
// Mesh wheelbase and suspension mounts stay authoritative. The authored
// 750 kg comes from an old gameplay tune, not the weight of this saloon.
export const roadSedanConfig=(asset,sport=false)=>({...asset,mass:1350,drivingTune:sport?'sport':'touring'});
export const handlingFor=config=>config?.drivingTune==='sport'?SPORT:config?.drivingTune==='touring'?TOURING:config?.drivingTune==='crest-test'?CREST_TEST_HANDLING:config?.drivingTune==='baseline-road'?BASELINE_ROAD:HANDLING;
export const TYRE_CURVES=Object.freeze({
 longitudinal:[[0,0],[.06,.98],[.13,1.12],[.30,.98],[.8,.84],[1,.78]],
 frontLateral:[[0,0],[4,.86],[8,1.08],[15,.96],[30,.79],[90,.65]],
 rearLateral:[[0,0],[4,.84],[7.5,1.06],[16,.80],[32,.66],[90,.58]],
 torque:[[0,.62],[.2,.77],[.45,.96],[.62,1],[.82,.93],[1,.72]],
});
export const TOURING_REAR=[[0,0],[4,.84],[7.5,1.06],[16,.95],[32,.87],[90,.70]];
const SURFACES=Object.freeze({
 asphalt:[1.08,.76,.012],concrete:[1.03,.74,.014],gravel:[.76,.64,.034],
 dirt:[.70,.51,.042],mud:[.56,.39,.065],grass:[.64,.46,.052],
 rock:[.88,.68,.025],wood:[.85,.61,.020],metal:[.74,.46,.018],snow:[.38,.28,.035],
});
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function surfaceResponse(surface,wetness=0,snow=0,out={}){
 const p=SURFACES[surface]||SURFACES.dirt,w=clamp(wetness,0,1),s=clamp(snow,0,1);
 out.grip=(p[0]+(p[1]-p[0])*w)*(1-s)+.29*s;out.rolling=p[2]+s*.018;return out;
}
// Empirical load sensitivity. Jolt already multiplies the coefficient by
// the normal impulse. A loaded outside tyre gains force sublinearly while
// the unloaded inside tyre loses total force. Do not add any chassis force.
export function tyreLoadFactor(loadRatio){
 return Math.pow(clamp(loadRatio,.35,2.2),-.095);
}
// Blend from parking and back-road control to smaller motorway inputs.
function roadSteeringAuthority(wheelbase,pace,hand,touring){
 const mix=clamp((pace-13)/17,0,1),ease=mix*mix*(3-2*mix);
 return Math.min(HANDLING.maxSteer,
  // Progressive rack. Allow close to full lock for parking, with a
  // gentler response to a held key at the start of a back-road bend.
  Math.atan(wheelbase*(9.25-2.7*ease+(touring?1.3*clamp((16-pace)/6,0,1):0))/Math.max(1,pace*pace))+
  (touring?0:hand*(.175-.10*ease)));
}
export function createHandlingInput(wheelbase,profile=HANDLING){
 let steering=0,pedal=0,hand=0,pressure=0;
 const state={throttle:0,steering:0,brake:0,handbrake:0,directionBrake:false};
 return {
  reset(){steering=0;pedal=0;hand=0;pressure=0;Object.assign(state,{throttle:0,steering:0,brake:0,handbrake:0,directionBrake:false});},
  update(dt,axes,speed,slipAngle=0){
   const requested=axes.gas||-axes.reverse;
   // Even a light analogue reverse request must wait for a stop.
   state.directionBrake=(profile.touring?Math.sign(requested):requested)*speed<-.25;
   const drive=state.directionBrake||axes.brake?0:requested;
   // Fast pedal release; slower tip-in avoids a binary keyboard torque spike.
   const releasing=Math.abs(drive)<Math.abs(pedal)||drive*pedal<0;
   const tipIn=profile.touring&&drive>.6?15:profile.progressiveSteering?11:9;
   pedal+=(drive-pedal)*(1-Math.exp(-dt*(releasing?24:tipIn)));
   if(state.directionBrake||axes.brake)pedal=0;
   const cap=pedal<0?profile.reverseSpeed:profile.maxSpeed;
   // In the short reverse gear the rotating wheels keep driving the car
   // after lift-off. Roll out of the throttle earlier and let Jolt coast.
   const taper=pedal<0?4:3;
   state.throttle=pedal*clamp((cap-Math.abs(speed))/taper,0,1);
   hand+=(axes.handbrake-hand)*(1-Math.exp(-dt*18));
   const pace=Math.abs(speed);
   // Limit binary-key steering for lane changes, but never steer on the
   // player's behalf. Skids develop and recover in the Jolt tyre solver.
   const authority=profile.progressiveSteering?roadSteeringAuthority(wheelbase,pace,hand,profile.touring):Math.min(HANDLING.maxSteer,Math.atan(wheelbase*8.6/Math.max(1,pace*pace))+hand*.16);
   // Give small analogue corrections more range around centre. Limit
   // the slew of a highway key tap without delaying opposite lock.
   const input=axes.steering;
   const sensitivity=profile.touring?.26*clamp((pace-4)/12,0,1):.24*clamp((pace-21)/10,0,1);
   const demand=profile.progressiveSteering?input*(1-sensitivity*(1-input*input)):input;
   // Let the driver unwind a slide even after releasing the parking
   // brake. Only an input pointing along the measured local velocity
   // gets extra lock. Neutral and normal lane changes are unaffected.
   const catchAngle=profile.progressiveSteering&&speed>5&&input*slipAngle>0
     ? clamp((Math.abs(slipAngle)-.068)*(profile.touring?.9:.65),0,profile.touring?.28:.17)*clamp((pace-5)/7,0,1) : 0;
   const target=demand*Math.min(profile.maxSteer,authority+catchAngle);
   // Rate changes follow the driver's hands, not the direction of the skid.
   // A deliberate opposite input gets there faster; neutral still eases out.
   const agility=profile.touring?clamp((17-pace)/9,0,1):0;
   // Shorter rack at back-road speeds. Keep motorway response progressive.
   const quick=profile.sport?1.65*clamp((30-pace)/12,0,1):0;
   const turnRate=9.5-3.6*clamp((pace-6)/20,0,1)+agility*4.8+quick;
   const returnRate=7.2+agility*4+6.0*clamp(pace/19,0,1);
   // Only speed up a deliberate reversal while the parking brake is unwinding.
   const counter=profile.touring&&hand>.05&&steering*target<0;
   const rate=profile.progressiveSteering?(steering*target<0?(counter?32:19):target===0?returnRate:turnRate):(steering*target<0?14:10);
   // Integrate the slew-limited rack exactly. Once the remaining travel
   // falls below speed/rate, finish this same step with exponential decay.
   const error=target-steering,velocity=counter?5.8:steering*target<0?2.5+1.75*agility:2+.95*agility;
   const linear=profile.progressiveSteering?clamp(Math.abs(error)/velocity-1/rate,0,dt):0;
   steering+=Math.sign(error)*velocity*linear;
   steering+=(target-steering)*(1-Math.exp(-(dt-linear)*rate));
   state.steering=steering/HANDLING.maxSteer;state.handbrake=hand;
   // Independent service and parking brake circuits. No handbrake input is
   // translated into front braking, even with the wheel straight.
   const stopPressure=profile.touring?Math.max(.18,Math.abs(requested),axes.brake):1;
   const brake=state.directionBrake?stopPressure:Math.max(axes.brake,!requested&&pace<.15?.3:0);
   // Pressure builds over the first few steps, before Jolt and ABS act.
   pressure+=clamp(brake-pressure,-dt*17,dt*10);
   state.brake=profile.progressiveSteering?pressure:brake;
   return state;
  },
 };
}
