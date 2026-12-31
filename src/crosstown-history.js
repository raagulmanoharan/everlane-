import {Vector3} from 'three';
import {STREETS} from './crosstown.js';

// These are established parcels on the published survey. The same set of
// shopfronts must not turn up again in the next settlement.
const premises=new Map([
 ['mere-city:lot:10247','POST OFFICE'],
 ['mere-city:lot:10248','ALDER STORES'],
 ['mere-city:lot:10250','COMMUNITY ROOMS'],
 ['mere-city:lot:10251','ALDER PRIMARY SCHOOL'],
 ['mere-city:lot:10256','flats'],
 ['mere-city:lot:10257','flats'],
 ['mere-city:lot:10258','flats'],
 ['mere-city:lot:10259','flats'],
 ['mere-city:lot:10271','PUMP STREET GARAGE'],
]);
const streetNames=['POST OFFICE','ALDER STORES','COMMUNITY ROOMS','ALDER PRIMARY SCHOOL','PUMP STREET GARAGE','TELEPHONE','MERE MOTOR SPIRIT'];
const firstRow=(STREETS.length+1)*128;
export const labelHeight=firstRow+72*streetNames.length;
const paint=[0x793227,0x425541,0x364541,0x345253,0x5e3d2e,0x7e3b2d,0x743d27];
const iron=0x373633,brass=0xad9268,zinc=0x918a78,rust=0x66402b,oxide=0x793328,cream=0xbfb398,glass=0x283434;
export const hasMasonryFront=label=>['COMMUNITY ROOMS','ALDER PRIMARY SCHOOL','flats'].includes(label);
export function civicName(lot){return premises.get(lot.id);}

export function drawHistoricNames(ctx){
 for(const [index,text] of streetNames.entries()){
  ctx.save();ctx.translate(0,firstRow+index*72);
  ctx.fillStyle='#'+paint[index].toString(16);ctx.fillRect(0,0,512,72);
  ctx.fillStyle=ctx.strokeStyle='#dbcdb1';ctx.lineWidth=1.6;ctx.strokeRect(7,7,498,58);
  ctx.textAlign='center';ctx.font=index===1?'bold italic 46px Georgia':'bold 42px Georgia';
  ctx.fillText(text,256,51,460);
  ctx.fillStyle='rgba(43,28,21,.28)';
  for(let i=0;i<32;i++)ctx.fillRect(8+(i*137+index*73)%493,6,1+i%4,4+(i*19)%22);
  ctx.restore();
 }
}
function plaque(sign,title,x,y,z,w,h){
 const v=1-(firstRow+streetNames.indexOf(title)*72+70)/labelHeight;
 sign.face(x,y,z,w,h,0xffffff,.005,v,.99,68/labelHeight);
}

// Extend the two corner businesses onto the narrow ends facing the
// approach. Reuse the frontage lettering and shutter scan at metre scale.
export function dressEntrance(batch,world,lot,name,end){
 const store=name==='ALDER STORES';
 const trim=batch('steel'),panels=batch('shop'),sign=batch('sign'),slabs=batch('concrete');
 const parts=[trim,panels,sign,slabs];
 for(const piece of parts)piece.frame(end);
 const width=lot.depth*.6,half=width*.5;
 // The masonry has an actual opening three bays wide. The delivery door
 // and the pair of postal windows sit back from the pilasters.
 trim.box(0,1.94,.54,width,4.15,.14,iron);
 const bays=store?1:2;
 for(let i=0;i<bays;i++){
  const span=width/bays,x=span*(i-(bays-1)/2);
  if(store){
   // Sliding steel shutters either side of a removable centre post.
   for(const d of [-1,1]){
    panels.face(d*width*.24,.1,.32,width*.48,3.25,0xadcfca,.006,.008,.354,.25,.48);
    trim.box(d*.21,1.12,.238,.28,.09,.15,brass);
   }
   trim.box(0,1.71,.29,.135,3.43,.16,iron);
   for(let k=0;k<12;k++)trim.face(0,.26+k*.25,.297,width-.28,.024,0x363d3c);
  }else{
   panels.face(x,.12,.25,span-.15,3.05,0xf6edd7,.005,.674,.49,.255,.5);
   trim.box(x,.14,.01,span,.21,.66,zinc);
   trim.box(x,3.13,.01,span,.22,.65,cream);
  }
 }
 for(const d of [-1,1]){
  trim.box(d*(half-.09),1.96,.08,.34,4.04,.82,store?zinc:cream);
  trim.box(d*(half-.1),.33,-.06,.42,.69,.79,iron);
 }
 trim.box(0,3.69,.06,width+.36,.8,.94,store?iron:oxide);
 trim.box(0,4.03,-.4,width+.48,.09,.26,zinc);
 plaque(sign,name,0,3.35,-.42,store?5.9:5.7,.72);
 if(!store){
  // Shallow folded canopy, projecting clear of the loading path.
  trim.quad([half,2.71,-1.23],[-half,2.71,-1.23],[-half,3.34,-.29],[half,3.34,-.29],oxide);
  trim.box(0,2.63,-1.23,width,.18,.08,oxide);
  for(let i=-2;i<=2;i++)trim.box(i*width/4,2.65,-.51,.062,.081,1.42,iron);
  trim.box(0,1.55,.04,.17,3.12,.76,cream);
  trim.box(2.7,1.24,-.017,1.16,.94,.58,oxide);
  trim.box(2.7,1.38,-.327,.82,.083,.062,iron);
 }else{
  trim.box(0,3.28,-.32,width+.3,.12,.78,zinc);
  for(const d of [-1,1]){
   trim.box(d*3.93,3.08,-.18,.47,.21,.46,iron);
   trim.face(d*3.93,3.02,-.416,.35,.104,cream);
  }
 }
 // Paving follows the sampled verge. Stop at the existing footway, leaving
 // the planted strip and the traffic surface on the far side untouched.
 const sample=(u,v)=>{
  const grade=world.groundHeightAt(end.x+u*slabs.r+v*slabs.s,end.z-u*slabs.s+v*slabs.r)-end.y;
  // Drain down from the raised threshold to the forecourt, tying into
  // the existing walk on the street side.
  const fall=Math.min(1,Math.max(0,-v/4.5));
  return [u,.015+(grade+.112-.015)*fall,v];
 };
 const {lo,hi,back,front}=end;
 for(let u=lo;u<hi-.02;u+=2.4)for(let z=back;z<front-.02;z+=2.2){
  const a=Math.min(u+2.38,hi),b=Math.min(z+2.18,front);
  slabs.quad(sample(u,z),sample(u,b),sample(a,b),sample(a,z),0xffffff,z/3,u/3,(b-z)/3,(a-u)/3);
 }
 // Fold the outside lip back to the field instead of exposing a
 // paper-thin edge where the grade drops away from the doors.
 for(const u of [lo,hi]){
  for(let z=back;z<front-.02;z+=2.2){
   const a=sample(u,z),b=sample(u,Math.min(z+2.2,front));
   const foot=q=>[q[0],q[1]-.45,q[2]];
   if(u===lo)trim.quad(foot(a),foot(b),b,a,zinc,0,0,1,1,.32);
   else trim.quad(foot(b),foot(a),a,b,zinc,0,0,1,1,.32);
  }
 }
 for(const piece of parts)piece.frame(lot);
}

// Retain the original footprint, recesses and upper residential floors.
// At the school and flats, the shop displays give way to closed sash windows.
export function civicFront(batch,name,w,front){
 if(!name)return;
 const b=batch('steel'),pane=batch('glass');
 if(hasMasonryFront(name)){
  const flats=name==='flats',school=name==='ALDER PRIMARY SCHOOL';
  for(let i=-2;i<=2;i++){
   const x=w/5*i;
   b.box(x,1.97,front+.02,w/5-.12,4,.18,school?0x7d7060:0x5f5a50);
   if(i){
    for(const dx of [-1.45,0,1.45]){
     b.box(x+dx,1.94,front-.106,1.45,2.15,.135,iron);
     pane.face(x+dx,.94,front-.182,1.34,2,glass);
     b.box(x+dx,2.25,front-.215,1.34,.08,.09,zinc);
     b.box(x+dx,1.95,front-.215,.053,2.08,.09,zinc);
    }
    b.box(x,.84,front-.16,4.73,.14,.36,cream);
   }else{
    for(const side of [-1,1]){
     b.box(side*.65,1.37,front-.14,1.29,2.64,.15,school?0x444e45:0x4f3b32);
     pane.face(side*.65,1.29,front-.222,1.05,1.16,glass);
     b.box(side*.18,1.06,front-.245,.065,.36,.087,brass);
    }
    b.box(0,2.81,front-.69,5.25,.22,1.62,iron);
    if(flats)for(let r=0;r<3;r++)for(let c=0;c<3;c++)
     b.box(1.94+c*.34,1.24+r*.2,front-.21,.31,.17,.14,rust);
   }
  }
 }
 if(name==='flats')return;
 const width=name.length>14?12.15:8.8;
 b.box(0,3.58,front-.4,width+.18,.85,.2,iron);
 plaque(batch('sign'),name,0,3.21,front-.51,width,.74);
 if(name==='POST OFFICE'){
  b.box(3.76,1.17,front-.31,1.12,.78,.32,oxide);
  b.box(3.76,1.36,front-.49,.64,.072,.1,iron);
 }
}

// Six-sided tubes are folded directly into the tile's existing steel draw.
function tube(b,a,c,r,color){
 const from=new Vector3(...a),to=new Vector3(...c),axis=to.clone().sub(from).normalize();
 const u=new Vector3(0,1,0);
 if(Math.abs(axis.y)>.9)u.set(1,0,0);
 u.cross(axis).normalize().multiplyScalar(r);
 const v=axis.clone().cross(u);
 let last=from.clone().add(u),end=to.clone().add(u);
 for(let i=1;i<=6;i++){
  const t=i*Math.PI/3,off=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
  const p=from.clone().add(off),q=to.clone().add(off);
  b.quad(last.toArray(),p.toArray(),q.toArray(),end.toArray(),color);
  last=p;end=q;
 }
}

function playground(form,b){
 if(form==='swings'){
  tube(b,[-2.52,3.08,0],[2.52,3.08,0],.088,oxide);
  for(const end of [-2.28,2.28]){
   for(const s of [-1,1])tube(b,[end,-.31,s*1.18],[end,3.08,0],.071,rust);
   tube(b,[end,1.34,-.60],[end,1.34,.60],.05,oxide);
  }
  for(const x of [-1.1,1.1]){
   const z=x<0?.056:-.045;
   for(const dx of [-.36,.36]){
    b.box(x+dx,3.07,0,.11,.24,.24,zinc);
    tube(b,[x+dx,3,0],[x+dx,.53,z],.017,iron);
   }
   b.box(x,.51,z,.83,.095,.31,0x352d23);
  }
 }else{
  for(const x of [-.49,.49]){
   tube(b,[x,-.33,2.31],[x,2.33,1.24],.056,oxide);
   tube(b,[x,-.32,.97],[x,2.33,1.01],.052,rust);
   tube(b,[x,2.33,1.24],[x,2.33,1.01],.055,rust);
   tube(b,[x,1.87,1],[x,.48,-1.85],.08,oxide);
   tube(b,[x,-.31,-2.03],[x,.41,-2.03],.052,rust);
  }
  for(let i=0;i<7;i++)tube(b,[-.49,.23+i*.24,2.07-i*.097],[.49,.23+i*.24,2.07-i*.097],.036,zinc);
  b.quad([-.49,.34,-1.85],[-.49,1.73,1.0],[.49,1.73,1.0],[.49,.34,-1.85],zinc);
  b.box(0,.30,-2.16,1,.08,.65,zinc);
  b.box(0,1.67,1.31,1,.12,.68,iron);
 }
}

function serviceStation(batch,b){
 b.box(0,-.15,0,5.3,.72,1.74,0x746958);
 b.box(0,4.19,0,8.1,.45,5,iron);
 b.box(0,3.98,0,8.12,.095,5.03,zinc);
 plaque(batch('sign'),'MERE MOTOR SPIRIT',0,4.01,-2.52,6.12,.37);
 for(const x of [-1.94,1.94]){
  b.box(x,2,0,.29,4,.31,rust);
  b.box(x,.83,-.46,.82,1.31,.63,oxide);
  b.box(x,1.64,-.46,.88,.69,.66,cream);
  b.box(x,1.69,-.81,.58,.24,.047,iron);
  for(let i=-2;i<=2;i++)b.box(x+i*.1,1.69,-.84,.071,.11,.022,0x958b75);
  tube(b,[x+.43,1.76,-.42],[x+.70,.4,-.57],.035,iron);
  tube(b,[x+.70,.4,-.57],[x+.48,.85,-.42],.035,iron);
  b.box(x+.43,.92,-.46,.11,.39,.1,zinc);
 }
}

// A sloped rear hatch and long roof distinguish the staff estates from
// the playable saloon. The four tyre heights sample their actual verge.
function estate(batch,b,ground,paint){
 const pane=batch('glass');
 b.box(0,.53,0,4.36,.49,1.77,paint);
 b.box(0,.68,0,4.47,.14,1.81,paint);
 b.box(.025,.799,0,4.28,.135,1.76,paint);
 b.box(.26,1.416,0,2.36,.081,1.59,paint);
 for(const s of [-1,1]){
  const a=[-1.53,.82,s*.86],c=[-.91,1.41,s*.78],d=[1.42,1.41,s*.78],e=[1.77,.82,s*.86];
  pane.quad(...(s>0?[a,e,d,c]:[a,c,d,e]),glass);
  tube(b,a,c,.052,paint);tube(b,d,e,.078,paint);
  for(const x of [-.04,.95])tube(b,[x,.82,s*.856],[x,1.41,s*.785],.043,iron);
  b.box(0,.83,s*.882,4.31,.033,.043,zinc);
  b.box(s*2.23,.46,0,.12,.15,1.85,iron);
  b.box(s*2.19,.66,0,.14,.24,1.64,iron);
  b.box(s*2.24,.64,0,.096,.13,.43,cream);
  b.box(0,.31,s*.89,2.2,.085,.035,rust);
  for(const x of [-.22,.76])b.box(x,.73,s*.898,.17,.043,.05,iron);
  for(const side of [-1,1]){
   b.box(s*2.245,.68,side*.64,.069,.148,.32,s<0?0xa7a084:0x732b1d);
   const x=side*1.46,z=s*.84,y=ground(x,z)+.272;
   const tire=(angle,r,z)=>[x+r*Math.cos(angle),y+r*Math.sin(angle),z];
   for(let j=0;j<12;j++){
    const a=j*Math.PI/6,c=(j+1)*Math.PI/6;
    const ring=(r,t,u,v)=>{
     const band=[tire(a,r,s*u),tire(c,r,s*u),tire(c,t,s*v),tire(a,t,s*v)];
     if((s<0)!==(r===t))band.reverse();
     b.quad(...band,t<.14?zinc:0x212223);
    };
    ring(.32,.32,.94,.72);ring(.32,.18,.94,.952);ring(.18,.01,.952,.956);
   }
  }
 }
 pane.quad([-1.53,.82,-.86],[-1.53,.82,.86],[-.91,1.41,.78],[-.91,1.41,-.78],glass);
 pane.quad([1.77,.82,.86],[1.77,.82,-.86],[1.42,1.41,-.78],[1.42,1.41,.78],glass);
}

export function neighbourhood(batch,world,p){
 const ground=(x,z)=>world.groundHeightAt(p.x+x*Math.cos(p.angle)+z*Math.sin(p.angle),p.z-x*Math.sin(p.angle)+z*Math.cos(p.angle))-p.y;
 const b=batch('steel');
 switch(p.form){
  case 'swings':case 'slide':playground(p.form,b);break;
  case 'pumps':serviceStation(batch,b);break;
  case 'estate':estate(batch,b,ground,p.x<-8000?0x5c685f:0x88664a);break;
  case 'mailbox':
   b.box(0,.7,0,.51,1.46,.51,oxide);
   b.box(0,1.37,0,.6,.14,.6,iron);
   b.box(0,1.08,-.264,.3,.05,.02,iron);
   b.box(0,.78,-.262,.24,.28,.016,cream);break;
  case 'callbox':
   b.box(0,1.09,0,.91,2.29,.91,glass);
   b.box(0,2.33,0,1.07,.26,1.07,oxide);
   b.box(0,2.51,0,.95,.13,.95,rust);
   plaque(batch('sign'),'TELEPHONE',0,2.233,-.54,.98,.192);
   for(const dx of [-.45,.45])for(const dz of [-.45,.45])b.box(dx,1.05,dz,.091,2.4,.091,oxide);
   for(let i=0;i<=6;i++)for(const s of [-1,1]){
    b.box(0,.33+i*.301,s*.46,.93,.052,.075,rust);
    b.box(s*.46,.33+i*.301,0,.075,.052,.93,rust);
   }
   for(const x of [-.15,.15])b.box(x,1.19,-.46,.034,1.94,.061,oxide);
   break;
 }
}
