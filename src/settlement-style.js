import Alea from 'alea';

// Planning stays independent of Three.js and the geometry builders.
export function isFogTown(village,seed){
  return Alea('everwild-old-town-v1',String(seed),String(village.id))()>.38;
}
