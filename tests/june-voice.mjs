import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Group,Bone} from 'three';
import {sampleMouth,createJuneSpeechPose} from '../src/june-speech-pose.js';
import {JUNE_VOICE_VERSION} from '../src/june-voice-bank.js';
const base=new URL('../public/assets/second-bell/journey-voice/',import.meta.url);
const receipt=JSON.parse(readFileSync(new URL('manifest.json',base)));
assert.equal(receipt.version,JUNE_VOICE_VERSION,'asset revision and browser cache key agree');
assert.equal(receipt.complete,true,'only a complete voice bank may ship');
const approved=readFileSync(new URL('../docs/plans/cinematic-quality/evidence/june-preferred-deeper/a-gentle-candidate.mp3',import.meta.url));
assert.equal(receipt.files['apology-0'].sha256,createHash('sha256').update(approved).digest('hex'),'retain the exact user-approved A recording');
const {JUNE_SPEECH}=await import('../src/june-lines.js');
let bytes=0;
assert.deepEqual(Object.keys(receipt.files),Object.keys(JUNE_SPEECH));
for(const [id,line]of Object.entries(JUNE_SPEECH)){
 const f=receipt.files[id],data=readFileSync(new URL(id+'.mp3',base));
 assert.equal(f.text,line.text);assert.equal(data.length,f.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),f.sha256);
 assert.equal(data.subarray(0,3).toString(),'ID3');assert(f.bytes<160000&&f.duration<20);bytes+=f.bytes;
}
assert(bytes<3*1024*1024);
// Source rig uses a non-unit parent scale. Speech must restore exact local
// transforms on stop, never accumulate deformation across hundreds of frames.
const root=new Group(),parent=new Bone();root.add(parent);parent.scale.setScalar(.01);
for(const name of ['MJaw','Head','LMouthBottom','RMouthBottom','LMouthCorner','RMouthCorner']){const b=new Bone();b.name='Bip01_'+name;parent.add(b);b.position.set(name.startsWith('L')?2:-2,name==='Head'?5:0,0);}
root.updateMatrixWorld(true);const face=createJuneSpeechPose(root),original=parent.children.map(b=>b.position.clone());assert.equal(face.bones,5);
face.setData({test:{mouthCues:[{start:0,end:3,value:'D'}]}});face.start('test',()=>.6);
for(let i=0;i<600;i++){face.restore();face.update(1/60);assert(parent.children.every((b,n)=>b.position.distanceTo(original[n])<1),'bounded centimetre-scale facial pose');}
assert(parent.children.some((b,n)=>!b.position.equals(original[n])));face.stop();assert(parent.children.every((b,n)=>b.position.equals(original[n])));
console.log(JSON.stringify({passed:true,bytes,clips:Object.keys(receipt.files).length,facialBones:face.bones,method:'offline Qwen fixed-reference voice A; original dialogue; local bounded playback'}));
