import {DoubleSide,MathUtils,Mesh,MeshBasicNodeMaterial,PlaneGeometry,Vector3} from 'three/webgpu';
import {float,positionView,smoothstep,uniform,uv,vec3} from 'three/tsl';

// Only reshape the strip on entry to a turn. The same road stations also
// drive the map, including the deck elevations where two roads cross.
const segments=40;
function fitTurn(mesh,{at,side}){
  const {points,index,s}=at,sign=side==='right'?1:-1;
  const start=Math.max(0,s-17),end=Math.min(s+59,points.at(-1).s);
  let i=Math.max(1,index);
  while(i>1&&points[i-1].s>start)i--;
  const path=[];
  for(let j=0;j<=segments;j++){
    const station=MathUtils.lerp(start,end,j/segments);
    while(i<points.length-1&&points[i].s<station)i++;
    const a=points[i-1],b=points[i];
    path.push(new Vector3().lerpVectors(a,b,(station-a.s)/(b.s-a.s)));
  }
  // Round the join from centreline to shoulder at signed slip roads.
  const pos=mesh.geometry.attributes.position;
  const across=new Vector3(),centre=new Vector3();
  mesh.position.set(at.x,at.y,at.z);
  for(let j=0;j<=segments;j++){
    const a=path[Math.max(0,j-3)],b=path[Math.min(segments,j+3)];
    across.set(a.z-b.z,0,b.x-a.x).normalize();
    const t=j/segments;
    centre.copy(path[j]).multiplyScalar(.6).addScaledVector(a,.2).addScaledVector(b,.2);
    centre.y=path[j].y+.23;
    centre.sub(mesh.position).addScaledVector(across,sign*1.55*(1-MathUtils.smoothstep(t,.28,.70)));
    const w=1.12-.25*t;
    pos.setXYZ(j*2,centre.x-w*across.x,centre.y,centre.z-w*across.z);
    pos.setXYZ(j*2+1,centre.x+w*across.x,centre.y,centre.z+w*across.z);
  }
  pos.needsUpdate=true;
}

export function createTurnGuide(scene){
  const level=uniform(0),flow=uniform(0);
  const across=uv().x.mul(2).sub(1),along=uv().y.oneMinus();
  const edge=across.mul(across).mul(-3.8).exp();
  const ends=smoothstep(0,.2,along).mul(smoothstep(.62,1,along).oneMinus());
  // Feather the near end before it runs alongside the car or under the bonnet.
  const ahead=smoothstep(11,23,positionView.z.negate());
  const offset=along.sub(flow),sweep=offset.mul(offset).mul(-24).exp();
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,fog:false});
  material.colorNode=vec3(.93,.89,.79);
  material.opacityNode=edge.mul(ends).mul(ahead).mul(float(.23).add(sweep.mul(.18))).mul(level);
  const mesh=new Mesh(new PlaneGeometry(1,1,1,segments),material);
  mesh.frustumCulled=false;
  mesh.name='Turn guide';
  scene.add(mesh);
  let active=null,fade=0;
  function update(dt,turn,hidden,daylight){
    if(hidden){active=null;fade=0;}
    else if(turn&&turn.at!==active){
      fitTurn(mesh,turn);
      active=turn.at;
      flow.value=0;
    }
    if(!active){mesh.visible=false;return;}
    fade=MathUtils.damp(fade,turn?1:0,10,dt);
    if(!turn&&fade<.01){active=null;mesh.visible=false;return;}
    mesh.visible=true;
    flow.value=Math.min(1.4,flow.value+dt*.68);
    level.value=fade*(.42+.58*daylight);
  }
  return {update};
}
