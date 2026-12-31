import {Matrix4,Vector4} from 'three';

// Framebuffer copies and screenUV both use a top-left origin in Three.
// Grow in tiles instead of reallocating on each suspension movement.
export function glassRegion(){
 const clip=new Matrix4(),p=new Vector4(),rect=new Vector4();
 let retainedW=0,retainedH=0,lastWidth=0,lastHeight=0;
 return function region(exterior,bindings,camera,target,width,height){
  rect.set(0,0,width,height);
  if(!exterior||lastWidth!==width||lastHeight!==height){
   retainedW=retainedH=0;lastWidth=width;lastHeight=height;
  }
  if(!exterior||!target||!bindings.size||camera.isArrayCamera)return rect;
  const v=target.viewport;
  // Only centred viewports are origin-independent on GL and WebGPU.
  if(v&&(2*v.x+v.z!==width||2*v.y+v.w!==height))return rect;
  const sx=(v?.z??width)*.5,sy=(v?.w??height)*.5;
  let left=width,right=0,top=height,bottom=0;
  for(const [mesh,binding] of bindings){
   const {min,max}=binding.box;
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
   for(let k=0;k<8;k++){
    p.set(k&1?min.x:max.x,k&2?min.y:max.y,k&4?min.z:max.z,1).applyMatrix4(clip);
    if(!(p.w>camera.near))return rect;
    const x=width*.5+sx*p.x/p.w,y=height*.5-sy*p.y/p.w;
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
   }
  }
  // Three pixels of droplet displacement, a bilinear neighbour and
  // guard pixels for projection rounding at distant world coordinates.
  left=Math.max(0,Math.floor(left)-6);right=Math.min(width,Math.ceil(right)+6);
  top=Math.max(0,Math.floor(top)-6);bottom=Math.min(height,Math.ceil(bottom)+6);
  if(!(right>left&&bottom>top))return rect;
  retainedW=Math.min(width,Math.max(retainedW,Math.ceil((right-left)/64)*64));
  retainedH=Math.min(height,Math.max(retainedH,Math.ceil((bottom-top)/64)*64));
  return rect.set(Math.min(left,width-retainedW),Math.min(top,height-retainedH),retainedW,retainedH);
 };
}
