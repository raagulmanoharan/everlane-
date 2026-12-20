// Copy the same Float3 and IndexedTriangle arrays into the installed Jolt
// build without manufacturing a JS wrapper for every vertex and triangle.
// Probe both the stride and the field order through the public bindings.
// Anything else uses the per-field setters, including tiny test shapes.
const layouts=new WeakMap();
function packedLayout(J,points,faces){
  if(!J.getPointer||!J.HEAPF32||!J.HEAPU32||points.size()<2||faces.size()<2)return false;
  if(layouts.has(J))return layouts.get(J);
  const a=points.at(0),b=faces.at(0),pa=J.getPointer(a),pb=J.getPointer(b);
  let packed=pa%4===0&&pb%4===0&&J.getPointer(points.at(1))-pa===12&&J.getPointer(faces.at(1))-pb===20;
  if(packed){
    // The first point and face will be overwritten before Sanitize().
    a.x=1;a.y=2;a.z=3;
    for(let k=0;k<3;k++)b.set_mIdx(k,k+1);
    b.mMaterialIndex=9;b.mUserData=4;
    for(let k=0;k<3;k++)packed&&=J.HEAPF32[pa/4+k]===k+1&&J.HEAPU32[pb/4+k]===k+1;
    packed&&=J.HEAPU32[pb/4+3]===9&&J.HEAPU32[pb/4+4]===4;
    b.mMaterialIndex=0;b.mUserData=0;
  }
  layouts.set(J,packed);
  return packed;
}

export function* uploadJoltMesh(J,shape,vertices,indices,tags){
  if(vertices.length%3||indices.length%3)throw new RangeError('Expected XYZ triples and triangle indices');
  const points=shape.mTriangleVertices,faces=shape.mIndexedTriangles;
  points.resize(vertices.length/3);
  faces.resize(indices.length/3);
  if(packedLayout(J,points,faces)){
    J.HEAPF32.set(vertices,J.getPointer(points.at(0))/4);
    const offset=J.getPointer(faces.at(0))/4;
    for(let first=0;first<indices.length;first+=3072){
      // A growth of the WASM heap between slices can replace its views.
      const words=J.HEAPU32,end=Math.min(indices.length,first+3072);
      for(let i=first,j=offset+first/3*5;i<end;i+=3,j+=5){
        words[j]=indices[i];words[j+1]=indices[i+1];words[j+2]=indices[i+2];
        // Leave Jolt's own material index alone. Contact tags are user data.
        if(tags)words[j+4]=tags[i/3]||0;
      }
      yield;
    }
    return;
  }
  for(let i=0;i<vertices.length;i+=3){
    const a=points.at(i/3);a.x=vertices[i];a.y=vertices[i+1];a.z=vertices[i+2];
    if(i%384===381)yield;
  }
  for(let i=0;i<indices.length;i+=3){
    const t=faces.at(i/3);
    for(let j=0;j<3;j++)t.set_mIdx(j,indices[i+j]);
    if(tags)t.mUserData=tags[i/3]||0;
    if(i%384===381)yield;
  }
}
