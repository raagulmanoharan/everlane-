export function createJuneCurtain(parent=document.body){
 const layer=document.createElement('div');layer.dataset.juneCurtain='';layer.setAttribute('aria-hidden','true');
 layer.style.cssText='position:fixed;inset:0;z-index:19;background:#000;opacity:0;pointer-events:none;visibility:hidden';
 parent.append(layer);
 return {set(value){layer.style.opacity=String(value);layer.style.visibility=value>0?'visible':'hidden';},dispose(){layer.remove();}};
}
