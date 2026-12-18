// Arcade stability control. Aim the front back along the travel direction
// only beyond a dead band. A countersteering driver still has full authority.
// Returns a bounded yaw torque, never a heading or angular-velocity override.
const sat=x=>Math.min(1,Math.max(0,x))
export function yawMoment(slip,omega,pace,limit,grounded,ramp=.235){
 if(!grounded||pace<4||Math.abs(slip)<limit)return 0
 const gain=sat((Math.abs(slip)-limit)/ramp)*sat((pace-4)/5)
 const e=Math.sign(slip)*Math.max(0,Math.abs(slip)-limit)
 return -gain*Math.max(-8500,Math.min(8500,7200*(omega+1.85*e)))
}
