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
