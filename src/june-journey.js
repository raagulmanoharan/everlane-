import {JUNE_BEATS,JUNE_THREADS,JUNE_SPEECH} from './june-lines.js';

// No model, network or wall clock in the director. Only safe driving time
// advances a thought; a missed opportunity never becomes a backlog.
export function createJuneJourney({emit=()=>{},random=Math.random,saved=[],persist=()=>{}}={}){
 const known=new Set(Object.keys(JUNE_SPEECH));
 const recent=Array.isArray(saved)?saved.filter(id=>known.has(id)).slice(-32):[];
 const used=new Set(),heard=new Set();
 let clock=0,next=30,thread=null,part=0,stable=0,lastContext='',ride=false;
 const rand=(lo,hi)=>lo+(hi-lo)*Math.max(0,Math.min(.999999,random()));
 const pick=list=>list[Math.floor(rand(0,list.length))];
 const remember=id=>{used.add(id);recent.push(id);if(recent.length>32)recent.shift();persist([...recent]);};
 function speak(id,kind){const entry=JUNE_SPEECH[id];remember(id);emit({...entry,kind});return entry;}
 function chooseBeat(beat){
  const ids=JUNE_BEATS[beat]?.map((_,i)=>`${beat}-${i}`);if(!ids)return null;
  return pick(ids.filter(id=>!recent.includes(id)).length?ids.filter(id=>!recent.includes(id)):ids);
 }
 return {
  beat(beat){
   const id=chooseBeat(beat);if(!id)return null;
   heard.add(beat);thread=null;part=0;next=clock+(beat==='memory'?rand(24,34):beat==='father'?rand(55,85):rand(80,125));stable=0;
   return speak(id,'story');
  },
  interrupt(){thread=null;part=0;stable=0;next=Math.max(next,clock+25);},
  update(dt,{enabled=true,riding=false,quiet=false,grounded=true,calm=true,speed=0,busy=false,nearCrossing=false,weather='mist',time='day'}={}){
   if(!enabled)return;
   const step=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
   if(!riding||quiet){ride=false;stable=0;return;}
   if(!ride){ride=true;next=Math.max(next,clock+30);}
   const safe=grounded&&calm&&!nearCrossing&&Math.abs(speed)<31;
   if(!safe){stable=0;return;}
   clock+=step;
   const context=[weather,time,Math.abs(speed)<.5?'stopped':'moving'].join(':');
   stable=context===lastContext?stable+step:0;lastContext=context;
   // The authored crossing memory gets space to finish first. Father's account
   // is now volunteered; the silent driver never has to select a question.
   if(!heard.has('memory')||busy||stable<8||clock<next)return;
   if(!heard.has('father')){this.beat('father');return;}
   const matches=when=>when==='any'||when===weather||when===time||when==='stopped'&&Math.abs(speed)<.5||when==='moving'&&Math.abs(speed)>4;
   if(thread&&!matches(thread.when)){thread=null;part=0;next=clock+25;return;}
   if(!thread){
    const candidates=JUNE_THREADS.filter(t=>matches(t.when)&&t.lines.every((_,i)=>!used.has(`${t.id}-${i}`)));
    if(!candidates.length){next=clock+60;return;}
    const fresh=candidates.filter(t=>t.lines.every((_,i)=>!recent.includes(`${t.id}-${i}`)));
    const pool=fresh.length?fresh:candidates,contextual=pool.filter(t=>t.when!=='any');
    thread=pick(contextual.length&&random()<.65?contextual:pool);part=0;
   }
   speak(`${thread.id}-${part++}`,'journey');
   if(part>=thread.lines.length){thread=null;part=0;next=clock+rand(90,155);}
   else next=clock+rand(24,38);
  },
  get state(){return {clock,next,thread:thread?.id??null,part,used:used.size,recent:recent.length,heard:[...heard]};}
 };
}
