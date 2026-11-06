// Circular resting blade profile adapted from GrassSystemThreeJS, src/grass.js
// b236b2a38d9f35daa2ddc7b0152544b10e635d0c, © 2026 mohamedachrefelouafi (MIT).
// Full notice: public/licenses/GrassSystemThreeJS-MIT.txt.
// Bake the resting arc into three shared tuft geometries once. The existing
// native TSL wind still bends them and transforms normals on the GPU; no new
// terrain/noise work or per-blade JavaScript runs while driving.
export function sampleGrassArc(length,curl,t){
  const a=curl*t,a2=a*a;
  const y=Math.abs(a)<.001?length*t*(1-a2/6+a2*a2/120):length*Math.sin(a)/curl;
  const z=Math.abs(a)<.001?length*t*(a/2-a*a2/24+a*a2*a2/720):length*2*Math.sin(a/2)**2/curl;
  return {y,z,ny:-Math.sin(a),nz:Math.cos(a)};
}
