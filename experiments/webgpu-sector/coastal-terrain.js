// Candidate-only visual relief. Source atlas, roads and frozen addresses are immutable.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const hash=(x,z)=>{let h=Math.imul(x^0x57ab91,374761393)^Math.imul(z^0x2ae431,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295*2-1;};
export function noise2(x,z){const i=Math.floor(x),j=Math.floor(z),a=smooth(0,1,x-i),b=smooth(0,1,z-j);return(hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;}
export function sampleHeight(grid,x,z){const u=clamp((x+grid.radius)/grid.step,0,grid.n-1.001),v=clamp((z+grid.radius)/grid.step,0,grid.n-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,g=grid.ground,n=grid.n;return a+b<=1?g[j*n+i]+(g[j*n+i+1]-g[j*n+i])*a+(g[(j+1)*n+i]-g[j*n+i])*b:g[(j+1)*n+i+1]+(g[(j+1)*n+i]-g[(j+1)*n+i+1])*(1-a)+(g[j*n+i+1]-g[(j+1)*n+i+1])*(1-b);}
function inside(poly,x,z){let b=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],q=poly[j];if((a[2]>z)!==(q[2]>z)&&x<(q[0]-a[0])*(z-a[2])/(q[2]-a[2])+a[0])b=!b;}return b;}
export function deriveCoastalTerrain(data){
 const bins=new Map(),cell=32,margin=20;
 for(const poly of data.roads){const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[2]);for(let x=Math.floor((Math.min(...xs)-margin)/cell);x<=Math.floor((Math.max(...xs)+margin)/cell);x++)for(let z=Math.floor((Math.min(...zs)-margin)/cell);z<=Math.floor((Math.max(...zs)+margin)/cell);z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(poly);}}
 function roadClearance(x,z){let best=100;for(const poly of bins.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){if(inside(poly,x,z))return 0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1));best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t));}}return best;}
 function protectedSite(x,z){return(Math.abs(x)<66&&z>-61&&z<-21)||(x>-17&&x<45&&z>47&&z<107)||(Math.abs(x)<12&&z>-40&&z<85);}
 function offset(x,z,y){
  if(protectedSite(x,z)||y<data.site.waterLayout.level+.3)return 0;
  const clearance=smooth(8,20,roadClearance(x,z));if(!clearance)return 0;
  const shore=smooth(data.site.waterLayout.level+.3,data.site.waterLayout.level+2,y);
  const hill=smooth(18,75,y),r=(1-Math.abs(noise2(x*.008,z*.008))),r2=(1-Math.abs(noise2(x*.021+51,z*.021-23)));
  const ridges=((r*r*.85+r2*r2*.15)-.50)*30+noise2(x*.065,z*.065)*2.4;
  const soil=noise2(x*.095,z*.095)*.40+noise2(x*.23,z*.23)*.15;
  return clearance*shore*(soil*(1-hill)+ridges*hill);
 }
 function grid(source){return{radius:source.radius,step:source.step,n:source.n,ground:source.ground.map((y,i)=>{const x=-source.radius+(i%source.n)*source.step,z=-source.radius+Math.floor(i/source.n)*source.step;return y+offset(x,z,y);})};}
 // The original broad landform is retained; only its visual sampling is refined.
 const farSource={radius:data.far.radius,step:16,n:data.far.radius*2/16+1};farSource.ground=[];
 for(let j=0;j<farSource.n;j++)for(let i=0;i<farSource.n;i++)farSource.ground.push(sampleHeight(data.far,-farSource.radius+i*16,-farSource.radius+j*16));
 return{near:grid(data),far:grid(farSource),roadClearance,protectedSite,offset};
}
