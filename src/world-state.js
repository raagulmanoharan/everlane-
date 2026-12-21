import {districtCampaign} from './discovery-plan.js';
import {GRASS_FADE} from './grass-cover.js';
import {tuftProfile} from './groundcover-profile.js';

// The game and QA tools consume this snapshot. Summarize the resident chunks
// in one pass so adding a field does not require another full traversal.
export function getWorldState(world){
  const addresses=world.authored().size;
  const clues=[],loaded=[],billboards=[],branches=[],flyoverApproaches=[];
  const residentialBatches={source:0,batched:0};
  let neighborhoodServices=0,grassInstances=0,visibleGrassInstances=0;
  for(const chunk of world.chunks.values()){
    const data=chunk.group.userData;
    clues.push(...(data.surveyClues||[]));loaded.push(...(data.authoredSites||[]));
    billboards.push(...(data.billboards||[]));branches.push(...(data.branches||[]));
    flyoverApproaches.push(...(data.flyoverApproaches||[]));
    residentialBatches.source+=data.buildingBatches?.sourceMeshes||0;
    residentialBatches.batched+=data.buildingBatches?.batches||0;
    neighborhoodServices+=data.neighborhoodWear?.services||0;
    grassInstances+=data.grass?.count||0;
    if(data.grass?.visible){
      if(data.grass.isGroup){for(const patch of data.grass.children)if(patch.visible)visibleGrassInstances+=patch.count;}
      else visibleGrassInstances+=data.grass.count;
    }
  }
  for(const instance of world.authoredSiteInstances?.values()||[])loaded.push(...(instance.group.userData.authoredSites||[]));
  let pooledGrassBuffers=0;
  for(const pool of world.grassPool?.values()||[])pooledGrassBuffers+=pool.length;
  const forestImpostors=world.forestImpostors?.state;
  return {
    authored:{addresses,clues,loaded},
    discoveries:world.discoveryPlansNear(world.lastPosition.z,250),
    campaign:districtCampaign(world.seed,world.lastPosition.z),
    residentialBatches,neighborhoodServices,
    detailedAtCar:world.chunks.has(world.lastCell),lateGroundUpdates:world.lateGroundUpdates||0,
    loadedChunks:world.chunks.size,targetChunks:(2*world.radius+1)**2,
    pendingChunks:world.pendingChunks.length-world.streamCursor+(world.chunkJob?1:0),
    maxResidentChunks:world.maxResidentChunks,generationRevision:world.streamRevision,
    streamDirection:world.streamDirection,grassBuffersReused:world.reusedGrassBuffers||0,
    pooledGrassBuffers,treeCount:world.residentTreeCount||0,
    wholeTreeBillboards:forestImpostors?.instances||0,forestImpostors,prefetchDistance:256,
    countySilhouettes:world.countySilhouettes?.state,surfaceContext:world.countySurfaceContext?.state,
    scannedProps:world.scannedProps?.state,
    billboards,branches,flyoverApproaches,grassFade:tuftProfile(world).fade??GRASS_FADE,grassInstances,visibleGrassInstances,
    places:world.placesNear(world.lastPosition.z,120).map(p=>({id:p.id,type:p.type,z:p.z,name:p.name})),
    vegetation:world.vegetation.state,understory:world.undergrowth?.state,
  };
}
