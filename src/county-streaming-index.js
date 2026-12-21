// Cold junctions only need the addresses of their neighbours. Keep one
// packed adjacency list in graph order and resolve the 130 m lookahead
// for the nodes within the current streaming query.
export function createCountyStreamingIndex(manifest) {
  const size=256,cells=new Map(),lookup=new Map();
  const {nodes,graph}=manifest;
  for(let i=0;i<nodes.length;i++){
    const node=nodes[i];
    lookup.set(node.id,i);
    const key=Math.floor(node.x/size)*65536+Math.floor(node.z/size);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(i);
  }
  const offsets=new Uint32Array(nodes.length+1);
  for(const e of graph){
    const a=lookup.get(e.from),b=lookup.get(e.to);
    if(a===undefined||b===undefined)continue;
    offsets[a+1]++;offsets[b+1]++;
  }
  for(let i=1;i<offsets.length;i++)offsets[i]+=offsets[i-1];
  const cursor=offsets.slice();
  const adjacent=new (nodes.length<=65536?Uint16Array:Uint32Array)(offsets[nodes.length]);
  for(const e of graph){
    const a=lookup.get(e.from),b=lookup.get(e.to);
    if(a===undefined||b===undefined)continue;
    adjacent[cursor[a]++]=b;
    adjacent[cursor[b]++]=a;
  }
  return {
    targetsNear(x,z,radius=180){
      const targets=[];
      for(let ix=Math.floor((x-radius)/size);ix<=Math.floor((x+radius)/size);ix++)
        for(let iz=Math.floor((z-radius)/size);iz<=Math.floor((z+radius)/size);iz++)
          for(const i of cells.get(ix*65536+iz)||[]){
            const node=nodes[i];
            if(Math.hypot(node.x-x,node.z-z)>=radius)continue;
            for(let k=offsets[i];k<offsets[i+1];k++){
              const to=nodes[adjacent[k]],dx=to.x-node.x,dz=to.z-node.z;
              const length=Math.hypot(dx,dz)||1;
              targets.push({x:node.x+(dx/length)*130,z:node.z+(dz/length)*130});
            }
          }
      return targets;
    }
  };
}
