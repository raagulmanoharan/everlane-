// Shared contract between the offline tree atlas and the runtime reserve.
// Every native preset has its own silhouette; Small never borrows Large.
export const FOREST_ATLAS=Object.freeze({tileSize:192,columns:8,rows:12,views:4,variants:2,planeWidth:12,planeHeight:12,bottom:-1});
export const FOREST_SPECIES=Object.freeze(['Oak','Ash','Aspen','Pine']);
export const FOREST_AGES=Object.freeze(['Small','Medium','Large']);
export function forestAtlasEntry(preset,seed=0){
 const [species,age]=preset.split(' '),row=FOREST_SPECIES.indexOf(species)*3+FOREST_AGES.indexOf(age);
 if(row<0||!FOREST_SPECIES.includes(species)||!FOREST_AGES.includes(age))throw new Error('Unknown forest preset: '+preset);
 return row*2+(seed>>>0)%2;
}
export function forestAtlasEntries(){
 return FOREST_SPECIES.flatMap((species,speciesIndex)=>FOREST_AGES.flatMap((age,ageIndex)=>Array.from({length:2},(_,variant)=>({
  species,age,variant,preset:`${species} ${age}`,row:speciesIndex*3+ageIndex,index:(speciesIndex*3+ageIndex)*2+variant,
  seed:1201+speciesIndex*831+ageIndex*2039+variant*1307,
 }))));
}
