import {COUNTY} from './county-config.js';
import {project,unproject,northing,groundZ} from './map-projection.js';
import {localRelief} from './map-terrain.js';

const b=COUNTY.bounds,spanX=b.maxX-b.minX,spanZ=b.maxZ-b.minZ;
const centre={x:(b.minX+b.maxX)/2,z:(b.minZ+b.maxZ)/2};
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));

// Tilt towards the county model as we pull back. Keep the selected
// ground point under the cursor or pinch centre across both cameras.
const inclination=.65;
export function frameCounty(view,zoom=1,point=centre,u=view.width/2,v=view.height/2){
  const base=Math.min(view.width/spanX,view.height/(spanZ*.34));
  view.zoom=clamp(zoom,1,Math.max(120,2/base));
  view.regional=!localRelief(view);
  view.scale=base*view.zoom;
  view.tilt=view.regional?Math.min(1,view.height/(spanZ*base)):inclination;
  if(view.regional)delete view.local;
  if(view.zoom===1){
    view.x=centre.x;view.z=centre.z;
  }else{
    const w=view.width/(2*view.scale),h=view.height/(2*view.scale*view.tilt);
    const x=clamp(point.x+(view.width/2-u)/view.scale,b.minX+w,b.maxX-w);
    const z=northing(view,point.x,point.z)+(v-view.height/2)/(view.scale*view.tilt);
    view.z=clamp(view.regional?z:groundZ(view,x,z),b.minZ+h,b.maxZ-h);
    view.x=x;
  }
}

export function frameApproach(view,paths,place){
  const bounds=paths.filter(({r})=>r.parent===place.id&&r.site||r.id==='arrival:'+place.id).map(p=>p.bounds);
  let x0=place.x,x1=x0,z0=place.z,z1=z0;
  for(const [l,lo,r,hi] of bounds){
    x0=Math.min(x0,l);z0=Math.min(z0,lo);x1=Math.max(x1,r);z1=Math.max(z1,hi);
  }
  // Leave space for a little receiving road at each portal and for the
  // selector on short displays. No hidden sights are added to the catalogue.
  const scale=Math.min((view.width-130)/Math.max(x1-x0+130,630),
    (view.height-85)/Math.max((z1-z0+210)*.80,370));
  const zoom=Math.max(5,scale/view.scale*view.zoom);
  delete view.local;
  frameCounty(view,zoom,{x:(x0+x1)/2,z:(z0+z1)/2});
}

const icons={
  in:'M5 12h14M12 5v14',out:'M5 12h14',
  county:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  car:'M12 2v3m0 14v3M2 12h3m14 0h3M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0'
};

export function createChartZoom({area,browser,view,canvas,changed,target,position,roads}){
  const bar=document.createElement('nav');
  bar.className='chart-zoom';bar.setAttribute('aria-label','Chart scale and position');
  for(const [key,label] of Object.entries({in:'Zoom in (+)',out:'Zoom out (−)',car:'Centre on your car',county:'Show whole county (0)'})){
    const button=document.createElement('button');
    button.type='button';button.dataset.map=key;button.title=label;button.setAttribute('aria-label',label);
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
    bar.append(button);
  }
  area.append(bar);
  canvas.setAttribute('aria-label',canvas.getAttribute('aria-label')+' Scroll or pinch to zoom. Drag to pan. Press 0 for the whole county.');
  const arrival=document.createElement('button');
  arrival.type='button';arrival.dataset.map='arrival';arrival.textContent='Approach';
  arrival.title='Show approach roads and parking (F)';
  browser.append(arrival);
  function refresh(){
    area.classList.toggle('relief-chart',localRelief(view));
    area.classList.toggle('zoomed',view.zoom>1);
    bar.querySelector('[data-map="out"]').disabled=view.zoom===1;
    bar.querySelector('[data-map="in"]').disabled=view.zoom>=120&&view.scale>=2;
    arrival.hidden=!target()?.id;
  }
  function move(factor,from,to=from){
    if(!view.scale||!view.width)return;
    const zoom=factor*view.zoom;
    if(zoom<=1&&view.zoom===1)return;
    frameCounty(view,zoom,unproject(view,...from),...to);
    changed();
  }
  function locate(place){
    if(!view.width||!place)return;
    frameApproach(view,roads(),place);
    changed();
  }
  function action(key){
    const [u,v]=[view.width/2,view.height/2];
    if(key==='in'||key==='out'){
      // Keep the selected stop in frame when stepping from the whole
      // island to an approach with the keyboard or touch controls.
      const point=target()||position;
      const [x,y]=project(view,point.x,point.z);
      const anchor=x>=0&&x<=view.width&&y>=0&&y<=view.height?[x,y]:[u,v];
      move(key==='in'?2:.5,anchor,[u,v]);
    }else if(key==='county'){frameCounty(view);changed();}
    else if(key==='car'){frameCounty(view,Math.max(12,view.zoom),position);changed();}
    else if(key==='arrival'){locate(target());}
    else return false;
    return true;
  }
  return {refresh,move,action,locate};
}
