import takes from './takes.js';

// Stable IDs also belong to saves. The game only needs the keys of approved
// takes, never their checksum database, recording tools or source performances.
const recordings = new Set(takes);
const lines = {};
function line(id, speaker, seconds, text, direction) {
  if (Object.hasOwn(lines, id)) throw Error('Duplicate cue ' + id);
  const recorded = recordings.has(id);
  lines[id] = Object.freeze({
    id, speaker, seconds, text, direction, file: `/audio/narrative/${id}.${recorded ? 'mp3' : 'ogg'}`, recorded
  });
  return lines[id];
}

const researcher = 'Researcher', woman = 'Woman', driver = 'Driver';
const photographer = 'Photographer', fisherman = 'Fisherman', teacher = 'Schoolteacher';
const passenger = 'Passenger', first = 'Researcher 1', second = 'Researcher 2';

// Only passengers drive the shared facial rig. Driver replies, the memory
// of the woman and the researchers on the receiver have no visible actor.
const riders = new Set([photographer, fisherman, teacher, passenger]);
export const isPassengerLine = cue => riders.has(cue?.speaker);

// The original timing sheet predates the recorder slate and the V3
// destination exchange. Dialogue follows the continuous camera clock.
function opening(id, start, end, speaker, text, direction) {
  const cue = line(id, speaker, Math.round((end - start) * 100) / 100, text, direction);
  return Object.freeze({...cue, start, end});
}
export const OPENING_LINES = Object.freeze([
  opening('A01', .20, 1.98, researcher, 'Memory test. Trial two.', 'Quietly mark the recording, then turn back to her.'),
  opening('A02', 2.14, 4.30, woman, 'I don’t know where to start.', 'Start to answer, hesitate, then try again.'),
  opening('A03', 4.55, 6.80, researcher, 'What’s the first thing you remember?', 'Gently prompt her.'),
  opening('A04', 7.20, 9, woman, 'It was raining.', 'Certain, after the first drop.'),
  opening('A05', 10, 11.60, researcher, 'Good. What else?', 'Encouraging, conversational.'),
  opening('A06', 11.75, 13.10, woman, 'There was a car.', 'Recognising it.'),
  opening('A07', 13.20, 14.55, researcher, 'What colour was it?', 'Curious, unhurried.'),
  opening('A08', 14.75, 17.20, woman, 'White. Well, almost white.', 'Correct yourself with a small smile.'),
  opening('A09', 18.10, 19.70, researcher, 'Were you driving?', 'Quiet, without emphasis.'),
  opening('A10', 20.40, 21.22, woman, 'No.', 'Soft certainty.'),
  opening('A11', 21.97, 23.37, woman, 'He was.', 'Let the silence hold before this.'),
  opening('A12', 25.8, 27.45, researcher, 'Where were you going?', 'A plain follow-up as the engine settles.'),
  opening('A13', 27.95, 31.30, woman, 'I think I’d recognise it if I saw it.', 'Almost certain. Leave the road to answer.')
]);

line('W01', woman, 4.1, 'I used to wind the window down somewhere around here.', 'Finding the bend by ear.');
line('W02', woman, 4.1, 'You could hear the sea before you could see it.', 'A private pleasure.');

// Durations from Photographer.ass. The intervals between the takes are
// controlled by the passenger and the player's driving, never a cutscene.
line('B03', photographer, 4.10, 'Wouldn’t mind a lift, if you’re heading that way.', 'Polite, through the glass.');
line('B05', photographer, 2.15, 'Lovely light today.', 'Look past the glass, quietly pleased.');
line('B07', photographer, 3.60, 'I used to photograph absolutely everything.', 'Absently handling the camera.');
line('B08a', photographer, 2.25, 'My wife hated it.', 'The smile arrives first.');
line('B08b', photographer, 4.20, 'She’d say, put that thing down, you’re missing the whole thing.', 'Remember her cadence. A small laugh at the end.');
line('B09a', photographer, 6.40, 'Funny thing is, when I think of her now, I can only remember the photographs.', 'The smile goes. Look away.');
line('B09b', photographer, 4.70, 'I can’t remember what she looked like between them.', 'Let the sadness slip out.');
line('B10', photographer, 2.20, 'Does that make sense?', 'Turn to the driver briefly.');
line('B11', driver, 1.55, 'I think so.', 'A beat, then very quietly.');

line('F01', fisherman, 2.1, 'Weather’s turning.', 'A practical observation.');
line('F02', fisherman, 4.3, 'Used to be able to tell from the colour of the water.', 'Look towards the water.');
line('F03', fisherman, 4.5, 'There used to be a little red house just past that bend.', 'Sure you know the way.');
line('F04', fisherman, 3.8, 'No, sorry. Perhaps it was the next one.', 'A little embarrassed.');
line('F05', fisherman, 3.8, 'I can’t seem to remember where I live.', 'Quietly puzzled.');
line('F06', fisherman, 2.3, 'Oh. There it is.', 'Small relief on seeing the red house.');
line('F07', fisherman, 2.3, 'Someone remembered.', 'Grateful, to yourself.');

line('T01', teacher, 4.2, 'I taught at the school here for thirty-four years.', 'Plainly proud.');
line('T02', teacher, 2.8, 'I remember every single child.', 'Absolute certainty.');
line('T03', teacher, 4.5, 'Margaret. Thomas. Peter. June.', 'Even register cadence.');
line('T04', teacher, 4.5, 'Margaret. Thomas. Peter. June.', 'Repeat the same cadence exactly.');
line('T05', teacher, 2.4, 'Well, that’s strange.', 'Brief hesitation.');
line('T06', teacher, 3.2, 'Do you think it’ll rain all evening?', 'Brightly change the subject.');

line('P01', passenger, 2.2, 'Anywhere’s fine, really.', 'Apologetic shrug.');
line('P02', passenger, 3.5, 'Would you mind driving around for a little longer?', 'Reluctant to impose.');
line('P03', driver, 1.2, 'Sure.', 'Matter of fact.');
line('P04', passenger, 3.8, 'I don’t think I’m here when you’re not.', 'Tentatively, into the silence.');
line('P05', passenger, 4.1, 'At least, I can’t remember being anywhere else.', 'Trying to be precise.');
line('P06', driver, 2, 'What do you mean?', 'Patient.');
line('P07', passenger, 1.9, 'I don’t know.', 'Give up trying to explain.');
line('P08', passenger, 2.8, 'Could we keep going for a bit?', 'Hopeful, almost whispered.');

line('H01', passenger, 3.1, 'How long have you been driving?', 'Conversational curiosity.');
line('H02', driver, 1.7, 'I don’t know.', 'Surprised by your answer.');
line('H03', passenger, 2.2, 'Where did you start?', 'Allow the reply to take time.');
line('H04', driver, 2.2, 'I can’t remember.', 'Admit it quietly.');
line('H05', passenger, 3.8, 'Yeah. Took me a while to notice that, too.', 'With recognition.');
line('H06', passenger, 5.1, 'Do you ever wonder what happens to you when nobody’s thinking about you?', 'Musing after a long silence.');
line('H07', driver, 2.2, 'What do you mean?', 'Drawn in.');
line('H08', passenger, 3.8, 'Well, somewhere, someone remembers you as a child.', 'Build a thought slowly.');
line('H09', passenger, 3.7, 'Somewhere else, someone remembers you as an old friend.', 'A slight smile.');
line('H10', passenger, 5.7, 'There must be hundreds of versions of you, walking around inside other people’s heads.', 'Contemplate the number.');
line('H11', driver, 1.8, 'I suppose.', 'Still thinking.');
line('H12', passenger, 6.3, 'What happens to all those people when the last person remembers them for the last time?', 'Ask softly. Leave it unanswered.');
line('H13', passenger, 5.8, 'You know, for the longest time, I thought I was the one doing the remembering.', 'A quiet admission, looking out.');

line('R01a', woman, 3.2, 'It was a horrible little car, really.', 'Remember the car fondly.');
line('R01b', woman, 3.2, 'The passenger window never worked properly.', 'A familiar complaint.');
line('R01c', woman, 2.9, 'You had to give it a little push.', 'A smile in the voice.');
line('R02a', researcher, 2.7, 'Can you describe his face?', 'Warmly, leave room.');
line('R02b', woman, 2, 'I don’t know.', 'Unexpected hesitation.');
line('R02c', researcher, 1.7, 'Take your time.', 'Same warmth as at the start.');
line('R02d', woman, 3.5, 'I remember his hands on the steering wheel.', 'Real relief at the detail.');
line('R03a', woman, 3, 'He was seven years older than me.', 'Remembering childhood.');
line('R03b', woman, 3.8, 'Mum used to make him take me everywhere.', 'Growing amusement.');
line('R03c', woman, 3, 'I imagine I was quite annoying.', 'A small laugh.');
line('R04a', researcher, 3.4, 'When was the last time you saw him?', 'Patient and careful.');
line('R04b', woman, 1.1, 'Oh.', 'Caught off guard.');
line('R04c', woman, 3.1, 'It’s been nearly forty years.', 'After a long silence, quietly.');
line('R05a', researcher, 2.8, 'And where are you sitting?', 'Shift gently to the present.');
line('R05b', woman, 2.5, 'In the passenger seat.', 'Simply.');
line('R05c', researcher, 2.5, 'What’s he doing now?', 'Listen for the answer.');
line('R05d', woman, 1.8, 'He’s driving.', 'Watching him now.');
line('R05e', woman, 2.2, 'He’s just slowed down.', 'React immediately to the change.');
line('R05f', woman, 1.9, 'There he goes.', 'On the return to speed.');
line('R06a', researcher, 2.7, 'Do you remember this road?', 'Curiosity.');
line('R06b', woman, 1.3, 'No.', 'Certain.');
line('R06c', researcher, 1.7, 'Are you sure?', 'Check gently.');
line('R06d', woman, 2.5, 'We never came this way.', 'No doubt at all.');
line('R07a', first, 3.1, 'Has she recalled this area before?', 'Off mic, to a colleague.');
line('R07b', second, 1.2, 'No.', 'Off mic, checking.');
line('R07c', first, 3.3, 'Then where is he getting it from?', 'Quietly puzzled.');
line('R08a', first, 3.1, 'He’s been sitting there for a while.', 'Low, noticing the pause.');
line('R08b', second, 2.3, 'What’s he looking at?', 'Off mic, interested.');
line('R08c', first, 2.2, 'The water, I think.', 'Looking with him.');
line('R08d', first, 2.4, 'The mountains, I think.', 'Looking with him.');
line('R08e', first, 1.9, 'I’m not sure.', 'Unsure of the view.');

line('C01', woman, 5.7, 'There was a bakery opposite the cinema. I remember the smell more than anything.', 'The smell seems almost present.');
line('D01', woman, 2.8, 'I remember the rain.', 'Fainter, still present.');
line('D02', woman, 2.8, 'I remember the sea.', 'Working to retrieve the thought.');
line('D03', researcher, 1.8, 'Take your time.', 'The same patient reassurance.');
line('D04', woman, 3.1, 'There was someone with me.', 'Searching for the missing person.');
line('D05', woman, 2.8, 'I can’t remember who.', 'Gentle confusion. No drama.');

export const LINES = Object.freeze(lines);
