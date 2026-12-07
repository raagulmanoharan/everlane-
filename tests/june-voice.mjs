import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Group,Bone} from 'three';
import {JUNE_LINES} from '../src/second-bell-story.js';
import {sampleMouth,createJuneSpeechPose} from '../src/june-speech-pose.js';
const base=new URL('../public/assets/second-bell/voice/',import.meta.url);
const receipt=JSON.parse(readFileSync(new URL('provenance.json',base))),cues=JSON.parse(readFileSync(new URL('mouth-cues.json',base)));
let bytes=0,decoded=0;
assert.deepEqual(Object.keys(receipt.files),Object.keys(JUNE_LINES));
for(const [id,line] of Object.entries(JUNE_LINES)){
 const f=receipt.files[id],data=readFileSync(new URL(id+'.ogg',base));
 assert.equal(f.text,line);assert.equal(data.length,f.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),f.sha256);
 assert.equal(data.subarray(0,4).toString(),'OggS');assert(f.bytes<100000&&f.duration<20);bytes+=f.bytes;decoded+=Math.ceil(f.duration*24000)*4;
 const sequence=cues[id].mouthCues;assert(sequence.length>5);let end=0;
 for(const cue of sequence){assert(cue.start>=end-.011&&cue.end>=cue.start&&cue.end<=f.duration+.1);assert(/^[A-HX]$/.test(cue.value));end=cue.end;}
 assert.deepEqual(sampleMouth(sequence,-1),[0,0]);assert.deepEqual(sampleMouth(sequence,end+1),[0,0]);
}
assert(decoded<6*1024*1024);assert(bytes<300000);
// Source rig uses a non-unit parent scale. Speech must restore exact local
// transforms on stop, never accumulate deformation across hundreds of frames.
const root=new Group(),parent=new Bone();root.add(parent);parent.scale.setScalar(.01);
for(const name of ['MJaw','Head','LMouthBottom','RMouthBottom','LMouthCorner','RMouthCorner']){const b=new Bone();b.name='Bip01_'+name;parent.add(b);b.position.set(name.startsWith('L')?2:-2,name==='Head'?5:0,0);}
root.updateMatrixWorld(true);const face=createJuneSpeechPose(root),original=parent.children.map(b=>b.position.clone());assert.equal(face.bones,5);
face.setData({test:{mouthCues:[{start:0,end:3,value:'D'}]}});face.start('test',()=>.6);
for(let i=0;i<600;i++){face.restore();face.update(1/60);assert(parent.children.every((b,n)=>b.position.distanceTo(original[n])<1),'bounded centimetre-scale facial pose');}
assert(parent.children.some((b,n)=>!b.position.equals(original[n])));face.stop();assert(parent.children.every((b,n)=>b.position.equals(original[n])));
console.log(JSON.stringify({passed:true,bytes,decodedBytes:decoded,clips:6,facialBones:face.bones,method:'offline Kokoro + Rhubarb'}));
