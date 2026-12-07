// A compact broad phase for immutable, already ordered records. Contiguous
// leaves retain the caller's original traversal/tie order; exact geometry tests
// still belong to the caller. A query can tighten range.padding as it finds a
// nearer result. Float64 bounds avoid rounding away narrow road-edge queries.
export function createOrderedBoundsIndex(items,boundsFor,leafSize=8){
 if(!Number.isInteger(leafSize)||leafSize<1)throw new RangeError('Positive leaf size required');
 const boxes=[],spans=[];
 function build(start,end){
  const node=spans.length/3,offset=node*4;
  spans.push(start,end,0);boxes.push(Infinity,-Infinity,Infinity,-Infinity);
  if(end-start>leafSize){
   const middle=(start+end)>>>1,left=build(start,middle)*4,right=build(middle,end)*4;
   boxes[offset]=Math.min(boxes[left],boxes[right]);boxes[offset+1]=Math.max(boxes[left+1],boxes[right+1]);
   boxes[offset+2]=Math.min(boxes[left+2],boxes[right+2]);boxes[offset+3]=Math.max(boxes[left+3],boxes[right+3]);
  }else for(let i=start;i<end;i++){
   const b=boundsFor(items[i]);
   boxes[offset]=Math.min(boxes[offset],b[0]);boxes[offset+1]=Math.max(boxes[offset+1],b[1]);
   boxes[offset+2]=Math.min(boxes[offset+2],b[2]);boxes[offset+3]=Math.max(boxes[offset+3],b[3]);
  }
  spans[node*3+2]=spans.length/3;return node;
 }
 if(items.length)build(0,items.length);
 const bounds=new Float64Array(boxes),ranges=new Uint32Array(spans),nodes=ranges.length/3;
 return {bytes:bounds.byteLength+ranges.byteLength,nodes,
  // Hot clearance/proximity queries do not need one IteratorResult allocation
  // per accepted record. Keep exactly the same order and live range contraction.
  visit(x,z,range,visitor){
   for(let node=0;node<nodes;){
    const b=node*4,r=node*3,padding=typeof range==='number'?range:range.padding;
    if(x<bounds[b]-padding||x>bounds[b+1]+padding||z<bounds[b+2]-padding||z>bounds[b+3]+padding){node=ranges[r+2];continue;}
    const start=ranges[r],end=ranges[r+1];node++;
    if(end-start<=leafSize)for(let i=start;i<end;i++)visitor(items[i]);
   }
  },
  *query(x,z,range=0){
   for(let node=0;node<nodes;){
    const b=node*4,r=node*3,padding=typeof range==='number'?range:range.padding;
    if(x<bounds[b]-padding||x>bounds[b+1]+padding||z<bounds[b+2]-padding||z>bounds[b+3]+padding){node=ranges[r+2];continue;}
    const start=ranges[r],end=ranges[r+1];node++;
    if(end-start<=leafSize)for(let i=start;i<end;i++)yield items[i];
   }
  },
 };
}
