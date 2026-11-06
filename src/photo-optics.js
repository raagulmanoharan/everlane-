import * as THREE from 'three';
export const photoFov=(mm=35)=>THREE.MathUtils.radToDeg(2*Math.atan(24/(2*mm)));
export const finderFov=(mm=35)=>THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(photoFov(mm)/2))/.76));
export function captureSize(maxTextureSize=4096,maxRenderbufferSize=maxTextureSize){const width=Math.min(3840,maxTextureSize,maxRenderbufferSize);return{width:Math.floor(width/4)*4,height:Math.floor(width/4)*3};}
