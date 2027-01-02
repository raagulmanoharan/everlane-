// A WebGPU API can be present with only a CPU adapter. In that case try
// the existing full-profile WebGL path. Never discard a hardware adapter,
// change the scene profile or strand a WebGPU-only browser without a canvas.
export async function selectBackend({gpu,canvas,choice,createCanvas}){
  if(canvas||!gpu||choice==='gl')return {canvas,gl:true};
  if(choice==='webgpu')return {gl:false};
  try{
    const adapter=await gpu.requestAdapter({powerPreference:'high-performance'});
    if(adapter&&!(adapter.info?.isFallbackAdapter??adapter.isFallbackAdapter))return {gl:false};
    const candidate=createCanvas();
    const gl=candidate.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});
    if(gl&&(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')))
      return {canvas:candidate,gl:true};
  }catch{
    // Let Three handle adapter request errors and its normal fallback.
  }
  return {gl:false};
}
