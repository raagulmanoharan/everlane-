import design from '../assets/source/controller-console/design.json';

// The model and the hit targets read the same normalized rectangles. Artwork
// is optional: a slow/failed image leaves fully functional, labelled pads.
export function createControllerSkin(panel) {
  const images=new Map();
  let mode, revision=0, disposed=false;
  function load(name) {
    if(!images.has(name)) {
      const image=new Image();
      image.src=`${import.meta.env.BASE_URL}assets/controller-console/${name}.webp`;
      images.set(name,image.decode().then(()=>image).catch(()=>null));
    }
    return images.get(name);
  }
  return {
    setMode(next) {
      if(disposed||next===mode)return;
      mode=next;const current=++revision;
      delete panel.dataset.skin;panel.style.backgroundImage='';
      for(const [name,[x,y,width,height]] of Object.entries(design[mode])) {
        const button=panel.querySelector(name==='settings'?'#open-settings':`[data-control="${name}"]`);
        Object.assign(button.style,{left:`${100*x}%`,top:`${100*y}%`,width:`${100*width}%`,height:`${100*height}%`});
        const radius=Math.min(.008,height*design.height*.30);
        button.style.borderRadius=`${100*radius/(width*design.width)}% / ${100*radius/(height*design.height)}%`;
      }
      void load(mode).then(image=>{
        if(disposed||current!==revision||!image)return;
        panel.style.backgroundImage=`url("${image.src}")`;
        panel.dataset.skin=mode;
      });
    },
    dispose(){disposed=true;revision++;images.clear();},
  };
}
