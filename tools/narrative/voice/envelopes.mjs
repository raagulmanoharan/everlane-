// Use the exact envelope that drives the rig in the game for the local camera study.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {speechEnvelope} from '../../../src/narrative/sound.js';
import {LINES} from '../../../src/narrative/lines.js';
const out = {};
for(const line of Object.values(LINES)){
  if(!line.recorded || !line.id.startsWith('B'))continue;
  const raw = execFileSync('ffmpeg',['-loglevel','error','-i','public'+line.file,'-ar','24000','-ac','1','-f','f32le','-']);
  const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length/4);
  const envelope = speechEnvelope(pcm,24000);
  out[line.id] = Array.from({length: Math.ceil(pcm.length/720)},(_,i)=>envelope(.03*(i+.5)));
}
fs.mkdirSync('artifacts/voiced',{recursive:true});
fs.writeFileSync('artifacts/voiced/envelopes.json',JSON.stringify(out));
