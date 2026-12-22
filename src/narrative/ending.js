const credits=['Elsewhere','Mere County','Passengers & driver · Microsoft Rocketbox','Materials · Poly Haven','Engine · Three.js & Jolt Physics'];
const secondsPerCard=4.8;
export const CREDIT_SECONDS=credits.length*secondsPerCard;

// Wait to suspend physics until a fully opaque frame has been presented.
export function createEnding({app,sound,turnKey,rest,flags,blackout}) {
  const story=flags?.v6;
  const hold=8,fade=4;
  let fading=0;
  const layer=document.createElement('section');
  layer.className='afterimage';
  layer.hidden=true;
  layer.innerHTML=`<button type="button" aria-label="Turn ignition key">Turn the key <kbd>E</kbd></button>
    <div class="afterimage-credit" aria-live="polite"></div>`;
  app.append(layer);
  const button=layer.firstElementChild,credit=layer.lastElementChild;
  let dark=false,age=0,reveal=-1,roll=-1,line=-1,settled=0;
  const smooth=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
  const ready=()=>dark&&(story?age>=hold:age>2.9);
  // The second start begins with the eye down by the instruments.
  // Set the mark under black, then look up with the starter. Never
  // move the physical seat, simulate a key press or wait for throttle.
  const focus=()=>!story ? 0 : dark ? 1 : reveal<0 ? 0 : 1-smooth((reveal-.24)/1.54);
  button.addEventListener('click',()=>{if(ready())turnKey();});
  const show=alpha=>{layer.style.backgroundColor=(story?'rgba(0,0,0,':'rgba(3,5,6,')+alpha+')';};
  function hide(){
    layer.hidden=true;button.hidden=true;credit.textContent='';
    dark=false;age=0;reveal=roll=-1;line=-1;settled=0;fading=0;show(0);
    if(story)sound.fade(1,1,1);
  }
  hide();
  return {
    get locked(){return dark;},
    get ready(){return ready();},
    get focus(){return focus();},
    // The hand finds the barrel under black. Follow the physical starter
    // clock through its spring return before reaching back for the rim.
    grip(engineTime){
      if(!story||!dark&&reveal<0)return 0;
      if(dark)return 1;
      return 1-smooth((engineTime-1.08)/.42);
    },
    get state(){return {dark,age,reveal,roll,fading};},
    restore(){
      if(!dark)return;
      dark=false;button.hidden=true;reveal=0;settled=0;
    },
    titles(offset=0){roll=offset;line=-1;layer.hidden=false;},
    update(frame,state){
      if(!frame.active)return;
      const dt=frame.dt;
      if(story&&!dark&&state.phase==='disconnection'){
        layer.hidden=false;
        if(fading<fade&&!state.blackout){
          fading=Math.min(fade,fading+dt);
          show(smooth((fading-1)/3));
          sound.fade(1-smooth(fading/2.15),1-smooth((fading-1.9)/2),1-smooth((fading-3.6)/.4));
          return;
        }
        dark=true;age=0;show(1);
        // Also restore this exact, silent state if reloaded during the hold.
        sound.stop();sound.fade(0,0,0);rest(blackout());
        void sound.prepareKey?.();
        return;
      }
      if(!story&&!dark&&state.phase==='disconnection'){
        const safe=frame.grounded&&!frame.hazard&&Math.abs(frame.speed)<.14&&!frame.driving;
        settled=safe?settled+dt:0;
        if(settled>1.5){
          layer.hidden=false;dark=true;age=0;rest();
        }
      }
      if(story&&dark){
        const was=age;
        age+=dt;
        if(age<hold)return;
        if(was<hold){sound.fade(0,0,1);sound.foley('key');sound.releaseBoarding?.();}
        show(1-.64*smooth((age-hold)/1.5));
        if(age>=hold+1.5)button.hidden=false;
      }else if(dark){
        const was=age;
        age+=dt;
        const opacity=smooth(age/2.65);
        show(opacity*(.994+.004*Math.cos(age*1.4)));
        if(was<2.55&&age>=2.55)sound.foley('breath');
        if(age>5.7&&button.hidden)button.hidden=false;
      }
      if(reveal>=0){
        reveal+=dt;
        // Leave enough time for the real relay, dash and starter to catch.
        if(story)sound.fade(smooth(reveal/3.2),1,1);
        show((story ? .36 : .99)*(1-smooth((reveal-.16)/3.8)));
        if(reveal>4)hide();
      }
      if(roll>=0){
        // The director owns the presentation clock, including pause and reload.
        roll=state.finale?.stage==='credits'?state.finale.age:roll+dt;
        const i=Math.floor(roll/secondsPerCard);
        if(i>=credits.length){hide();return;}
        if(i!==line){
          line=i;credit.textContent=credits[i];credit.classList.toggle('first',i===0);
        }
        const t=roll-i*secondsPerCard;
        credit.style.opacity=String(.86*smooth(t/1.2)*smooth((secondsPerCard-t)/1.3));
      }
    },
    reset:hide,dispose(){layer.remove();}
  };
}
