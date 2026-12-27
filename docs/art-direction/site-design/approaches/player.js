const notes={
  'high-pass':'Watch the left wall end in the fog. The gravel track climbs behind the trees before the stone weather station comes into view.',
  crescent:'A lane lifts away from the road on the left. The copper roof sits above the bend, beyond the first stand of trees.',
  greyhaven_field:'The upper road on the right leads to the outdoor cinema. A lower row still faces the screen.',
  sound:'Two roads part at the crest. Take the gravel side to the left of the timber daymark and the water comes back into view.',
  'west-reach':'The twin fans give the service bay away. Pull right along the wall. The tunnel plant stays closed.',
  dunwich:'Look for the pale face of the market clock under the eaves. This street is the destination.',
  crosstown:'The hose tower and appliance doors face the street. Fire engines once needed a straight run out.',
  keeper_pier:'A distant lighthouse appears across the water before the break in the guardrail. The quay is still over a kilometre away.',
  north_observatory:'The turning is the start of a three-kilometre ascent. The dome is hidden on this part of the climb.',
  last_mile_overlook:'Follow the right branch above the water. The stopping place is set back between the columns on the terrace.',
  reservoir_steps:'Take the road on the right towards the waterworks. The first pump apron comes before the gauge house.',
  orchard_screen:'The field road slips left. It reaches the back of the screen before it leads you around to the audience rows.',
  departure_court:'The right lane leaves the last row of buildings and follows the old bus route into the departure court.',
  relay_garden:'From the right fork, utility switchbacks climb to the relay yard. Watch for the first line of trees.',
  blue_hour_lido:'The end of the barrier opens onto a downhill road to the baths. The parking bay is on the upper street.',
  echo_underpass:'Turn right towards the booths. The route doubles back below the highway, with a place to pull in before the canopy.',
  winter_conservatory:'A wall marks the edge of the estate. Follow the road on its left towards the specimen court.',
  hollow_grove:'The opening on the right leads off the forest track. The dirt surface continues under the canopy.',
  sad_hill:'Bear left onto the gravel track. The avenue runs between the grave rings and opens onto a circle of stone.',
  last_mile_parking:'The stopping place now reaches nine metres farther into the terrace. Watch the car back out before rejoining the through lane.'
};
const find=id=>document.getElementById(id);
const film=find('film'),list=find('chapters');
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
async function start(){
  const response=await fetch('./chapters.json');
  if(!response.ok)throw Error('Chapter index unavailable');
  const {chapters,duration}=await response.json();
  let selected=-1;
  const choose=i=>{
    if(selected===i)return;
    if(selected>=0)list.children[selected].removeAttribute('aria-current');
    selected=i;
    const row=list.children[i],clip=chapters[i];
    row.setAttribute('aria-current','true');
    if(list.scrollHeight>list.clientHeight){
      const dy=row.getBoundingClientRect().top-list.getBoundingClientRect().top;
      if(dy<0||dy+row.offsetHeight>list.clientHeight)list.scrollTop+=dy-list.clientHeight*.45;
    }
    find('name').textContent=clip.name;
    find('duration').textContent=time(clip.start)+' / '+time(duration);
    find('note').textContent=notes[clip.id]||'';
    const parking=clip.id==='last_mile_parking';
    const id=parking?'last_mile_overlook':clip.id;
    const link='/field-drives.html?site='+encodeURIComponent(id);
    find('replay').href=link+(parking?'&clip=parking':'');
    const campus=['keeper_pier','north_observatory','last_mile_overlook','reservoir_steps','orchard_screen','departure_court','relay_garden','blue_hour_lido','echo_underpass','winter_conservatory','hollow_grove','sad_hill'].includes(id);
    find('park').href=(campus?link:'/field-drives.html?site=last_mile_overlook')+'&clip=parking';
    find('park').textContent=campus?'Replay parking':'Watch Last Mile parking';
    find('park').hidden=parking;
  };
  function jump(i){
    const n=(i+chapters.length)%chapters.length;
    film.currentTime=chapters[n].start+.005;
    choose(n);
    if(film.getBoundingClientRect().top<0)film.scrollIntoView({block:'start'});
    film.play().catch(()=>{ /* Native controls remain available. */ });
  }
  chapters.forEach((clip,i)=>{
    const item=document.createElement('button'),stamp=document.createElement('time');
    item.type='button';
    stamp.textContent=time(clip.start);
    item.append(stamp,clip.name);
    item.onclick=()=>jump(i);
    list.append(item);
  });
  find('back').onclick=()=>jump(selected-1);
  find('next').onclick=()=>jump(selected+1);
  film.ontimeupdate=()=>choose(Math.max(0,chapters.findLastIndex(c=>c.start<=film.currentTime+.001)));
  const initial=chapters.findIndex(c=>c.id===location.hash.slice(1));
  if(initial>0){
    // Safari can discard a seek set before the media duration is known.
    const restore=()=>{film.currentTime=chapters[initial].start+.005;};
    if(film.readyState>=1)restore();
    else film.addEventListener('loadedmetadata',restore,{once:true});
  }
  choose(Math.max(initial,0));
}
start().catch(()=>{list.textContent='The chapter list could not load. You can still play or save the film.'});
