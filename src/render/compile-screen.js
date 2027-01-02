import {NodeMaterial,QuadMesh} from 'three/webgpu';

// QuadMesh.render temporarily installs Three's full-screen vertex node.
// Calling compileAsync on a bare quad instead builds a different MVP shader.
// Read the node through the same synchronous render hook, without a GPU draw.
function fullscreenVertex(){
  const probe=new QuadMesh(new NodeMaterial());
  let vertex;
  probe.render({render(quad){vertex=quad.material.vertexNode;}});
  probe.material.dispose();
  return vertex;
}
const screenVertex=fullscreenVertex();

export async function compileScreen(renderer,target,quad,material=quad.material){
  const previous=renderer.getRenderTarget(),old=quad.material,vertex=material.vertexNode;
  try{
    renderer.setRenderTarget(target);
    quad.material=material;
    material.vertexNode=screenVertex;
    await renderer.compileAsync(quad,quad.camera);
  }finally{
    material.vertexNode=vertex;
    quad.material=old;
    renderer.setRenderTarget(previous);
  }
}
