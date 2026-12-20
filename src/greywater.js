// The three contiguous Greywater cliff road links beyond the feeder.
// Use the baked road chart for both directions, including the approach
// from the photographer. The county stays the sole source of pavement.
import Alea from 'alea';
const links=['greywater-coast/part-88-2','greywater-coast/part-89-1','greywater-coast/part-89-2'];
export const GREYWATER_START=Object.freeze({road:links[0],index:1});
const charts=new WeakMap();
export function greywaterChart(roads){
  let cached=charts.get(roads);
  if(cached)return cached;
  let length=0;
  const offsets=new Map();
  for(const id of links){
    const road=roads.get(id);
    if(!road){offsets.clear();length=0;break;}
    offsets.set(id,length);
    length+=road.length;
  }
  cached={offsets,length};
  charts.set(roads,cached);
  return cached;
}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const reach=(s,start,crest,end,fall)=>smooth(start,crest,s)*(1-smooth(end,fall,s));
// Three different headlands. Leave the bay, passenger sightline, and
// approach to both junctions open. This is the grade beyond the protected
// pavement support mesh, never displacement of the road or its shoulder.
function headland(s){
  return reach(s,8,43,146,218)*.81+reach(s,287,388,522,612)+reach(s,656,745,824,898)*.79;
}
export function greywaterGrade(h,q,start){
  const d=-q.lateral;
  if(d<=10.5||d>=74)return h;
  const s=start+q.s,shore=headland(s);
  if(!shore)return h;
  const ribs=Math.sin(.089*s+.057*d)+.39*Math.sin(.24*s-.17*d)+.18*Math.sin(.49*s+.31*d);
  const toe=d+1.18*ribs;
  const cliff=3.2*smooth(10,15,toe)+6.8*smooth(14,21,toe)+6*smooth(22,39,toe);
  const height=q.y+cliff*(.87+.18*Math.sin(.037*s))+ribs*1.63;
  return h+Math.max(0,height-h)*shore*smooth(10.5,14,d)*(1-smooth(37,74,d));
}
const greywaterTileKey=(x,z)=>x*4096+z;
// Conservative tile bounds for the three links and their planting apron.
export function greywaterBed(county,cx,cz){
  if(cz>=-689&&cz<=-671&&cx>=-479&&cx<=-467)return county?.greywater?.get(greywaterTileKey(cx,cz));
}
const tile=x=>Math.floor((x+32)/64);
// Static rock positions, grouped on the existing 64 m streaming grid.
// No growth around or behind the turnout on the sea side. All positions
// are in county metres, so an LOD change never reseeds a patch.
export function indexGreywater(roads,p){
  const {offsets}=greywaterChart(roads);
  const tiles=new Map(),coppice=[];
  function put(x,z,field,value){
    const key=greywaterTileKey(x,z);
    if(!tiles.has(key))tiles.set(key,{trees:[],rocks:[]});
    tiles.get(key)[field].push(value);
  }
  for(const [id,start] of offsets){
    const road=roads.get(id);
    for(let i=0;i<road.count-1;i++){
      const a=(road.start+i)*8,s=start+p[a+3],high=headland(s);
      if(s<12||s>939||p[a+6]&4)continue;
      const random=Alea('Greywater',id,i);
      const point=(d,l)=>[p[a]-p[a+5]*d+p[a+4]*l,p[a+2]+p[a+4]*d+p[a+5]*l];
      const stand=high+.2*Math.sin(.052*s);
      for(let row=0;row<5;row++){
        if(random()>(row===0?.29:.94)*stand)continue;
        // Keep the verge and the random stream that places the rocks intact.
        // Inland, stagger the reserve in groups across the windward ridge.
        const depth=random(),along=random(),size=random(),rotation=random()*6.283,species=random();
        const offset=Math.sin(s*.067+row)*2.8;
        const [wx,wz]=point(row?21+row*5.4+depth*9+offset:10.9+depth,(along-.5)*(row?14:8));
        const tree={wx,wz,height:6.5+size*6,rotation,pine:species<.78,
          vergeTree:!row,coverOnly:row>0,id:'greywater:'+id+':'+i+':'+row};
        if(row){
          // Exposed groups have shorter, broader pines. In sheltered folds
          // mix in deciduous crowns and taller veterans from the same atlas.
          const lee=smooth(-.85,.78,Math.sin(.043*s+row*.6)+.44*Math.cos(.137*s));
          const pine=.88-.38*lee;
          const kind=species<pine?'Pine':species<pine+(1-pine)*.45?'Ash':species<.91?'Oak':'Aspen';
          tree.pine=kind==='Pine';
          tree.height=6.6+lee*5.4+size*(10.8+2.2*lee);
          const age=tree.height<11?'Small':tree.height<17?'Medium':'Large';
          tree.preset=kind+' '+age;
          tree.canopySpread=.96+.32*along+.19*(1-lee);
        }
        put(tile(wx),tile(wz),'trees',tree);
      }
      // Small wind-pruned colonies on sheltered benches between the
      // roadside trunks and high canopy. Use the resident four-view atlas
      // and a separate seed, keeping every established veteran and stone.
      if(high>.27&&Math.sin(s*.082)+.52*Math.sin(.22*s)>.08){
        const lee=Alea('Greywater coppice',id,i);
        const depth=16.5+lee()*7;
        for(let j=0;j<4;j++){
          const [wx,wz]=point(depth+(lee()-.5)*6,(lee()-.5)*15);
          const pine=lee()<.38;
          coppice.push({wx,wz,height:3.6+lee()*5.8,rotation:lee()*6.283,pine,
            coverOnly:true,coppice:true,preset:pine?'Pine Small':lee()<.55?'Oak Small':'Ash Small',
            canopySpread:1.18+lee()*.48,id:'greywater:'+id+':'+i+':coppice:'+j});
        }
      }
      const left=high<.35;
      if(left&&(s<330||s>860||random()>.38)||!left&&random()>high+.08)continue;
      const along=(random()-.5)*6,depth=left?-10.5-random()*3:12.4+random()*4.6;
      const main=left?.7+random()*1.36:2.25+2.95*random();
      const bearing=Math.atan2(p[a+4],p[a+5])+.3*random();
      for(let j=0;j<5;j++){
        const radius=j===0?main:main*(.09+.49*random());
        const [x,z]=point(depth+(j===0?0:(left?1:-1)*random()*main),along+(j===0?0:(random()-.5)*main*3.4));
        if(Math.abs(depth)<radius*1.4+6.4)continue;
        put(tile(x),tile(z),'rocks',{x,z,radius,rotation:bearing+random()*.78+j*1.43});
      }
    }
  }
  for(const tree of coppice)tiles.get(greywaterTileKey(tile(tree.wx),tile(tree.wz)))?.trees.push(tree);
  return tiles;
}

export function* greywaterBanks(world,bed,rocks,rocksOnly=false){
  for(const r of bed.rocks){
    yield;
    const {x,z,radius}=r;
    if(world.roadClearance(x,z,radius*2)<2+radius*1.42||world.waterAt(x,z)||
        world.buildingInfluence(x,z)||world.authoredExcludes(x,z,radius+1))continue;
    const y=world.groundHeightAt(x,z);
    rocks.push({...r,y:y-radius*.15,outcrop:true});
  }
  if(rocksOnly)return null;
  return yield* greywaterFerns(world,rocks);
}

// Ferns have no collision. Resolve them only when a visual tile is requested.
export function* greywaterFerns(world,rocks){
  const ferns=[];
  for(const {x,z,radius,rotation,outcrop} of rocks){
    if(!outcrop||radius<1.3)continue;
    for(let j=0;j<4;j++){
      yield;
      const angle=rotation+j*1.67,u=x+(radius+.38)*Math.cos(angle),v=z+(radius+.38)*Math.sin(angle);
      if(world.groundNormalAt(u,v).y<.76||world.roadClearance(u,v)<2.5||world.waterAt(u,v))continue;
      ferns.push({x:u,y:world.groundHeightAt(u,v)-.038,z:v,radius:.56+.44*Math.abs(Math.sin(angle*4)),rotation:angle});
    }
  }
  return ferns;
}

// Adapted from Leonxlnx/Strada src/soil.js paint() under MIT. The published
// terrain grid already contains the triangle heights. Accumulate occlusion
// at its vertices, avoiding a per-tile texture, extra sampler and shadow pass.
export function shadeGreywaterSoil(geometry,list,ox,oz){
  const {position:p,color}=geometry.attributes;
  if(p.count!==17*17)return;
  const shade=new Float32Array(p.count);
  const stride=17;
  for(const {x,y,z,radius,rotation} of list){
    if(radius<1.2)continue;
    const reach=1.65*radius+.91,rx=1/(radius*radius),c=Math.cos(rotation),s=Math.sin(rotation);
    const cx=x-ox+32,cz=z-oz+32;
    // Preserve shared boundary vertices baked by the neighbouring chunk.
    for(let row=Math.max(1,Math.ceil((cz-reach)/4));row<=Math.min(15,Math.floor((cz+reach)/4));row++){
      for(let col=Math.max(1,Math.ceil((cx-reach)/4));col<=Math.min(15,Math.floor((cx+reach)/4));col++){
        const i=row*stride+col,dx=col*4-cx,dz=row*4-cz,dy=p.getY(i)-y;
        const X=dx*c-dz*s,Z=dx*s+dz*c;
        const r=(X*X+.87*dy*dy+.94*Z*Z)*rx;
        shade[i]=Math.max(shade[i],1-smooth(.522,2.08,r));
      }
    }
  }
  for(let i=0;i<shade.length;i++)if(shade[i]){
    const occlusion=1-.44*shade[i];
    color.setXYZ(i,color.getX(i)*occlusion,color.getY(i)*occlusion,color.getZ(i)*occlusion);
  }
}
