// Resource Timing body/transfer estimates are separate from decoded GPU memory.
// Include JS, workers and WASM as well as /world and /assets: the opening cannot
// be qualified by counting only the map download. Do not infer cache hits from 0.
module.exports=function summarizeNetwork(resources,{overflow=false}={}){
  const totals={requests:resources.length,encodedBodyBytes:0,decodedBodyBytes:0,reportedTransferBytes:0,zeroTransferEntries:0};
  const groups={};
  for(const r of resources){
    const pathname=r.path.split('?')[0];
    const group=pathname.includes('.wasm')?'physics-wasm':/^\/(world|__profile-atlas)\//.test(pathname)?'world':pathname.startsWith('/assets/')?'assets':r.initiatorType==='script'||/\.(js|mjs|cjs|ts)$/.test(pathname)||pathname.startsWith('/@')?'scripts':/\.(css|woff2?|ttf)$/.test(pathname)?'styles-fonts':'other';
    const entry=groups[group]??={requests:0,encodedBodyBytes:0,decodedBodyBytes:0,reportedTransferBytes:0};entry.requests++;
    for(const [source,destination] of [['encodedBodySize','encodedBodyBytes'],['decodedBodySize','decodedBodyBytes'],['transferSize','reportedTransferBytes']]){
      const n=Number.isFinite(r[source])?Math.max(0,r[source]):0;entry[destination]+=n;totals[destination]+=n;
    }
    if(!r.transferSize)totals.zeroTransferEntries++;
  }
  return {scope:'Same-origin opening resource and document timing. Zero transfers may be cache or unavailable reporting; not a byte-perfect wire capture.',complete:!overflow,...totals,groups};
};
