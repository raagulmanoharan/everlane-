import {Vector2} from 'three/webgpu';
import {Fn, dot, max, min, smoothstep, texture, uniform, uv, vec2, vec3, vec4} from 'three/tsl';

// Resize the shaded rectangle, never its storage. Equal margins keep the
// transform identical for WebGPU and WebGL despite opposite texture origins.
export function phoneViewport(width,height,scale) {
  const margin=n=>Math.max(0,Math.min(Math.floor((n-1)/2),Math.round(n*(1-scale)/2)));
  const x=margin(width),y=margin(height);
  return {x,y,width:width-2*x,height:height-2*y};
}

export function phonePresentation(target) {
  const scale=uniform(new Vector2(1,1)),extent=uniform(new Vector2(.5,.5));
  const texel=uniform(new Vector2(1,1));
  function resize(fraction) {
    const {width:w,height:h}=target;
    const v=phoneViewport(w,h,fraction);
    target.viewport.set(v.x,v.y,v.width,v.height);
    scale.value.set(v.width/w,v.height/h);
    // Clamp to the centres of the outer shaded pixels. Otherwise a bilinear
    // sample blends in the clear colour or the previous, larger viewport.
    extent.value.set((v.width-1)/(2*w),(v.height-1)/(2*h));
    texel.value.set(1/w,1/h);
  }
  const project=p=>p.sub(.5).mul(scale).clamp(extent.negate(),extent).add(.5);
  const source=texture(target.texture,project(uv())).rgb;

  // A bounded luminance correction in the existing FXAA draw. Protect
  // high-contrast silhouettes and subpixel leaves, and avoid colour fringes.
  function resolve(display,antialiased) {
    return Fn(()=>{
      const weights=vec3(.2126,.7152,.0722);
      const value=antialiased.rgb.toVar();
      const luma=(x,y)=>dot(display.sample(uv().add(texel.mul(vec2(x,y)))).rgb,weights).toVar();
      const n=luma(0,1),s=luma(0,-1),w=luma(-1,0),e=luma(1,0);
      const range=max(max(n,s),max(w,e)).sub(min(min(n,s),min(w,e)));
      const detail=dot(value,weights).sub(n.add(s).add(w).add(e).mul(.25));
      const amount=smoothstep(.12,.34,range).oneMinus().mul(.42);
      return vec4(value.add(detail.mul(amount).clamp(-.024,.024)).saturate(),1);
    })();
  }
  return {resize,project,source,resolve};
}
