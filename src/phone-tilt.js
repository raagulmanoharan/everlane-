const radians = Math.PI/180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Both driving surfaces rotate their controls into landscape in portrait.
export const displayOrientation=()=>((screen.orientation?.angle ?? window.orientation ?? 0)+(innerWidth<innerHeight?90:0))%360;

// Project gravity into the screen's axes. Unlike raw gamma this handles both
// landscape directions, portrait and a phone held upright like a wheel.
export function screenTilt(beta, gamma, screenAngle=0) {
  if (![beta,gamma,screenAngle].every(Number.isFinite)) return null;
  const x=-Math.cos(beta*radians)*Math.sin(gamma*radians), y=Math.sin(beta*radians);
  const a=screenAngle*radians, across=x*Math.cos(a)+y*Math.sin(a), up=-x*Math.sin(a)+y*Math.cos(a);
  if (Math.hypot(across,up)<.18) return null; // Lying flat has no usable wheel angle.
  return Math.atan2(across,Math.abs(up))*180/Math.PI;
}

export function createTiltSteering() {
  let angle=null, center=0, calibrated=false, orientation=0;
  return {
    update(beta,gamma,screenAngle=0) {
      if (screenAngle!==orientation) { calibrated=false; orientation=screenAngle; }
      angle=screenTilt(beta,gamma,screenAngle);
      return angle;
    },
    calibrate() { if (angle===null) return false; center=angle; calibrated=true; return true; },
    reset() { calibrated=false; angle=null; },
    value(sensitivity=1) {
      if (!calibrated || angle===null) return 0;
      const delta=angle-center, dead=2.5, range=32/clamp(sensitivity,.6,1.6);
      if (Math.abs(delta)<=dead) return 0;
      return Math.sign(delta)*clamp((Math.abs(delta)-dead)/(range-dead),0,1);
    },
    get ready() { return calibrated && angle!==null; },
  };
}
