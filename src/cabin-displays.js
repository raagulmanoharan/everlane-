import {radioReadout} from './radio-readout.js';

/** Keep the original opaque dashboard pixels, but only upload changed displays.
 * Cache exactly what is drawn, including the unquantized tuning marker.
 * Each cockpit owns its own painter; public radio snapshots remain uncached.
 */
export function createCabinDisplayPainter(speedScreen,radioScreen){
  let gearBefore,distanceBefore,enabledBefore,titleBefore,readoutBefore,progressBefore;
  return function paintDisplays(gear,odometer,state){
    const distance=odometer.toFixed(1).padStart(7,'0');
    if(gear!==gearBefore||distance!==distanceBefore){
      const c=speedScreen.ctx;c.fillStyle='#292b24';c.fillRect(0,0,512,96);c.fillStyle='#b1ac93';c.textAlign='center';c.textBaseline='middle';c.font='46px monospace';c.fillText(gear,55,50);c.fillText(distance,310,50);speedScreen.texture.needsUpdate=true;
      gearBefore=gear;distanceBefore=distance;
    }
    const enabled=!!state?.enabled,title=enabled?state.station.name.toUpperCase():'WORLD RADIO';
    const station=enabled?radioReadout(state.station):null;
    const readout=enabled?(station.frequency+' · '+station.genre).toUpperCase():'OFF',progress=enabled?state.scan.progress:undefined;
    if(enabled===enabledBefore&&title===titleBefore&&readout===readoutBefore&&progress===progressBefore)return;
    const r=radioScreen.ctx;r.fillStyle='#252921';r.fillRect(0,0,768,144);r.fillStyle=enabled?'#c8bd96':'#898e79';r.textBaseline='middle';
    r.textAlign='left';r.font='52px monospace';r.fillText('‹',26,68);r.textAlign='right';r.fillText('›',742,68);
    r.textAlign='center';r.font='34px monospace';r.fillText(title,384,48,520);
    r.font='23px monospace';r.fillText(readout,384,93,520);
    r.fillStyle='#6d725b';r.fillRect(126,125,516,2);if(enabled){r.fillStyle='#c8bd96';r.fillRect(126+progress*512,120,4,10);}radioScreen.texture.needsUpdate=true;
    enabledBefore=enabled;titleBefore=title;readoutBefore=readout;progressBefore=progress;
  };
}
