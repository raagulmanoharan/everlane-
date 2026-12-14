import * as THREE from 'three';

// Read the game's composited WebGPU output, independent of the browser compositor.
export async function readDrivingFrame(renderer,post){
  const size=renderer.getDrawingBufferSize(new THREE.Vector2()),previous=renderer.getRenderTarget();
  const target=new THREE.RenderTarget(size.x,size.y,{type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false});
  target.texture.name='QA final presentation readback';
  try{
    renderer.setRenderTarget(target);post.render(0);
    const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,size.x,size.y);
    const canvas=document.createElement('canvas');canvas.width=size.x;canvas.height=size.y;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),size.x,size.y),0,0);
    return canvas.toDataURL('image/png');
  }finally{renderer.setRenderTarget(previous);target.dispose();}
}
