// Printed planes use local +Z as their outward normal. Resolve a fixed bearing
// at construction time; physical signs never swivel with the camera.
export const headingToward=(sign,eye)=>Math.atan2(eye.x-sign.x,eye.z-sign.z);

export function roadApproachHeading(world,x,z,distance=45,travel=-1){
 const eyeZ=z-travel*distance;
 return headingToward({x,z},{x:world.roadCenter(eyeZ),z:eyeZ});
}

export function mapBoardPose(clue){
 const x=clue.x+clue.side*5.2,z=clue.z-5;
 // The reading position is inside the muddy pull-off, clear of the main road.
 return {x,z,heading:headingToward({x,z},{x:clue.x,z:clue.z+3})};
}
