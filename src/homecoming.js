import { HOME_LINES, QUESTION_SECONDS } from './homecoming-script.js';

const SAVE='elsewhere.west-reach.1';
export const ENTRY_SECONDS=5.95;
export const delayFor=random=>1800+random()*900;

// A completed story is final. An interrupted ride stays eligible at the bay.
// No visit log. Review links never read or change a real drive's clock.
export function homecomingClock(storage,preview=false,random=Math.random){
  let left=preview?0:delayFor(random),spent=false,elapsed=0;
  if(!preview)try{
    const v=JSON.parse(storage?.getItem(SAVE)||'null');
    if(v&&Number.isFinite(v.left)&&v.left>=0&&v.left<=2700){
      left=v.left;spent=v.spent===true;
    }
  }catch{}
  function save(){
    if(preview)return;
    try{
      if(!spent&&JSON.parse(storage?.getItem(SAVE)||'null')?.spent===true)spent=true;
      storage?.setItem(SAVE,JSON.stringify({left,spent}));
    }catch{}
    elapsed=0;
  }
  return {
    sync(event){
      if(preview||event.key!==SAVE)return;
      try{if(JSON.parse(event.newValue)?.spent===true)spent=true;}catch{}
    },
    get eligible(){return !spent&&left<=0;},
    get spent(){return spent;},get remaining(){return left;},
    drive(dt,speed){
      if(spent||!left||Math.abs(speed)<2)return;
      left=Math.max(0,left-dt);elapsed+=dt;
      if(elapsed>=15||!left)save();
    },
    missed(){left=delayFor(random);save();},
    finish(){spent=true;save();},save
  };
}

// Time advances only while this scene is playable. Every transition has one
// owner so a missed frame, a pause or a failed voice decode can't stack lines.
export function homecomingStory(clock,emit=()=>{}){
  let phase='alone',age=0,elapsed=0,still=0,walk=0,said=-1,next=0;
  let crossed=false,unseen=0,moving=0,warning=0,warnings=0,detour=false;
  function change(state){phase=state;age=0;}
  function say(i){
    said=i;
    const line=HOME_LINES[i];
    emit({type:'line',...line});
    next=elapsed+line.seconds+line.pause;
  }
  function clear(missed){
    if(missed)clock.missed();else clock.finish();
    emit({type:missed?'missed':'gone'});
    change(missed?'alone':'gone');still=0;said=-1;
  }
  const entering=()=>phase==='approach'||phase==='entry';
  return {
    get boarding(){return entering();},
    get phase(){return phase;},
    get age(){return age;},
    get state(){return {phase,age,said,walk,crossed,moving,waiting:clock.remaining};},
    cancel(){
      // A recovery is not a departure. Never leave a paper or consume the
      // story if the driver resets during the conversation.
      if(phase==='riding'||entering()){
        emit({type:'cancel'});change('alone');still=walk=unseen=moving=warnings=0;
        crossed=detour=false;said=-1;
      }else if(phase==='waiting')clear(true);
    },
    interrupt(){unseen=0;},
    tick(dt,v){
      if(!v.enabled||phase==='gone')return;
      dt=Math.min(.1,Math.max(0,dt));elapsed+=dt;age+=dt;
      const pace=Math.abs(v.speed);
      if(phase==='alone'){
        if(v.grounded)clock.drive(dt,pace);
        if(clock.eligible&&v.approach&&v.ready)change('waiting');
        return;
      }
      if(phase==='waiting'){
        if(v.distance>265||v.passed){clear(true);return;}
        if(clock.spent)return; // Another tab completed the ride while we were waiting.
        still=v.beside&&v.grounded&&pace<.18?still+dt:0;
        if(still>=1.35){
          walk=v.walk;
          change('approach');emit({type:'approach'});
        }
      }else if(phase==='approach'){
        if(age>=walk&&said<0)say(0);
        if(age>=walk+QUESTION_SECONDS){change('entry');emit({type:'open'});}
      }else if(phase==='entry'){
        if(age-dt<3.62&&age>=3.62)emit({type:'weight'});
        if(age-dt<5.27&&age>=5.27)emit({type:'close'});
        if(age>=ENTRY_SECONDS){
          change('riding');clock.save();next=elapsed+.91;warning=0;
          emit({type:'seated'});
        }
      }else if(phase==='riding'){
        if(v.cover>.65)crossed=true;
        if(pace>1.85&&v.grounded)moving+=dt;
        if(elapsed>=next&&said<4&&(said===0||pace>1.85&&v.grounded)&&!v.speaking){
          say(said+1);
        }
        if(said===4&&elapsed>=next&&!v.speaking){
          // Arm the detour at a bend. Never require a player to hold a turn
          // and look away at exactly the same instant.
          if(moving>225&&v.bending)detour=true;
          const shadow=v.cover>.94&&(v.pool??0)<.13;
          const opportunity=shadow||(!v.cover&&(crossed||detour));
          if(v.hidden&&pace>1.85&&v.grounded&&opportunity)unseen+=dt;
          else unseen=0;
          if(unseen>.68){clear(false);return;}
        }else unseen=0;
        // Keep the full silence after “years” and leave the last thought room to land.
        if(said===4&&warnings<3&&pace>5&&elapsed>=warning&&!v.speaking&&elapsed>=next+1.7){
          emit({type:'chime'});warnings++;warning=elapsed+13.5;
        }
      }
    }
  };
}
