import {mountainNoise} from './mountain-field.js';

// Contours follow surveyed road stations in the county file. Both the
// physics heightfield and distant meshes query the same world coordinates.
export const HIGH_PASS=Object.freeze({id:'high-pass',road:'regional-148/part-1-1',index:111});
export const PASSES=[
  {...HIGH_PASS,radius:840,side:-1,bend:17},
  {road:'belt-24-2',index:471,radius:1250,side:1,bend:-14},
  {road:'regional-90',index:83,radius:610,side:-1,bend:-12},
  {road:'regional-120',index:135,radius:660,side:1,bend:14},
];
const ease=(lo,hi,v)=>{
  const t=Math.min(1,Math.max(0,(v-lo)/(hi-lo)));
  return t*t*(3-2*t);
};

// These reaches have no junctions, structures, lakes or other roads in
// the envelope. Build a small height and easting profile at load time.
// A 4 m lookup avoids a road graph search at every terrain vertex.
export function createPassRelief(roads,points,seed){
  const profiles=[],noise=new Float64Array(3);
  for(const {road,index,radius,side} of PASSES){
    const r=roads.get(road);
    if(!r||index+27>=r.count)continue;
    const origin=(r.start+index)*8,x=points[origin],z=points[origin+2];
    const n=Math.ceil(radius/4),line=new Float32Array(2*(2*n+1));
    let k=r.start*8;
    const end=(r.start+r.count-1)*8;
    for(let i=0;i<=2*n;i++){
      const target=z+4*(n-i);
      while(k+8<end&&points[k+10]>target)k+=8;
      const t=Math.min(1,Math.max(0,(target-points[k+2])/(points[k+10]-points[k+2]||1)));
      line[2*i]=points[k]+t*(points[k+8]-points[k]);
      line[2*i+1]=points[k+1]+t*(points[k+9]-points[k+1]);
    }
    profiles.push({x,z,radius,side,n,line});
  }
  function habitat(x,z){
    for(let i=0;i<profiles.length;i++){
      const r=profiles[i];
      if(Math.abs(x-r.x)<r.radius&&Math.abs(z-r.z)<r.radius){
        const j=2*(r.n+Math.round((r.z-z)*.25));
        const bank=(x-r.line[j])*r.side;
        // Negative values mark the open, downhill side of the cut.
        return (bank<0?-1:1)*(1-ease(.50,1,Math.hypot(x-r.x,z-r.z)/r.radius));
      }
    }
    return 0;
  }
  function relief(x,z,h,warp,fold,talus){
    for(let i=0;i<profiles.length;i++){
      const r=profiles[i],along=r.z-z;
      if(Math.abs(x-r.x)>=r.radius||Math.abs(along)>=r.radius)continue;
      const edge=1-ease(.55,1,Math.hypot(x-r.x,along)/r.radius);
      if(!edge)continue;
      const u=r.n+along*.25,j=Math.floor(u),t=u-j,k=2*j;
      const cross=(x-r.line[k]+(r.line[k]-r.line[k+2])*t)*r.side;
      const bed=r.line[k+1]*(1-t)+r.line[k+3]*t;
      // Spurs run diagonally across the valley. Folded noise cuts
      // drainage channels off the sides of those spurs. The frequencies
      // are bounded by the 4 m ground mesh and 16 m distant mesh.
      const d=Math.abs(cross),toe=ease(10,38,d);
      const spine=along+.46*cross+warp*58;
      mountainNoise(spine/135,cross/192,seed+5813,noise);
      const knuckle=noise[0];
      mountainNoise(spine/54+knuckle*.33,cross/104,seed+5819,noise);
      const ravine=1-ease(.01,.38,Math.abs(noise[0]));
      mountainNoise((x+z*.58)/29,(z-x*.31)/27,seed+5821,noise);
      const chip=noise[0];
      // Use ridged noise to notch the crest. Sharp on the rock itself,
      // with a wide falloff down into the wooded, traversable lower slopes.
      const tooth=1-2*Math.abs(chip);
      const rugged=knuckle*43+fold*29+talus*16-ravine*28+chip*7;
      const ledge=ease(84,245,d)*(tooth*17-6+12*(1-2*Math.abs(talus)));
      const bank=toe*(12+talus*3+chip*2.2)+ease(32,183,d)*67;
      // The falling side has a wooded terrace, a ravine, then a much
      // larger broken wall behind it. Only rock faces reach the skyline.
      const terrace=ease(78,181,d)*(1-ease(182,286,d));
      const spur=ease(76,295,d);
      const low=-toe*8-ease(25,120,d)*27+terrace*(53+knuckle*33);
      const crest=ease(138,383,d+knuckle*42);
      const contour=cross>0 ? bank+spur*(82+warp*37) : low+crest*(136+warp*50);
      const relief=ease(12,78,d)*(2.8*talus+2.1*chip+fold*6)
        +ease(50,217,d)*rugged+crest*(rugged*.77+27);
      const saddle=ease(215,510,Math.abs(along))*ease(80,249,d);
      const offset=contour+relief+ledge+saddle*(55+warp*62+knuckle*49);
      return h+edge*(bed+offset-h);
    }
    return h;
  }
  return {habitat,relief};
}
