export const PAVEMENT_HEIGHT=.11;
export const PAVEMENT_CELL=2;

/** Shared world-space slabs for the visible pavement and vehicle raycasts. */
export function getPavementCells(terrain,zStart,zEnd){
  if(!terrain.regionAt)return [];
  const cells=[];
  for(let z=Math.floor(zStart/PAVEMENT_CELL)*PAVEMENT_CELL;z<zEnd;z+=PAVEMENT_CELL){
    if(terrain.regionAt(z+1).weights.village<.85)continue;
    for(const side of [-1,1]){
      if([z,z+1,z+2].some(q=>terrain.buildingAccess?.(side,q)))continue;
      const points=[];
      for(const zz of [z,z+2])for(const offset of [.53,1.90]){
        const x=terrain.roadCenter(zz)+side*((terrain.roadHalfWidth?.(zz)??8.1)+offset);
        points.push([x,terrain.heightAt(x,zz)+PAVEMENT_HEIGHT,zz]);
      }
      cells.push({side,z,points});
    }
  }
  return cells;
}

export function pavementQuads(cell){
  const [a,b,c,d]=cell.points;
  return [[a,b,d,c],[[a[0],a[1]-PAVEMENT_HEIGHT,a[2]],a,c,[c[0],c[1]-PAVEMENT_HEIGHT,c[2]]]];
}
