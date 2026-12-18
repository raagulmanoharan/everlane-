// Duration of each recorded line in seconds and the silence after it.
export const HOME_LINES = Object.freeze([
  {id:'dunwich',seconds:2.262,pause:0.97, text:'Going towards Dunwich?'},
  {id:'years',seconds:3.63,pause:20, text:'God, I haven’t been in one of these in years.'},
  {id:'place',seconds:3.553,pause:6.1, text:'Do you ever miss a place while you’re still there?'},
  {id:'garden',seconds:5.768,pause:4,text:'I used to sit in my kitchen, looking out at the garden, and feel terribly homesick.'},
  {id:'never',seconds:1.988,pause:1.3,text:'Never understood that.'}
]);
export const QUESTION_SECONDS=HOME_LINES[0].seconds+HOME_LINES[0].pause;
