/** Virtual FM dial positions are stable game presets, not terrestrial broadcast frequencies. */
export function radioReadout(station){
 return {frequency:Number(station.dial||87.5).toFixed(1)+' FM',name:station.name,genre:station.mood||(station.tags||[]).slice(0,2).join(' / ')||'Eclectic'};
}
