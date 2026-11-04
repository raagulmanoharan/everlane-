// The direction is semantic data, never a font glyph. Some desktop/browser
// font sets have letters but no diagonal arrows and otherwise print a box.
const angles={'→':0,'↗':-Math.PI/4,'↑':-Math.PI/2,'↖':-Math.PI*3/4,'←':Math.PI,'↙':Math.PI*3/4,'↓':Math.PI/2,'↘':Math.PI/4};
const single=[[-.5,-.12],[.10,-.12],[.10,-.36],[.5,0],[.10,.36],[.10,.12],[-.5,.12]];
const both=[[-.5,0],[-.1,-.36],[-.1,-.12],[.1,-.12],[.1,-.36],[.5,0],[.1,.36],[.1,.12],[-.1,.12],[-.1,.36]];

export function wayfindingArrowPath(direction,x,y,size){
  if(!direction)return [];
  const angle=direction==='↔'?0:angles[direction];
  if(angle===undefined)throw new Error(`Unsupported wayfinding direction: ${direction}`);
  const c=Math.cos(angle),s=Math.sin(angle);
  return (direction==='↔'?both:single).map(([u,v])=>[x+(u*c-v*s)*size,y+(u*s+v*c)*size]);
}

export function drawWayfindingArrow(context,direction,x,y,size){
  const points=wayfindingArrowPath(direction,x,y,size);if(!points.length)return;
  context.beginPath();context.moveTo(...points[0]);for(const p of points.slice(1))context.lineTo(...p);
  context.closePath();context.fill();
}
