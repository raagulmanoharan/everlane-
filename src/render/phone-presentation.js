import {Matrix4, RenderTarget, UnsignedByteType, Vector2} from 'three/webgpu';
import {Fn, If, abs, dot, float, max, min, mix, smoothstep, texture, uniform, uv, vec2, vec3, vec4} from 'three/tsl';

// Resize the shaded rectangle, never its storage. Equal margins keep the
// transform identical for WebGPU and WebGL despite opposite texture origins.
export function phoneViewport(width,height,scale) {
  const margin=n=>Math.max(0,Math.min(Math.floor((n-1)/2),Math.round(n*(1-scale)/2)));
  const x=margin(width),y=margin(height);
  return {x,y,width:width-2*x,height:height-2*y};
}

export function phonePresentation(target,{temporal=false,webgl=true}={}) {
  const scale=uniform(new Vector2(1,1)),extent=uniform(new Vector2(.5,.5));
  const texel=uniform(new Vector2(1,1));
  // Keep just the previous *unfiltered* colour. This avoids accumulating
  // ghost trails on the moving sedan, rain, wipers and passing rail posts.
  let spare=temporal?new RenderTarget(1,1,{type:UnsignedByteType,depthBuffer:false,stencilBuffer:false}):null;
  const history=spare?texture(spare.texture):null;
  const reprojection=uniform(new Matrix4()),weight=uniform(0);
  const shutter=uniform(0),nearPlane=uniform(.28);
  let valid=false;
  function resize(fraction) {
    const {width:w,height:h}=target;
    const v=phoneViewport(w,h,fraction);
    if(spare){
      if(target.viewport.z!==v.width||target.viewport.w!==v.height||spare.width!==w||spare.height!==h)valid=false;
      spare.setSize(w,h);
    }
    target.viewport.set(v.x,v.y,v.width,v.height);
    scale.value.set(v.width/w,v.height/h);
    // Clamp to the centres of the outer shaded pixels. Otherwise a bilinear
    // sample blends in the clear colour or the previous, larger viewport.
    extent.value.set((v.width-1)/(2*w),(v.height-1)/(2*h));
    texel.value.set(1/w,1/h);
  }
  const project=p=>p.sub(.5).mul(scale).clamp(extent.negate(),extent).add(.5);
  const source=texture(target.texture,project(uv())).rgb;

  // Rotate the two RGBA8 buffers before the existing grade draw. Compose
  // matrices in JS double precision, as the island can be 44 km from zero.
  function begin(display,previous,inverse,continuous,amount=0,near=.28) {
    if(!spare)return;
    if(valid){
      const old=display.renderTarget;
      display.renderTarget=spare;
      spare=old;
      history.value=spare.texture;
    }
    shutter.value=valid&&continuous?amount:0;
    nearPlane.value=near;
    weight.value=valid&&continuous ? .46 : 0;
    reprojection.value.multiplyMatrices(previous,inverse);
    valid=true;
  }
  function resolve(display,antialiased) {
    if(!history)return antialiased;
    return Fn(()=>{
      const q=uv(),current=display.rgb.toVar();
      // A five-tap cross supplies both the spatial edge estimate and the
      // colour envelope for clipping the previous frame. Do not sharpen
      // isolated samples on a moving wire, leaf tip or specular highlight.
      const tap=(x,y)=>display.sample(q.add(texel.mul(vec2(x,y)))).rgb.toVar();
      const n=tap(0,-1),s=tap(0,1),w=tap(-1,0),e=tap(1,0);
      const lo=min(current,min(min(n,s),min(w,e))).toVar();
      const hi=max(current,max(max(n,s),max(w,e))).toVar();
      const luma=vec3(.2126,.7152,.0722);
      const range=dot(hi.sub(lo),luma);
      const mean=n.add(s).add(w).add(e).mul(.25).toVar();
      const edge=abs(dot(current.sub(mean),luma)).div(max(.025,range));
      // A single dark LOD stipple against cloud has a ratio near one.
      // A real continuous edge shares its colour with two or three taps,
      // so it gets only the lighter spatial pass.
      const isolated=smoothstep(.66,.98,edge);
      // Preserve continuous lines on plates, lamp housings and facades.
      // Smooth isolated sparkles, but restore a little midtone contrast
      // on coherent surfaces using the same five taps and local bounds.
      const detail=smoothstep(.035,.16,range).mul(float(1).sub(smoothstep(.24,.55,edge)));
      const crisp=current.add(current.sub(mean).mul(detail.mul(.32))).clamp(lo,hi);
      const spatial=mix(crisp,mean,smoothstep(.16,.64,edge).mul(.24).add(isolated.mul(.48)));

      // WebGL has signed NDC depth. Texture UVs are top-left on both
      // backends. Scene depth lives in the shaded sub-rectangle, whereas
      // previous colour is already in full presentation coordinates.
      const depth=texture(target.depthTexture,project(q)).x;
      const clip=vec4(q.x.mul(2).sub(1),float(1).sub(q.y.mul(2)),webgl?depth.mul(2).sub(1):depth,1);
      const prior=reprojection.mul(clip).toVar();
      const prev=prior.xy.div(max(.001,prior.w)).mul(vec2(.5,-.5)).add(.5).toVar();
      const old=history.sample(prev.clamp()).rgb.toVar();
      const jump=abs(old.sub(current));
      const reject=smoothstep(.055,.22,max(jump.r,max(jump.g,jump.b)));
      const pixels=prev.sub(q).div(texel);
      const moving=smoothstep(12*12,32*32,dot(pixels,pixels));
      const inside=prev.x.greaterThan(0).and(prev.y.greaterThan(0)).and(prev.x.lessThan(1)).and(prev.y.lessThan(1)).and(prior.w.greaterThan(0));
      const trust=inside.select(weight.mul(float(1).sub(max(isolated,max(reject,moving)))),0);
      const resolved=mix(spatial,old.clamp(lo.sub(.008),hi.add(.008)),trust).toVar();
      // Use the existing reprojection and current colour. In perspective
      // depth, near/(1-depth) approximates distance over these first metres.
      // Protect the entire sedan and reject taps crossing its silhouette.
      const verge=smoothstep(.22,.39,abs(q.x.sub(.5)));
      const fade=smoothstep(nearPlane.div(mix(8.8,2.5,verge)).negate(),
        nearPlane.div(mix(14,6,verge)).negate(),depth.sub(1));
      const amount=shutter.mul(fade).mul(smoothstep(1,16,dot(pixels,pixels)));
      If(amount.greaterThan(.001).and(inside),()=>{
        const delta=prev.sub(q).mul(min(.58,float(4).div(max(1,pixels.length())))).toVar();
        const sample=t=>{
          const at=q.add(delta.mul(t));
          const z=texture(target.depthTexture,project(at)).level(0).x;
          const ok=abs(z.sub(depth)).lessThan(max(.0001,float(1).sub(depth).mul(.16)));
          return ok.select(display.sample(at).level(0).rgb,resolved);
        };
        const trail=sample(.5).add(sample(1)).add(resolved).div(3);
        resolved.assign(mix(resolved,trail,amount));
      });
      return vec4(resolved,1);
    })();
  }
  return {resize,project,source,resolve,begin,temporal,
    get blur(){return shutter.value;},
    get bytes(){return spare?spare.width*spare.height*4:0;},
    dispose(){spare?.dispose();}};
}
