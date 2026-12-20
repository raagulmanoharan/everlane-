// The existing 54 five-metre cells on the second tidal inlet. Count from
// the start of The Narrows, never from a streamed tile or a floating origin.
export const SAW_CREEK=Object.freeze({
  id:'saw-creek',road:'peninsula-sound',start:724,end:778,towerA:735,towerB:767
});
export function creekApproach(cell){
  return cell.edge===SAW_CREEK.road&&cell.structure==='ground'&&
    cell.index>=SAW_CREEK.start-24&&cell.index<SAW_CREEK.end+24;
}
export function creekDeck(cell){
  return cell.edge===SAW_CREEK.road&&cell.index>=SAW_CREEK.start&&cell.index<SAW_CREEK.end;
}
