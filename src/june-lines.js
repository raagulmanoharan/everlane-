// Original one-sided conversations. Complete recordings, never word splicing.
// Conditions describe facts the game can actually observe, not invented sites.
export const JUNE_BEATS=Object.freeze({
 pickup:[
  'Thank you for stopping. I was beginning to think everyone had somewhere more important to be.',
  'Thanks. No, the back is fine. You can go whichever way you were going.',
  'I appreciate this. Take your time. There is nobody waiting for me at the other end.',
 ],
 seat:[
  'Sorry about the seat. I thought the bus still ran on Sundays.',
  'I tried to keep the rain off your seat. The bus timetable was still there. I suppose that does not mean very much.',
  'It is warmer in here. Funny what you stop noticing when you have somewhere dry to sit.',
 ],
 thought:[
  'You can stop going somewhere and still know every turn. I think that is a kind of homesickness.',
  'I used to know this journey without looking. Now I look at everything. I am not sure which of those is worse.',
  'You do not have to make conversation. I have spent enough time with people who were only waiting for their turn to speak.',
 ],
 memory:[
  'There was a bell at the crossing. When it stopped, another would answer down by the water.',
  'My father worked at the crossing. I remember a bell overhead. Then an answer, down by the water.',
 ],
 father:[
  'He worked there for years. I kept taking the long way round. Eventually I forgot what I was avoiding.',
  'My father, I mean. He always came home at the same time. After he stopped, I still listened for his key.',
 ],
 parting:[
  'Here is fine. Thank you. It was nice not having to fill every silence.',
  'You can leave me here. I liked the long way. There is no need to wait.',
  'This will do. Thank you for the lift. I hope you get where you meant to go.',
 ],
});

export const JUNE_THREADS=Object.freeze([
 {id:'windows',when:'rain',lines:[
  'My mother used to clean the windows before a storm. I would ask what the point was. She would keep cleaning.',
  'I think she just wanted to know which marks were hers. I understand that a little better now.',
 ]},
 {id:'coat',when:'rain',lines:[
  'There was a coat left on the office hook for months. Everyone knew who it belonged to. Nobody wanted to be the one to take it down.',
  'We called that respect. Perhaps it was. It was also a very easy thing to do.',
 ]},
 {id:'porch',when:'night',lines:[
  'Our neighbour left his porch light on every night. Even after the street lamps were fixed. I never asked him who it was for.',
  'It is strange. I remember that light more clearly than his face. I wish I had asked.',
 ]},
 {id:'awake',when:'night',lines:[
  'I used to be embarrassed when somebody saw my kitchen light on this late. As if being awake meant I had done something.',
  'There was never anything to explain. A cup in the sink. The radio. Just a person who could not sleep.',
 ]},
 {id:'fog',when:'mist',lines:[
  'When I was little, I thought the fog was where the road finished. My father would tell me it was all still there.',
  'He sounded so certain. I think that is what I miss. Somebody saying a thing as though they had checked.',
 ]},
 {id:'snow',when:'snow',lines:[
  'The first snow used to make our street look cared for. For a morning, anyway. Then the bins would show through.',
  'We always took the photographs before that. I did too.',
 ]},
 {id:'waiting',when:'stopped',lines:[
  'We can stay a minute. People used to ask what I was waiting for whenever I sat somewhere alone.',
  'I started inventing appointments. It seemed easier than telling them I was already where I wanted to be.',
 ]},
 {id:'longway',when:'moving',lines:[
  'I once drove past my own turning three times. Nothing had happened at home. I just could not face the small things waiting there.',
  'The washing. A letter I had not opened. I kept thinking that if I went a little further I would come back different.',
 ]},
 {id:'receipt',when:'any',lines:[
  'I found a receipt in an old coat. Two coffees. I spent most of the afternoon trying to remember who the other one was for.',
  'I could remember the argument I had that week almost word for word. But not who sat with me. That bothered me.',
 ]},
 {id:'apology',when:'any',lines:[
  'I wrote someone an apology once. Took me days to get it right. Then I realised most of it was asking them to make me feel better.',
  'I sent a much shorter letter. I still do not know whether that was kinder, or just another way to get it right.',
 ]},
 {id:'good',when:'any',lines:[
  'There was a man at work who always said he was a good person. Usually just before he explained why something was not his responsibility.',
  'I used to laugh about him. Then I caught myself doing it. Almost the same words.',
 ]},
 {id:'keys',when:'any',lines:[
  'I still carry a key that opens nothing. I know that sounds sentimental. Mostly I just forget to take it off the ring.',
  'Some days I think that is all a memory is. Something you have not got round to putting down.',
 ]},
 {id:'table',when:'any',lines:[
  'We had a mark on the kitchen table. A hot pan, years ago. When we moved, the new owners asked if we could leave the table.',
  'I nearly told them about the mark. As if they needed to know whose mistake it was.',
 ]},
 {id:'silence',when:'any',lines:[
  'There is a difference between nobody listening and not being interrupted. It took me an embarrassingly long time to notice.',
  'Anyway. You do not need to answer that. I am quite all right back here.',
 ]},
]);

export const JUNE_SPEECH=Object.freeze(Object.fromEntries([
 ...Object.entries(JUNE_BEATS).flatMap(([beat,lines])=>lines.map((text,i)=>[`${beat}-${i}`,{id:`${beat}-${i}`,text,beat}])),
 ...JUNE_THREADS.flatMap(thread=>thread.lines.map((text,i)=>[`${thread.id}-${i}`,{id:`${thread.id}-${i}`,text,thread:thread.id,index:i,when:thread.when}])),
]));
