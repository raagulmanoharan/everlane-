import Alea from 'alea';
const names=['STILLWATER','THE LONG WAY','GREY MILE','NORTH HOLLOW','THE QUIET FIELD','LAST LIGHT','PINE CROSSING','BLUE HOUR','THE PLACE AHEAD','MORNING STAR','HOLLOW ROOMS','SILVER LAKE'];
const lines=['ROOMS AVAILABLE','KEEP THE LIGHT ON','OPEN WHEN LIT','A PLACE TO RETURN','PLEASE CONTINUE','TAKE YOUR TIME','THIS WAY HOME','JUST A LITTLE FURTHER','VISITORS WELCOME','WHENEVER YOU ARRIVE','REST A WHILE','SEE YOU AGAIN'];
const palettes=[['#3f5148','#d9d4b7'],['#675848','#e1d4b8'],['#48575d','#d5d8ca'],['#665958','#e2d5c3'],['#555d45','#dcd4ac'],['#615d50','#d8d2b4'],['#4f5550','#c8d1c3']];
/** A bounded palette of seeded designs can be reused by many streamed signs. */
export function billboardVariant(seed,index){
 const r=Alea('everwild-billboard-v2',String(seed),String(index));const palette=palettes[Math.floor(r()*palettes.length)];
 return Object.freeze({id:index,title:names[Math.floor(r()*names.length)],subtitle:lines[Math.floor(r()*lines.length)],background:palette[0],ink:palette[1],layout:Math.floor(r()*4),emblem:Math.floor(r()*4),wear:Math.floor(r()*100000)});
}
