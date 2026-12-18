const credits=['Elsewhere','Mere County','Passengers & driver · Microsoft Rocketbox','Materials · Poly Haven','Engine · Three.js & Jolt Physics'];
const secondsPerCard=4.8;
export const CREDIT_SECONDS=credits.length*secondsPerCard;

// No autonomous drive, timed brake or relocation. The last fade has permission
// to start only after the player has already parked the car.
export function createEnding({app,sound,turnKey,rest}) {
  const layer=document.createElement('section');
  layer.className='afterimage';
  layer.hidden=true;
  layer.innerHTML=`<button type="button" aria-label="Turn ignition key">Turn the key <kbd>E</kbd></button>
    <div class="afterimage-credit" aria-live="polite"></div>`;
  app.append(layer);
  const button=layer.firstElementChild,credit=layer.lastElementChild;
  let dark=false,age=0,reveal=-1,roll=-1,line=-1,settled=0;
  const smooth=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
  button.addEventListener('click',()=>{if(dark)turnKey();});
  const show=alpha=>{layer.style.backgroundColor='rgba(3,5,6,'+alpha+')';};
  function hide(){
    layer.hidden=true;button.hidden=true;credit.textContent='';
    dark=false;age=0;reveal=roll=-1;line=-1;settled=0;show(0);
  }
  hide();
  return {
    get locked(){return dark;},
    get ready(){return dark&&age>2.9;},
    get state(){return {dark,age,reveal,roll};},
    restore(){
      if(!dark)return;
      dark=false;button.hidden=true;reveal=0;settled=0;
    },
    titles(offset=0){roll=offset;line=-1;layer.hidden=false;},
    update(frame,state){
      if(!frame.active)return;
      const dt=frame.dt;
      if(!dark&&state.phase==='disconnection'){
        const safe=frame.grounded&&!frame.hazard&&Math.abs(frame.speed)<.14&&!frame.driving;
        settled=safe?settled+dt:0;
        if(settled>1.5){
          layer.hidden=false;dark=true;age=0;rest();
        }
      }
      if(dark){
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
        show(.99*(1-smooth((reveal-.16)/3.8)));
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
