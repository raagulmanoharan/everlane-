// Shared two-metre bridge surface for both rendering and the Rapier collider.
export function lakeBridgeCells(world, start, end) {
  if (!world.bridgeAt) return [];
  const cells=[];
  for(let z0=Math.floor(start/2)*2;z0<end;z0+=2){
    const z1=z0+2, bridge=world.bridgeAt(z0+1);if(!bridge)continue;
    const x0=world.roadCenter(z0),x1=world.roadCenter(z1),w0=world.roadHalfWidth(z0)+1.45,w1=world.roadHalfWidth(z1)+1.45;
    cells.push({bridge,z0,z1,points:[[x0-w0,world.roadHeight(z0)+.06,z0],[x0+w0,world.roadHeight(z0)+.06,z0],[x1-w1,world.roadHeight(z1)+.06,z1],[x1+w1,world.roadHeight(z1)+.06,z1]]});
  }
  return cells;
}
