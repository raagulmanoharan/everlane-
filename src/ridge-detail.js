import {BufferAttribute} from 'three';

// Keep the expensive 16 m attribute grid and its sliding cache unchanged.
// Split only cliff edges crossing the core of a mountain pass. Both triangles
// that touch an edge use the same midpoint, even across a change in density.
export function* refineRidges(world,g,ox,oz,previous){
  const habitat=world.county?.passHabitat;
  if(!habitat||!habitat(ox,oz))return;
  const p=g.attributes.position,base=g.index.array,edges=new Map(),samples=[];
  const index=[];
  function midpoint(a,b){
    const rise=Math.abs(p.getY(a)-p.getY(b));
    // Break long angular skyline runs on the shoulders too, but leave flat
    // valley floors and low relief at the original sampling density.
    if(rise<8.5)return -1;
    const key=Math.min(a,b)*p.count+Math.max(a,b);
    const known=edges.get(key);
    if(known!==undefined)return known;
    const x=ox+.5*(p.getX(a)+p.getX(b)),z=oz+.5*(p.getZ(a)+p.getZ(b));
    if(Math.abs(habitat(x,z))<(rise<13?.87:.55))return -1;
    const id=p.count+samples.length;
    edges.set(key,id);
    samples.push({a,b,x,z});
    return id;
  }
  // Rotate the polygon so a single cut is AB, or a pair is AB and BC.
  // Preserve PlaneGeometry winding throughout, including one-cut neighbours.
  function split(a,b,c,ab,bc,ca){
    if(ab<0&&bc<0&&ca<0){index.push(a,b,c);return;}
    if(ab<0||ca>=0&&bc<0){split(b,c,a,bc,ca,ab);return;}
    if(bc<0)index.push(a,ab,c,ab,b,c);
    else if(ca<0)index.push(a,ab,c,ab,bc,c,ab,b,bc);
    else index.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
  }
  for(let i=0;i<base.length;i+=3){
    if(i%768===0)yield;
    const a=base[i],b=base[i+1],c=base[i+2];
    split(a,b,c,midpoint(a,b),midpoint(b,c),midpoint(c,a));
  }
  if(!samples.length)return;
  // The far grid slides in 256 m steps. Cache the exact 8 m lattice
  // sample, including the overlapping edges. Retain only the current tile.
  const heights=new Map();
  g.deleteAttribute('normal');
  for(const [key,attribute] of Object.entries(g.attributes)){
    yield;
    const {array,itemSize:size}=attribute,data=new Float32Array((p.count+samples.length)*size);
    data.set(array);
    for(let i=0;i<samples.length;i++){
      if(i%(key==='position'?4:512)===0)yield;
      const {x,z,a,b}=samples[i];
      const offset=(p.count+i)*size;
      for(let j=0;j<size;j++)data[offset+j]=(array[a*size+j]+array[b*size+j])*.5;
      if(key==='position'){
        // County z spans 10,000 cells. A 16,384-cell stride is unique.
        const address=x*2048+z/8;
        const y=previous?.get(address)??world.heightAt(x,z)-.04;
        heights.set(address,y);
        data[offset+1]=y;
      }
    }
    g.setAttribute(key,new BufferAttribute(data,size));
  }
  g.setIndex(index);
  return heights;
}
