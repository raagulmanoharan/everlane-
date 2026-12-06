/** Preserve all pending writes until the renderer consumes the attribute.
 * Repacking a smaller reserve must not discard an earlier, longer dirty range.
 * Counts use attribute components (or an interleaved buffer's stride).
 */
export function markDirtyPrefix(attribute,count){
 if(!count)return;
 const ranges=attribute.updateRanges;
 for(const range of ranges)count=Math.max(count,range.start+range.count);
 if(ranges.length){ranges[0].start=0;ranges[0].count=count;ranges.length=1;}
 else attribute.addUpdateRange(0,count);
 attribute.needsUpdate=true;
}

// Weather can stay outside all views for several updates. Merge pending
// ranges as we go so overlapping writes are retained without a growing queue.
// The caller bumps the attribute version once after its batch of edits.
export function queueDirtyRange(attribute,start,count){
 if(count<=0)return;
 const ranges=attribute.updateRanges;
 let end=start+count,i=0;
 while(i<ranges.length&&ranges[i].start+ranges[i].count<start)i++;
 let j=i;
 while(j<ranges.length&&ranges[j].start<=end){
  start=Math.min(start,ranges[j].start);end=Math.max(end,ranges[j].start+ranges[j].count);j++;
 }
 if(j===i)ranges.splice(i,0,{start,count:end-start});
 else{
  ranges[i].start=start;ranges[i].count=end-start;
  if(j>i+1)ranges.splice(i+1,j-i-1);
 }
}
