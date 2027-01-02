import {brakingDistance} from '../turnouts.js';
import {createPassenger} from '../passenger.js';
import {activeLift,actor} from './director.js';
import {slots} from './score.js';
import {MathUtils} from 'three';

const rigs={Arthur:'fisherman',Clara:'teacher',Elias:'reluctant'};
export const invitation=(s,t)=>slots.find(([cue,at])=>!s.lifts[cue]&&t>=at&&t<=at+90+.0000005);
export function createLifts(options){
  const {places,sound}=options;
  const stage=createPassenger({...options,mirrors:options.cockpit.mirrors});
  let tail=false,warming=false;
  function reset(){stage.reset();tail=warming=false;}
  function update(s,f,t,seconds,facts){
    if(!options.flags.passenger)return;
    const safe=facts.quiet&&facts.stopped&&!f.unsafe&&!f.transitioning&&!f.driving;
    // E1 can only materialise on the original click. The radio never
    // waits on a late network request or rewinds as the car pulls out.
    if(t>=3118&&t<3130&&safe&&!warming){
      warming=true;void stage.preload(rigs.Elias);
    }
    if(t>=3118&&t<3130)return;
    if(t>=3130&&t<3218){
      if(s.effects.family==null)
        s.effects.family=s.elapsed<3130&&safe&&stage.preparedId===rigs.Elias?'seat':'radio';
      if(!safe&&s.effects.family==='seat'&&!s.effects.off)s.effects.off=t;
      const off=s.effects.off??3215;
      const fade=MathUtils.smoothstep(t,3130,3132)*(1-MathUtils.smoothstep(t,off,off+1.86));
      if(s.effects.family==='seat'&&t<off+1.86){
        const offer={id:rigs.Elias,site:places.site('narrows'),resume:true};
        const label=s.line||'';
        stage.update({...f,offer,seconds,presence:fade,speaking:label.startsWith('E1-')&&f.actor==='Elias',
          look:t<3138||t>3198?'driver':'window',smile:t>3208?.23:0});
      }else if(warming||stage.status.phase!=='idle')reset();
      return;
    }
    const live=activeLift(s);
    if(live){
      const age=t-live.at;
      if(age>=115){reset();return;}
      const id=rigs[live.who];
      const label=s.line||'';
      const talk=f.actor===live.who;
      const n=Number(label.slice(-2));
      const aside=live.who==='Arthur'?n===3||n===11:n===4||n===13;
      const fond=live.who==='Arthur'?n===11||n===17:n===16||n===18;
      if(age>111&&!tail){sound.fx('record',.44);tail=true;}
      const loading={id,site:places.site(live.site)||places.site('narrows'),resume:true};
      stage.update({...f,offer:loading,seconds,liftAge:age,speaking:talk,
        smile:fond?.47:0,look:aside?'across':fond?'down':age<13||talk&&n%3===1?'driver':'window',
        presence:1-MathUtils.smoothstep(age,112.5,114.7)});
      return;
    }
    const slot=invitation(s,t);
    if(!slot||!s.first){
      if(warming||stage.status.phase!=='idle')reset();
      return;
    }
    const [cue]=slot;
    if(!s.offer&&!f.hazard&&f.speed>1&&f.grounded&&!f.transitioning){
      const {firstBay,strangerBay,site:nearest,upcomingBay}=f.places;
      // Role restrictions belonged to the previous cast. Every surveyed
      // shoulder still has to meet the safe distance and door tests.
      const candidate=nearest&&nearest.ahead>0&&nearest.distance>=brakingDistance(f.speed)+f.speed*.65;
      const site=candidate?nearest:firstBay||strangerBay;
      if(!site&&upcomingBay&&!warming){
        warming=true;
        void stage.preload(rigs[actor(s,cue)]);
      }
      if(site)s.offer={site:site.id,cue};
    }
    if(!s.offer||s.offer.missed||s.offer.cue!==cue)return;
    const site=places.site(s.offer.site);
    if(!site)return;
    const offer={id:rigs[actor(s,cue)],site,force:!!(options.qa&&s.offer.force)};
    const state=stage.update({...f,offer,seconds});
    if(state.phase==='entry')return cue;
    if(state.phase==='missed'||state.phase==='unavailable')s.offer.missed=true;
  }
  return {update,reset,interrupt:stage.interrupt,dispose:stage.dispose,
    get status(){return stage.status;},get shot(){return stage.status.phase==='entry'?stage.status:null;}};
}
