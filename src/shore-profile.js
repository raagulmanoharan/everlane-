// A shoreline is a continuous radial profile. Sample the folds by bearing,
// not radius, so a short inlet can never open a second lake on the far slope.
const ease=(a,b,x)=>{
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
};

// u and v are unit directions in basin space.
export function shoreRadius(w,u,v){
 const port=w.islands.length!==0;
 const fold=Math.sin(7*u+9*v)+.68*Math.sin(16*v-11*u)+.34*Math.sin(29*u+25*v);
 const point=ease(-.98,1.6,fold),spit=ease(.32,.9,v+.23*u);
 // Leave open water along the ferry's tangent behind the lantern island.
 const channel=port?ease(.21,.43,-u)*ease(.06,.20,v):0;
 // The high road sits above a steep scarp on the exposed eastern bank.
 const bluff=port?ease(.5,.77,u)*ease(.06,.37,v):0;
 const cut=.962-.14*point-.076*spit;
 const edge=cut+(Math.min(cut,.79-.047*point)-cut)*bluff;
 return edge+(1-edge)*channel;
}
export function shoreCut(w,x,z){
 const b=w.basin,u=(x-b.x)/b.rx,v=(z-b.z)/b.rz,r=Math.sqrt(u*u+v*v);
 if(r>=1||z<=w.shoreZ-15)return 0;
 // A straight engineered apron gives way to a fractured bank beyond the quay.
 const line=w.shoreZ+ease(66,123,Math.abs(x))*
    (7*Math.sin(x*.075)+3.6*Math.sin(x*.143+2)+2*Math.cos(x*.31));
 const landward=ease(line,line+w.shoreBlend,z);
 if(r<.54||landward===0)return landward;
 const edge=shoreRadius(w,u/r,v/r);
 return landward*(1-ease(edge-.155,edge,r));
}

export function islandShelf(island,x,z){
 const dx=(x-island.x)/island.rx,dz=(z-island.z)/island.rz;
 const r2=dx*dx+dz*dz;
 if(r2<.52)return 1;
 if(r2>2.26)return 0;
 const rock=.13+.065*Math.sin(x*.31+z*.13)+.05*Math.cos(z*.54-x*.21),r=Math.sqrt(r2);
 return 1-ease(.72,1.18,r-rock*ease(.72,1,r));
}

export function shoreDepth(w,x,z){
 let bed=-w.bedDepth*shoreCut(w,x,z);
 for(const island of w.islands)bed+=(island.top-bed)*islandShelf(island,x,z);
 return Math.max(0,w.level-bed);
}
