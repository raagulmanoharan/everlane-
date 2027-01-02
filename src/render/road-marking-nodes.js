import {MAX_MARKING_RASTER_PAD} from '../road-marking-geometry.js';
import {Fn,If,attribute,positionLocal,modelViewMatrix,cameraProjectionMatrix,viewportSize,varyingProperty,vec2,vec4,max,min,length,clamp,fwidth} from 'three/tsl';

const span=varyingProperty('vec2','vRoadMarkingSpan');
export const markingPosition=Fn((_inputs,builder)=>{
 span.assign(vec2(0));
 if(!builder.geometry.hasAttribute('stripeAcross'))return positionLocal;
 const stripe=attribute('stripeSpan','vec2'),direction=attribute('stripeAcross','vec3');
 const result=positionLocal.toVar();
 If(stripe.y.greaterThan(0),()=>{
  const half=stripe.y.mul(.5),offset=stripe.x.sub(half),center=positionLocal.sub(direction.mul(offset));
  const clip=cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(center,1)));
  const edge=cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(center.add(direction.mul(half)),1)));
  const pixels=length(edge.xy.div(max(.001,edge.w)).sub(clip.xy.div(max(.001,clip.w))).mul(viewportSize).mul(.5));
  // At most one metre of raster support, normally < 0.75 screen pixels.
  // Coverage below restores the physical painted width, including subpixel lines.
  const padding=min(MAX_MARKING_RASTER_PAD,half.div(max(.00001,pixels)).mul(.75));
  const expanded=offset.mul(half.add(padding).div(max(.00001,half)));
  result.assign(center.add(direction.mul(expanded)));span.assign(vec2(expanded,half));
 });
 return result;
});
export const markingCoverage=Fn(()=>{
 const pixel=max(.000001,fwidth(span.x));
 // Integral of a box-filtered strip; thin lines conserve coverage rather than
 // oscillating between a fully bright pixel and a missing fragment.
 const a=clamp(span.x.add(span.y).div(pixel).add(.5),0,1);
 const b=clamp(span.x.sub(span.y).div(pixel).add(.5),0,1);
 return span.y.greaterThan(0).select(a.sub(b),1);
});
