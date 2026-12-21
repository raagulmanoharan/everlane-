/** Preserve all pending writes until the renderer consumes the attribute.
 * Repacking a smaller reserve must not discard an earlier, longer dirty range.
 * Counts use attribute components (or an interleaved buffer's stride).
 */
export function markDirtyPrefix(attribute,count){
 markDirtySpan(attribute,0,count);
}
export function markDirtySpan(attribute,start,count){
 if(!count)return;
 const ranges=attribute.updateRanges;
 let end=start+count;
 for(const range of ranges){start=Math.min(start,range.start);end=Math.max(end,range.start+range.count);}
 if(ranges.length){ranges[0].start=start;ranges[0].count=end-start;ranges.length=1;}
 else attribute.addUpdateRange(start,end-start);
 attribute.needsUpdate=true;
}
